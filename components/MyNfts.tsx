"use client";

import { useSyncExternalStore } from "react";
import type { Address } from "viem";
import { useConnection, useReadContract, useReadContracts } from "wagmi";
import { nftAbi } from "../config/abis";
import { networkConfig } from "../config/chains";
import { ListNftForm } from "./ListNftForm";

// Testnet icin basit tarama: MockNFT'nin 1..nextTokenId-1 numaralarina bakariz.
// Gercek koleksiyonlarda bu yontem calismaz; orada indexer (olay tarayici) gerekir.
const MAX_SCAN = 200;

const GRADIENTS = [
  "from-rose-400 to-orange-300",
  "from-sky-400 to-indigo-400",
  "from-emerald-400 to-teal-300",
  "from-fuchsia-400 to-purple-400",
  "from-amber-300 to-lime-300",
  "from-cyan-400 to-blue-400",
];

function OwnedNfts({ owner, nft }: { owner: Address; nft: Address }) {
  const name = useReadContract({
    address: nft,
    abi: nftAbi,
    functionName: "name",
  });
  const next = useReadContract({
    address: nft,
    abi: nftAbi,
    functionName: "nextTokenId",
  });

  // Gecerli numaralar: 1 .. nextTokenId-1
  const count =
    next.data === undefined ? 0 : Math.min(Number(next.data) - 1, MAX_SCAN);
  const ids = Array.from({ length: Math.max(count, 0) }, (_, i) =>
    BigInt(i + 1)
  );

  // Her numara icin ownerOf(id); hepsi tek istekte okunur.
  const owners = useReadContracts({
    contracts: ids.map((id) => ({
      address: nft,
      abi: nftAbi,
      functionName: "ownerOf" as const,
      args: [id] as const,
    })),
    query: { enabled: ids.length > 0 },
  });

  const ownedIds = ids.filter((_, index) => {
    const entry = owners.data?.[index];
    return (
      entry?.status === "success" &&
      entry.result.toLowerCase() === owner.toLowerCase()
    );
  });

  const loading = next.isLoading || owners.isLoading;

  return (
    <>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">My NFTs</h2>
          <p className="text-xs text-zinc-500">
            {name.data ?? "Collection"} on {networkConfig.chain.name}
          </p>
        </div>
        <button
          className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
          onClick={() => {
            next.refetch();
            owners.refetch();
          }}
        >
          Refresh
        </button>
      </div>

      {loading && <p className="mt-3 text-sm text-zinc-500">Loading...</p>}

      {!loading && ownedIds.length === 0 && (
        <p className="mt-3 text-sm text-zinc-500">
          You don&apos;t own any NFTs from this collection yet.
        </p>
      )}

      <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {ownedIds.map((id) => (
          <li
            key={id.toString()}
            className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800"
          >
            <div
              className={`flex aspect-square items-center justify-center bg-gradient-to-br text-3xl font-semibold text-white ${
                GRADIENTS[Number(id) % GRADIENTS.length]
              }`}
            >
              #{id.toString()}
            </div>
            <div className="p-3 text-sm">
              <p className="font-medium">
                {name.data ?? "NFT"} #{id.toString()}
              </p>
              <ListNftForm nft={nft} tokenId={id} owner={owner} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

export function MyNfts() {
  // Sunucuda false, tarayicida true (cuzdan bilgisi sadece tarayicida bilinir).
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const connection = useConnection();

  if (!mounted || !connection.isConnected || !connection.address) return null;

  const nft = networkConfig.demoNft;

  return (
    <section className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      {nft ? (
        <OwnedNfts owner={connection.address} nft={nft} />
      ) : (
        <>
          <h2 className="text-base font-semibold">My NFTs</h2>
          <p className="mt-2 text-sm text-zinc-500">
            No collections configured for this network yet.
          </p>
        </>
      )}
    </section>
  );
}