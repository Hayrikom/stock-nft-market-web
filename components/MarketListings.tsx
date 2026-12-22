"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import type { Address } from "viem";
import { useReadContract } from "wagmi";
import { marketplaceAbi } from "../config/abis";
import { networkConfig } from "../config/chains";
import { findStockToken } from "../config/chains";
import { useActiveListings } from "../lib/useActiveListings";
import type { Listing } from "../lib/useActiveListings";
import { useAvailableListings } from "../lib/useAvailableListings";
import { quoteFor, useTokenPrices } from "../lib/useTokenPrices";
import type { PricesResponse } from "../lib/useTokenPrices";
import { LIVELY_BOARD } from "../config/effects";
import { CollectionCard } from "./CollectionCard";
import { Paper } from "./shell/Paper";

// Sunucuda false, tarayicida true (cuzdan bilgisi sadece tarayicida bilinir).
function useMounted(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
}

function RefreshButton({ marketplace }: { marketplace: Address }) {
  const { refresh } = useActiveListings(marketplace);
  return (
    <button
      className="rounded-lg border border-zinc-400 px-3 py-2 text-xs font-medium hover:bg-black/5"
      onClick={refresh}
    >
      Refresh
    </button>
  );
}

// "Marketplace" basligi olan kagit not (ana sayfada hero'nun altinda durur).
export function MarketplaceNote() {
  const mounted = useMounted();
  const marketplace = networkConfig.marketplace;

  return (
    <Paper
      pin="green"
      className="flex max-w-md -rotate-1 items-center justify-between gap-3"
    >
      <div>
        <h2 className="font-mono text-lg font-bold">Marketplace</h2>
        <p className="text-xs text-zinc-600">
          {marketplace
            ? `Active listings on ${networkConfig.chain.name}`
            : "The marketplace is not deployed on this network yet."}
        </p>
      </div>
      {mounted && marketplace && <RefreshButton marketplace={marketplace} />}
    </Paper>
  );
}

// Bir koleksiyonun taban fiyati: gecerli ilanlar arasinda en ucuzu. Farkli tokenlar dolar
// referans degeriyle kiyaslanir; referans yoksa ayni tokendaki en dusuk fiyat kullanilir.
function usdOf(listing: Listing, prices: PricesResponse | undefined): number | null {
  const token = findStockToken(listing.paymentToken);
  if (!token) return null;
  return quoteFor(prices, token, listing.price)?.usd ?? null;
}

function cheaper(a: Listing, b: Listing, prices: PricesResponse | undefined): Listing {
  if (a.paymentToken.toLowerCase() === b.paymentToken.toLowerCase()) {
    return b.price < a.price ? b : a;
  }
  const ua = usdOf(a, prices);
  const ub = usdOf(b, prices);
  if (ua !== null && ub !== null) return ub < ua ? b : a;
  return a;
}

type CollectionFloor = { collection: Address; floor: Listing; newest: bigint };

function groupByCollection(listings: Listing[], prices: PricesResponse | undefined): CollectionFloor[] {
  const map = new Map<string, CollectionFloor>();
  for (const l of listings) {
    const key = l.nftContract.toLowerCase();
    const current = map.get(key);
    if (!current) {
      map.set(key, { collection: l.nftContract, floor: l, newest: l.id });
    } else {
      current.floor = cheaper(current.floor, l, prices);
      if (l.id > current.newest) current.newest = l.id;
    }
  }
  // En son ilan verilen koleksiyon en ustte
  return Array.from(map.values()).sort((a, b) => (a.newest < b.newest ? 1 : a.newest > b.newest ? -1 : 0));
}

// Az koleksiyon varken bos kalan yere tebesirle cizilmis cerceve: Studio'ya cagri.
function EmptySpot() {
  return (
    <li className="rotate-1">
      <Link
        href="/studio"
        className="flex h-full min-h-48 flex-col items-center justify-center gap-1 rounded border-[3px] border-dashed border-white/50 p-4 text-center text-white/85 transition-colors hover:border-white hover:text-white"
      >
        <span className="font-hand text-3xl leading-none">Your collection here?</span>
        <span className="text-xs">Apply in the Studio</span>
      </Link>
    </li>
  );
}

function ListingsContent({ marketplace }: { marketplace: Address }) {
  const { listings, loading } = useActiveListings(marketplace);
  const { available, checking } = useAvailableListings(listings, marketplace);
  const prices = useTokenPrices();
  const collections = groupByCollection(available, prices.data);
  const busy = loading || checking;

  const paused = useReadContract({
    address: marketplace,
    abi: marketplaceAbi,
    functionName: "paused",
  });

  return (
    <div className="flex flex-col gap-6">
      {paused.data === true && (
        <p className="rounded border border-amber-500 bg-amber-50 p-3 text-sm text-amber-900">
          The marketplace is temporarily paused. Buying and listing are
          unavailable, but you can still cancel your listings.
        </p>
      )}

      {busy && <p className="text-sm text-white/90">Loading...</p>}

      {!busy && collections.length === 0 && (
        <Paper className="max-w-md rotate-1">
          <p className="text-sm text-zinc-700">No active listings yet.</p>
        </Paper>
      )}

      <ul className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {collections.map((c, index) => (
          <CollectionCard
            key={c.collection.toLowerCase()}
            collection={c.collection}
            floor={c.floor}
            index={index}
          />
        ))}
        {LIVELY_BOARD && !busy && collections.length < 5 && <EmptySpot />}
      </ul>
    </div>
  );
}

// Koleksiyon kartlari izgarasi (her kartta koleksiyon adi ve taban fiyat).
export function MarketListings() {
  const mounted = useMounted();
  if (!mounted) return null;

  const marketplace = networkConfig.marketplace;
  if (!marketplace) return null;

  return <ListingsContent marketplace={marketplace} />;
}
