"use client";

import { useQuery } from "@tanstack/react-query";
import type { Address } from "viem";

export type CollectionInfo = {
  name: string;
  description: string;
  imageUrl: string | null;
  kind: "edition" | "drop";
  phaseNames: string[]; // fazli koleksiyonlarda faz adlari (OG, WL, Public...)
};

// Onaylanmis bir Studio koleksiyonunun gorsel ve aciklamasi (sunucudan). Yoksa null.
export function useCollectionInfo(address: Address | undefined) {
  return useQuery({
    queryKey: ["studio-collection-info", address?.toLowerCase()],
    enabled: Boolean(address),
    staleTime: 60_000,
    retry: false,
    queryFn: async (): Promise<CollectionInfo | null> => {
      try {
        const res = await fetch(`/api/studio/collections/${address}`);
        if (!res.ok) return null;
        const json = (await res.json()) as Partial<CollectionInfo>;
        return {
          name: String(json.name ?? ""),
          description: String(json.description ?? ""),
          imageUrl: typeof json.imageUrl === "string" ? json.imageUrl : null,
          kind: json.kind === "drop" ? "drop" : "edition",
          phaseNames: Array.isArray(json.phaseNames) ? json.phaseNames.map(String) : [],
        };
      } catch {
        return null;
      }
    },
  });
}
