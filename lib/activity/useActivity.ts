"use client";

import { useQuery } from "@tanstack/react-query";
import type { ActivityResponse } from "./types";

// Son satislar ve mintler (sunucudan). collection / tokenId verilirse sadece onlar.
export function useActivity({
  collection,
  tokenId,
  limit,
}: {
  collection?: string;
  tokenId?: string;
  limit: number;
}) {
  return useQuery({
    queryKey: ["activity", collection?.toLowerCase() ?? null, tokenId ?? null, limit],
    staleTime: 15_000,
    refetchInterval: 30_000,
    retry: 1,
    queryFn: async (): Promise<ActivityResponse> => {
      const params = new URLSearchParams({ limit: String(limit) });
      if (collection) params.set("collection", collection);
      if (tokenId) params.set("token", tokenId);
      const res = await fetch(`/api/activity?${params}`);
      if (!res.ok) throw new Error("activity unavailable");
      return (await res.json()) as ActivityResponse;
    },
  });
}
