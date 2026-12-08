"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { networkConfig, findStockToken } from "../../config/chains";
import { formatAmount } from "../../lib/format";
import { useStudioCollections } from "../../lib/studio/useStudioCollections";
import { CollectionImage } from "../studio/CollectionImage";
import { Paper } from "../shell/Paper";

// Ana sayfadaki "Launches" notu: Studio'dan acilmis son koleksiyonlar ve mint durumlari.
export function LaunchesNote() {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const collections = useStudioCollections(6);

  if (!mounted || networkConfig.studioFactory === null) return null;
  if (collections.isLoading || !collections.data || collections.data.length === 0) return null;

  return (
    <Paper pin="red" className="-rotate-1">
      <h2 className="font-mono text-lg font-bold">Launches</h2>
      <p className="font-hand text-xl leading-none text-zinc-700">new collections you can mint</p>
      <ul className="mt-2 divide-y divide-zinc-500/30">
        {collections.data.map((c) => {
          const token = findStockToken(c.paymentToken);
          const soldOut = c.totalSupply >= c.maxSupply;
          return (
            <li key={c.address}>
              <Link href={`/collection/${c.address}`} className="flex items-center gap-3 py-3 hover:bg-black/5">
                <CollectionImage
                  address={c.address}
                  alt=""
                  className="h-12 w-12 shrink-0 border border-zinc-400 object-cover"
                  fallback={null}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    {c.name} <span className="font-mono text-xs text-zinc-600">{c.symbol}</span>
                  </p>
                  <p className="text-xs text-zinc-600">
                    {c.totalSupply.toString()} / {c.maxSupply.toString()} minted
                    {c.mintPaused ? " · paused" : soldOut ? " · sold out" : ""}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-mono text-sm font-bold">
                    {token ? `${formatAmount(c.price, token.decimals)} ${token.symbol}` : "Unsupported token"}
                  </p>
                  <p className="text-xs font-medium underline">{soldOut || c.mintPaused ? "View" : "Mint"}</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </Paper>
  );
}
