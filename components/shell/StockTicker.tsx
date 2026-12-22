"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { LIVELY_BOARD } from "../../config/effects";
import type { TickerItem } from "../../lib/ticker";

const GROUP = 24; // ayni anda sayfada 2 grup durur (yuzlerce token olsa da serit hafif kalir)
const PX_PER_SECOND = 45;
const CHAR_PX = 7.3; // 12px Space Mono
const GAP_PX = 40;

function priceText(value: number): string {
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value < 1 ? 4 : 2,
  });
}

const detail = (item: TickerItem) => (item.price === null ? item.name : priceText(item.price));

function Group({ items, className = "" }: { items: TickerItem[]; className?: string }) {
  return (
    <ul className={`flex w-max ${className}`}>
      {items.map((item, i) => (
        <li key={i} className="flex shrink-0 gap-2 whitespace-nowrap pr-10">
          <span className="font-bold text-white">{item.symbol}</span>
          <span className={item.price === null ? "text-white/65" : "text-emerald-300"}>{detail(item)}</span>
        </li>
      ))}
    </ul>
  );
}

// Ust cubugun altinda akan borsa seridi: Base'deki tum resmi stok tokenlari.
// Uzerine gelince durur. Bir grup ekrandan cikinca siradaki grup gelir.
export function StockTicker() {
  const [turn, setTurn] = useState(0);
  const { data, isError } = useQuery({
    queryKey: ["stock-ticker"],
    enabled: LIVELY_BOARD,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    queryFn: async (): Promise<TickerItem[]> => {
      const res = await fetch("/api/stock-ticker");
      if (!res.ok) throw new Error("ticker unavailable");
      return ((await res.json()) as { items: TickerItem[] }).items;
    },
  });

  if (!LIVELY_BOARD || isError || data?.length === 0) return null;

  const pick = (from: number) =>
    data ? Array.from({ length: GROUP }, (_, i) => data[(from + i) % data.length]) : [];
  const current = pick(turn * GROUP);
  const next = pick((turn + 1) * GROUP);
  const width = current.reduce((sum, t) => sum + (t.symbol.length + detail(t).length) * CHAR_PX + 8 + GAP_PX, 0);

  return (
    <div className="bar-ticker flex h-8 items-center border-t border-white/10 bg-[#0c0d0f] font-mono text-xs">
      <a
        href="https://www.base.org/stocks"
        target="_blank"
        rel="noopener noreferrer"
        title="Reference values from the token issuer, not live market prices"
        className="flex h-full shrink-0 items-center border-r border-white/15 px-4 font-bold text-[#8fb4ff] hover:text-white sm:px-8"
      >
        Stocks on Base
      </a>
      <div aria-hidden className="ticker-window min-w-0 flex-1 overflow-hidden pl-4">
        {data && (
          <div
            key={turn}
            className="ticker-track relative w-max"
            style={{ animationDuration: `${Math.round(width / PX_PER_SECOND)}s` }}
            onAnimationEnd={() => setTurn((t) => t + 1)}
          >
            <Group items={current} />
            <Group items={next} className="absolute left-full top-0" />
          </div>
        )}
      </div>
    </div>
  );
}
