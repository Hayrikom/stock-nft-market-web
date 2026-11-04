"use client";

import { useSyncExternalStore } from "react";
import type { Address } from "viem";
import { useReadContract } from "wagmi";
import { marketplaceAbi } from "../config/abis";
import { networkConfig } from "../config/chains";
import { useActiveListings } from "../lib/useActiveListings";
import { ListingPolaroid } from "./ListingPolaroid";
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

function ListingsContent({ marketplace }: { marketplace: Address }) {
  const { listings, loading } = useActiveListings(marketplace);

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

      {loading && <p className="text-sm text-white/90">Loading...</p>}

      {!loading && listings.length === 0 && (
        <Paper className="max-w-md rotate-1">
          <p className="text-sm text-zinc-700">No active listings yet.</p>
        </Paper>
      )}

      <ul className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {listings.map((listing) => (
          <ListingPolaroid
            key={listing.id.toString()}
            listing={listing}
            marketplace={marketplace}
          />
        ))}
      </ul>
    </div>
  );
}

// Polaroid ilan izgarasi.
export function MarketListings() {
  const mounted = useMounted();
  if (!mounted) return null;

  const marketplace = networkConfig.marketplace;
  if (!marketplace) return null;

  return <ListingsContent marketplace={marketplace} />;
}
