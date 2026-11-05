"use client";

import type { Address } from "viem";
import { useReadContract, useReadContracts } from "wagmi";
import { marketplaceAbi } from "../config/abis";

// Testnet icin basit tarama: 1..nextListingId-1 arasindaki ilanlara bakariz.
// Buyuk olcekte bu yontem calismaz; orada indexer (olay tarayici) gerekir.
const MAX_SCAN = 200;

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

// Aktif ilanlari okur. Ana sayfa, detay ve koleksiyon sayfalari bunu ortak kullanir.
export function useActiveListings(marketplace: Address) {
  const next = useReadContract({
    address: marketplace,
    abi: marketplaceAbi,
    functionName: "nextListingId",
  });

  // Gecerli numaralar: 1 .. nextListingId-1
  const count =
    next.data === undefined ? 0 : Math.min(Number(next.data) - 1, MAX_SCAN);
  const ids = Array.from({ length: Math.max(count, 0) }, (_, i) =>
    BigInt(i + 1)
  );

  const reads = useReadContracts({
    contracts: ids.map((id) => ({
      address: marketplace,
      abi: marketplaceAbi,
      functionName: "listings" as const,
      args: [id] as const,
    })),
    query: { enabled: ids.length > 0 },
  });

  const listings: Listing[] = [];
  ids.forEach((id, index) => {
    const entry = reads.data?.[index];
    if (entry?.status !== "success") return;
    const [seller, nftContract, tokenId, paymentToken, price, active, feeBps] =
      entry.result;
    if (active) {
      listings.push({
        id,
        seller,
        nftContract,
        tokenId,
        paymentToken,
        price,
        feeBps,
      });
    }
  });

  const { refetch: refetchNext } = next;
  const { refetch: refetchReads } = reads;
  function refresh() {
    refetchNext();
    refetchReads();
  }

  return {
    listings,
    loading: next.isLoading || reads.isLoading,
    refresh,
  };
}
