"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import type { Address } from "viem";
import { useReadContract } from "wagmi";
import { nftAbi } from "../../config/abis";
import { findStockToken, networkConfig } from "../../config/chains";
import { formatAmount } from "../../lib/format";
import { useActiveListings } from "../../lib/useActiveListings";
import type { Listing } from "../../lib/useActiveListings";
import { useAvailableListings } from "../../lib/useAvailableListings";
import { UsdPrice } from "../FiatHint";
import { Paper } from "../shell/Paper";

function formatPrice(listing: Listing): string {
  const token = findStockToken(listing.paymentToken);
  return token
    ? `${formatAmount(listing.price, token.decimals)} ${token.symbol}`
    : "Unsupported token";
}

type Group = { contract: Address; items: Listing[] };

function CollectionRow({ rank, group }: { rank: number; group: Group }) {
  const name = useReadContract({
    address: group.contract,
    abi: nftAbi,
    functionName: "name",
  });

  // Taban fiyat: farkli tokenlar kiyaslanamaz, bu yuzden her odeme tokeni icin ayri.
  const floorByToken = new Map<string, Listing>();
  for (const l of group.items) {
    const key = l.paymentToken.toLowerCase();
    const current = floorByToken.get(key);
    if (!current || l.price < current.price) floorByToken.set(key, l);
  }
  const floors = Array.from(floorByToken.values());

  return (
    <li>
      <Link
        href={`/collection/${group.contract}`}
        className="flex items-center gap-3 py-3 hover:bg-black/5"
      >
        <span className="w-6 shrink-0 font-mono text-sm text-zinc-600">
          {rank}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">
            {name.data ?? "NFT collection"}
          </p>
          <p className="text-xs text-zinc-600">{group.items.length} listed</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[11px] text-zinc-600">Floor</p>
          {floors.map((l) => (
            <div key={l.paymentToken}>
              <p className="font-mono text-sm font-bold">{formatPrice(l)}</p>
              <UsdPrice token={findStockToken(l.paymentToken)} amount={l.price} />
            </div>
          ))}
        </div>
      </Link>
    </li>
  );
}

function CollectionsContent({ marketplace }: { marketplace: Address }) {
  const { listings, loading } = useActiveListings(marketplace);
  const { available, checking } = useAvailableListings(listings, marketplace);
  const busy = loading || checking;

  // Satistaki gecerli ilanlari koleksiyona gore grupla
  const groups = new Map<string, Group>();
  for (const l of available) {
    const key = l.nftContract.toLowerCase();
    const group = groups.get(key);
    if (group) group.items.push(l);
    else groups.set(key, { contract: l.nftContract, items: [l] });
  }

  // Siralama: en cok urunu satista olan ustte (elimizdeki tek gercek olcut bu).
  const rows = Array.from(groups.values()).sort(
    (a, b) => b.items.length - a.items.length
  );

  if (busy) return <p className="mt-3 text-sm text-zinc-700">Loading...</p>;

  if (rows.length === 0) {
    return (
      <p className="mt-3 text-sm text-zinc-700">
        No collections with active listings yet.
      </p>
    );
  }

  return (
    <ul className="mt-2 divide-y divide-zinc-500/30">
      {rows.map((group, index) => (
        <CollectionRow
          key={group.contract}
          rank={index + 1}
          group={group}
        />
      ))}
    </ul>
  );
}

// Ana sayfadaki "Top Collections" notu. Veriler zincirdeki gercek ilanlardan hesaplanir.
export function TopCollections() {
  // Sunucuda false, tarayicida true (cuzdan bilgisi sadece tarayicida bilinir).
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const marketplace = networkConfig.marketplace;

  return (
    <Paper pin="blue" className="rotate-1">
      <h2 className="font-mono text-lg font-bold">Top Collections</h2>

      {mounted && marketplace ? (
        <CollectionsContent marketplace={marketplace} />
      ) : mounted ? (
        <p className="mt-3 text-sm text-zinc-700">
          The marketplace is not deployed on this network yet.
        </p>
      ) : null}
    </Paper>
  );
}
