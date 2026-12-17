"use client";

import { useQuery } from "@tanstack/react-query";
import { anyUriToHttp } from "./ipfs";

export type TokenMetadata = { name: string | null; image: string | null };

const MAX_JSON_BYTES = 100_000;

// Bir NFT metadata dosyasini (JSON) okur ve ad ile gorsel adresini dondurur.
// Gorsel adresi tarayicida acilabilir https adresine cevrilir; desteklenmeyen adresler null olur.
export async function fetchTokenMetadata(uri: string, signal?: AbortSignal): Promise<TokenMetadata> {
  const url = anyUriToHttp(uri);
  if (!url) throw new Error("Unsupported metadata address.");
  const res = await fetch(url, { signal, cache: "force-cache" });
  if (!res.ok) throw new Error(`Metadata request failed (${res.status}).`);
  const text = await res.text();
  if (text.length > MAX_JSON_BYTES) throw new Error("Metadata file is too large.");
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("Metadata file is not valid JSON.");
  }
  const obj = (typeof json === "object" && json !== null ? json : {}) as Record<string, unknown>;
  return {
    name: typeof obj.name === "string" ? obj.name.slice(0, 120) : null,
    image: typeof obj.image === "string" ? anyUriToHttp(obj.image) : null,
  };
}

export function useTokenMetadata(uri: string | null | undefined) {
  return useQuery({
    queryKey: ["token-metadata", uri],
    enabled: Boolean(uri),
    staleTime: Infinity,
    retry: 1,
    queryFn: ({ signal }) => fetchTokenMetadata(uri as string, signal),
  });
}
