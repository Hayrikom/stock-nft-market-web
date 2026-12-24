"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import type { Address } from "viem";
import { findStockToken } from "../config/chains";
import type { WalletFilter, WalletItem, WalletKind, WalletResponse } from "../lib/activity/types";
import { formatAmount, shortenAddress } from "../lib/format";
import { gradientFor } from "../lib/look";
import { When, useNow } from "./Activity";
import { UsdPrice } from "./FiatHint";
import { Paper } from "./shell/Paper";
import { TokenImage } from "./studio/TokenImage";

const FILTERS: { key: WalletFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "mints", label: "Mints" },
  { key: "sales", label: "Sales" },
  { key: "listings", label: "Listings" },
  { key: "sends", label: "Sends" },
];

const KINDS: Record<WalletKind, { label: string; tag: string }> = {
  mint: { label: "Mint", tag: "bg-sky-200 text-sky-900" },
  bought: { label: "Bought", tag: "bg-amber-200 text-amber-900" },
  sold: { label: "Sold", tag: "bg-emerald-200 text-emerald-900" },
  listed: { label: "Listed", tag: "bg-violet-200 text-violet-900" },
  sent: { label: "Sent", tag: "bg-orange-200 text-orange-900" },
  received: { label: "Received", tag: "bg-teal-200 text-teal-900" },
};

function otherText(item: WalletItem): string {
  if (!item.other) return "";
  const who = shortenAddress(item.other as Address);
  return item.kind === "bought" || item.kind === "received" ? `from ${who} · ` : `to ${who} · `;
}

function Amount({ item }: { item: WalletItem }) {
  if (item.amount === null) return null;
  const value = BigInt(item.amount);
  const token = item.paymentToken ? findStockToken(item.paymentToken) : undefined;
  if (value === BigInt(0)) return <p className="font-mono text-sm font-bold">Free</p>;
  if (!token) return <p className="font-mono text-sm font-bold">-</p>;
  // + ele gecen, - odenen; ilan fiyati isaretsiz
  const sign = item.kind === "sold" ? "+" : item.kind === "listed" ? "" : "-";
  return (
    <>
      <p className={`font-mono text-sm font-bold ${item.kind === "sold" ? "text-emerald-800" : ""}`}>
        {sign}
        {formatAmount(value, token.decimals)} {token.symbol}
      </p>
      <UsdPrice token={token} amount={value} />
    </>
  );
}

function Row({ item, now }: { item: WalletItem; now: number }) {
  const first = BigInt(item.tokenId);
  const ids = item.quantity > 1 ? `#${first}–#${first + BigInt(item.quantity - 1)}` : `#${first}`;
  const href = item.quantity > 1 ? `/collection/${item.collection}` : `/nft/${item.collection}/${item.tokenId}`;
  const kind = KINDS[item.kind];
  return (
    <li className="flex items-center gap-3 py-2.5">
      <Link href={href} aria-hidden tabIndex={-1} className="shrink-0">
        <TokenImage
          address={item.collection as Address}
          tokenId={first}
          alt=""
          className="h-11 w-11 border border-zinc-400 object-cover"
          fallback={<div className={`h-11 w-11 bg-gradient-to-br ${gradientFor(first)}`} />}
        />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm">
          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium ${kind.tag}`}>{kind.label}</span>
          <Link href={href} className="truncate font-medium hover:underline">
            {item.collectionName ?? "NFT"} {ids}
          </Link>
        </p>
        <p className="mt-0.5 text-xs text-zinc-600">
          {otherText(item)}
          <When at={item.at} txHash={item.txHash} now={now} />
        </p>
      </div>
      <div className="shrink-0 text-right">
        <Amount item={item} />
      </div>
    </li>
  );
}

// Profildeki "Activity" sekmesi: bagli cuzdanin mint, alis, satis, ilan ve gonderme islemleri.
export function WalletActivity({ owner }: { owner: Address }) {
  const now = useNow();
  const [filter, setFilter] = useState<WalletFilter>("all");
  const [limit, setLimit] = useState(20);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["wallet-activity", owner.toLowerCase(), filter, limit],
    staleTime: 15_000,
    refetchInterval: 30_000,
    retry: 1,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<WalletResponse> => {
      const res = await fetch(`/api/activity/wallet?address=${owner}&filter=${filter}&limit=${limit}`);
      if (!res.ok) throw new Error("activity unavailable");
      return (await res.json()) as WalletResponse;
    },
  });

  return (
    <Paper pin="yellow" className="rotate-[0.4deg]">
      <div role="group" aria-label="Filter activity" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            onClick={() => {
              setFilter(f.key);
              setLimit(20);
            }}
            className={`rounded-full border px-3 py-1 text-xs font-medium ${
              filter === f.key ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-400 hover:bg-black/5"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="mt-4 text-sm text-zinc-700">Loading...</p>
      ) : !data ? (
        <p className="mt-4 text-sm text-zinc-700">
          {isError ? "Activity could not be loaded. Try again in a minute." : "Loading..."}
        </p>
      ) : data.items.length === 0 ? (
        <p className="mt-4 text-sm text-zinc-700">
          {filter === "all" ? "No activity from this wallet yet." : "Nothing here yet."}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-zinc-500/30">
          {data.items.map((item) => (
            <Row key={item.id} item={item} now={now} />
          ))}
        </ul>
      )}

      {data?.more && limit < 200 && (
        <button type="button" className="mt-2 text-xs font-medium underline" onClick={() => setLimit(limit === 20 ? 100 : 200)}>
          Show more
        </button>
      )}
      <p className="mt-3 text-[11px] text-zinc-600">New transactions show up within a minute or two.</p>
    </Paper>
  );
}
