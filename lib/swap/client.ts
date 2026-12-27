"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { SwapState } from "./access";
import type { SwapBuild, SwapQuote } from "./types";

async function readError(res: Response): Promise<Error> {
  const json = (await res.json().catch(() => null)) as { error?: string } | null;
  return new Error(json?.error ?? "Something went wrong. Try again.");
}

export function useSwapState(wallet: string | undefined) {
  return useQuery({
    queryKey: ["swap-state", wallet?.toLowerCase() ?? null],
    staleTime: 5 * 60_000,
    retry: 1,
    queryFn: async (): Promise<SwapState> => {
      const res = await fetch(`/api/swap/status${wallet ? `?wallet=${wallet}` : ""}`);
      if (!res.ok) return "off";
      return ((await res.json()) as { state: SwapState }).state;
    },
  });
}

export function useSwapQuote(sell: string, buy: string, amount: bigint | null, wallet: string | undefined, paused: boolean) {
  return useQuery({
    queryKey: ["swap-quote", sell, buy, amount?.toString() ?? null, wallet?.toLowerCase() ?? null],
    enabled: amount !== null && !paused,
    staleTime: 10_000,
    refetchInterval: paused ? false : 15_000,
    retry: false,
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }): Promise<SwapQuote> => {
      const params = new URLSearchParams({ sell, buy, amount: amount!.toString(), ...(wallet ? { wallet } : {}) });
      const res = await fetch(`/api/swap/quote?${params}`, { signal });
      if (!res.ok) throw await readError(res);
      return (await res.json()) as SwapQuote;
    },
  });
}

export async function requestBuild(body: {
  sell: string;
  buy: string;
  amount: string;
  minOut: string;
  slippageBps: number;
  wallet: string;
}): Promise<SwapBuild> {
  const res = await fetch("/api/swap/build", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw await readError(res);
  return (await res.json()) as SwapBuild;
}
