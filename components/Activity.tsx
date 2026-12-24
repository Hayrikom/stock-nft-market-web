"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Address } from "viem";
import { findStockToken, networkConfig } from "../config/chains";
import { useActivity } from "../lib/activity/useActivity";
import type { ActivityItem, SalesTotal } from "../lib/activity/types";
import { formatAmount, shortenAddress } from "../lib/format";
import { gradientFor } from "../lib/look";
import { UsdPrice } from "./FiatHint";
import { Paper } from "./shell/Paper";
import { TokenImage } from "./studio/TokenImage";

function ago(iso: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function amountText(price: string, paymentToken: string | null): string {
  if (BigInt(price) === BigInt(0)) return "Free";
  const token = paymentToken ? findStockToken(paymentToken) : undefined;
  return token ? `${formatAmount(BigInt(price), token.decimals)} ${token.symbol}` : "-";
}

function KindTag({ kind }: { kind: ActivityItem["kind"] }) {
  return (
    <span
      className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
        kind === "sale" ? "bg-emerald-200 text-emerald-900" : "bg-sky-200 text-sky-900"
      }`}
    >
      {kind === "sale" ? "Sold" : "Minted"}
    </span>
  );
}

function When({ item, now }: { item: ActivityItem; now: number }) {
  const explorer = networkConfig.chain.blockExplorers?.default.url;
  const text = ago(item.at, now);
  const title = new Date(item.at).toLocaleString("en-US");
  if (!explorer) return <span title={title}>{text}</span>;
  return (
    <a
      href={`${explorer}/tx/${item.txHash}`}
      target="_blank"
      rel="noopener noreferrer"
      title={title}
      className="underline hover:text-black"
    >
      {text}
    </a>
  );
}

function ActivityRow({ item, now, showCollection }: { item: ActivityItem; now: number; showCollection: boolean }) {
  const first = BigInt(item.tokenId);
  const name = showCollection ? `${item.collectionName ?? "NFT"} ` : "";
  const last = first + BigInt(item.quantity - 1);
  const title = item.quantity > 1 ? `${name}#${first}–#${last}` : `${name}#${first}`;
  const href = item.quantity > 1 ? `/collection/${item.collection}` : `/nft/${item.collection}/${item.tokenId}`;
  const token = item.paymentToken ? findStockToken(item.paymentToken) : undefined;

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
          <KindTag kind={item.kind} />
          <Link href={href} className="truncate font-medium hover:underline">
            {title}
          </Link>
        </p>
        <p className="mt-0.5 text-xs text-zinc-600">
          {item.kind === "sale" ? "bought by" : "by"} {shortenAddress(item.to as Address)} · <When item={item} now={now} />
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="font-mono text-sm font-bold">{amountText(item.price, item.paymentToken)}</p>
        <UsdPrice token={token} amount={BigInt(item.price)} />
      </div>
    </li>
  );
}

function ActivityList({ items, showCollection }: { items: ActivityItem[]; showCollection: boolean }) {
  const now = useNow();
  return (
    <ul className="mt-2 divide-y divide-zinc-500/30">
      {items.map((item) => (
        <ActivityRow key={item.id} item={item} now={now} showCollection={showCollection} />
      ))}
    </ul>
  );
}

// Ana sayfa: tum koleksiyonlardaki son satislar ve mintler. Kayit yoksa hic gorunmez.
export function RecentActivity() {
  const { data } = useActivity({ limit: 6 });
  if (!data || data.items.length === 0) return null;
  return (
    <Paper pin="green" className="rotate-1">
      <h2 className="font-mono text-lg font-bold">Recent activity</h2>
      <ActivityList items={data.items} showCollection />
    </Paper>
  );
}

function totalText(t: SalesTotal): string {
  return `${t.sales} sale${t.sales === 1 ? "" : "s"} · ${amountText(t.volume, t.paymentToken)} volume`;
}

// Koleksiyon sayfasi: bu koleksiyonun satislari, mintleri ve toplam hacmi
export function CollectionActivity({ contract }: { contract: Address }) {
  const [limit, setLimit] = useState(10);
  const { data } = useActivity({ collection: contract, limit });
  if (!data || data.items.length === 0) return null;
  return (
    <Paper pin="green" className="-rotate-[0.5deg]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="font-mono text-lg font-bold">Activity</h2>
        <p className="text-xs text-zinc-600">
          {data.totals.length > 0 ? data.totals.map(totalText).join(" + ") : "No sales yet"}
        </p>
      </div>
      <ActivityList items={data.items} showCollection={false} />
      {data.items.length === limit && limit < 50 && (
        <button type="button" className="mt-2 text-xs font-medium underline" onClick={() => setLimit(50)}>
          Show more
        </button>
      )}
    </Paper>
  );
}

// NFT sayfasi: bu NFT'nin fiyat gecmisi (mint ve satislar)
export function PriceHistory({ contract, tokenId }: { contract: Address; tokenId: bigint }) {
  const now = useNow();
  const { data } = useActivity({ collection: contract, tokenId: tokenId.toString(), limit: 20 });
  if (!data || data.items.length === 0) return null;
  return (
    <Paper pin="green" className="rotate-1">
      <h2 className="font-mono text-lg font-bold">Price history</h2>
      <ul className="mt-2 divide-y divide-zinc-500/30">
        {data.items.map((item) => {
          const each = (BigInt(item.price) / BigInt(item.quantity)).toString(); // toplu mint'te adet basina
          return (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <KindTag kind={item.kind} />
                <p className="mt-1 text-xs text-zinc-600">
                  {item.kind === "sale" && item.from ? `${shortenAddress(item.from as Address)} → ` : "by "}
                  {shortenAddress(item.to as Address)} · <When item={item} now={now} />
                </p>
              </div>
              <p className="shrink-0 font-mono text-sm font-bold">{amountText(each, item.paymentToken)}</p>
            </li>
          );
        })}
      </ul>
    </Paper>
  );
}
