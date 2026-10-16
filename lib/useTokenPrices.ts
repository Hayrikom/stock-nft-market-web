"use client";

import { useQuery } from "@tanstack/react-query";
import { formatUnits } from "viem";
import type { StockTokenConfig } from "../config/chains";

export type PriceEntry = { nav: number; updatedAt: string };
export type PricesResponse = {
  generatedAt?: string;
  prices: Record<string, PriceEntry>;
};

// Fiyat 3 gunden eskiyse gostermeyiz (hafta sonu gecikmesini tolere eder, daha fazlasini degil).
const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;

async function fetchPrices(): Promise<PricesResponse> {
  const res = await fetch("/api/token-prices");
  if (!res.ok) return { prices: {} };
  return (await res.json()) as PricesResponse;
}

export function useTokenPrices() {
  return useQuery({
    queryKey: ["token-prices"],
    queryFn: fetchPrices,
    staleTime: 60_000,
    refetchInterval: 120_000,
  });
}

export type FiatQuote = {
  usd: number;
  ageMs: number;
  referenceSymbol?: string;
};

// Bir miktarin dolar karsiligini hesaplar; fiyat yoksa ya da cok bayatsa null doner.
export function quoteFor(
  data: PricesResponse | undefined,
  token: StockTokenConfig,
  amount: bigint
): FiatQuote | null {
  if (!data?.generatedAt) return null;

  const sourceAddress = (
    token.priceReference?.address ?? token.address
  ).toLowerCase();
  const entry = data.prices[sourceAddress];
  if (!entry) return null;

  const ageMs = Date.parse(data.generatedAt) - Date.parse(entry.updatedAt);
  if (!Number.isFinite(ageMs) || ageMs > MAX_AGE_MS) return null;

  const units = Number(formatUnits(amount, token.decimals));
  return {
    usd: units * entry.nav,
    ageMs: Math.max(ageMs, 0),
    referenceSymbol: token.priceReference?.symbol,
  };
}