"use client";

import type { StockTokenConfig } from "../config/chains";
import { quoteFor, useTokenPrices } from "../lib/useTokenPrices";

function ageText(ageMs: number): string {
  const minutes = Math.round(ageMs / 60000);
  if (minutes < 60) return `${Math.max(minutes, 1)} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.round(hours / 24)} days ago`;
}

export function FiatHint({
  token,
  amount,
}: {
  token: StockTokenConfig;
  amount: bigint;
}) {
  const { data } = useTokenPrices();
  const quote = quoteFor(data, token, amount);
  if (!quote) return null;

  const usd = quote.usd.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: quote.usd < 1 ? 4 : 2,
  });

  return (
    <p className="text-xs text-zinc-500">
      ≈ {usd} · reference value
      {quote.referenceSymbol
        ? ` (test token, priced like ${quote.referenceSymbol})`
        : ""}
      , updated {ageText(quote.ageMs)}. Not a live market price.
    </p>
  );
}