"use client";

import { useQuery } from "@tanstack/react-query";
import type { Address } from "viem";
import { useConfig, useReadContract } from "wagmi";
import { readContracts } from "wagmi/actions";
import { marketplaceAbi } from "../config/abis";

// Ilanlar 1..nextListingId-1 numaralarinin hepsi taranarak okunur (eski 200 sinir kaldirildi).
// Okuma 200'luk paketlerle yapilir. Kapanan (satilan, iptal edilen, yeniden listelenen) bir ilan
// kontratta bir daha acilmaz; bu yuzden kapali ilanlar hafizada tutulur ve tekrar okunmaz.
// Cok buyuk olcekte (MAX_SCAN uzeri) yine bir indexer (olay tarayici) gerekir.
export const CHUNK = 200;
export const MAX_SCAN = 10_000;

export type Listing = {
  id: bigint;
  seller: Address;
  nftContract: Address;
  tokenId: bigint;
  paymentToken: Address;
  price: bigint;
  // Ilan acilirken kontratin kaydettigi platform ucreti (baz puan: 100 = %1).
  feeBps: bigint;
};

type RawListing = readonly [Address, Address, bigint, Address, bigint, boolean, bigint];
export type ReadResult = { status: "success"; result: RawListing } | { status: "failure" };
export type ReadChunk = (ids: bigint[]) => Promise<ReadResult[]>;

const ZERO = "0x0000000000000000000000000000000000000000";

// Pazar yeri basina, kesin olarak kapandigi gorulen ilan numaralari.
const closedByMarket = new Map<string, Set<bigint>>();
export function closedCache(marketplace: string): Set<bigint> {
  const key = marketplace.toLowerCase();
  let set = closedByMarket.get(key);
  if (!set) {
    set = new Set();
    closedByMarket.set(key, set);
  }
  return set;
}

// Saf tarama mantigi (test edilebilir). Ilanlari artan numara sirasiyla doner.
export async function scanListings(
  next: bigint,
  read: ReadChunk,
  closed: Set<bigint>
): Promise<{ listings: Listing[]; truncated: boolean }> {
  const last = next - BigInt(1);
  const first = last > BigInt(MAX_SCAN) ? last - BigInt(MAX_SCAN) + BigInt(1) : BigInt(1);
  const ids: bigint[] = [];
  for (let id = first; id <= last; id++) if (!closed.has(id)) ids.push(id);

  const listings: Listing[] = [];
  for (let i = 0; i < ids.length; i += CHUNK) {
    const chunk = ids.slice(i, i + CHUNK);
    const results = await read(chunk);
    chunk.forEach((id, index) => {
      const entry = results[index];
      if (!entry || entry.status !== "success") return; // okunamadi: bir dahaki sefere yine denenir
      const [seller, nftContract, tokenId, paymentToken, price, active, feeBps] = entry.result;
      if (active) {
        listings.push({ id, seller, nftContract, tokenId, paymentToken, price, feeBps });
      } else if (seller.toLowerCase() !== ZERO) {
        // Gercekten var olan ve kapanmis bir ilan: bir daha okumaya gerek yok.
        closed.add(id);
      }
    });
  }
  listings.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { listings, truncated: first > BigInt(1) };
}

// Aktif ilanlari okur. Ana sayfa, detay ve koleksiyon sayfalari bunu ortak kullanir.
export function useActiveListings(marketplace: Address) {
  const config = useConfig();
  const next = useReadContract({
    address: marketplace,
    abi: marketplaceAbi,
    functionName: "nextListingId",
  });

  const scan = useQuery({
    queryKey: ["active-listings", marketplace.toLowerCase(), next.data?.toString()],
    enabled: next.data !== undefined,
    queryFn: () =>
      scanListings(
        next.data as bigint,
        async (ids) =>
          (await readContracts(config, {
            allowFailure: true,
            contracts: ids.map((id) => ({
              address: marketplace,
              abi: marketplaceAbi,
              functionName: "listings" as const,
              args: [id] as const,
            })),
          })) as ReadResult[],
        closedCache(marketplace)
      ),
  });

  const { refetch: refetchNext } = next;
  const { refetch: refetchScan } = scan;
  function refresh() {
    refetchNext();
    refetchScan();
  }

  return {
    listings: scan.data?.listings ?? [],
    loading: next.isLoading || (next.data !== undefined && scan.isLoading),
    refresh,
  };
}
