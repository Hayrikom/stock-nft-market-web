"use client";

import { useQuery } from "@tanstack/react-query";
import type { Address, Hex } from "viem";
import { useReadContract } from "wagmi";
import { networkConfig } from "../../config/chains";
import { phasedFactoryAbi } from "../../config/studioAbis";

// Koleksiyon fazli fabrikalardan birinden mi acildi? (Eski fabrikalar ayri okunur.)
export function usePhasedCollection(contract: Address) {
  const edition = networkConfig.phasedEditionFactory;
  const drop = networkConfig.phasedDropFactory;
  const isEdition = useReadContract({
    address: edition ?? undefined,
    abi: phasedFactoryAbi,
    functionName: "isCollection",
    args: [contract],
    query: { enabled: edition !== null },
  });
  const isDrop = useReadContract({
    address: drop ?? undefined,
    abi: phasedFactoryAbi,
    functionName: "isCollection",
    args: [contract],
    query: { enabled: drop !== null },
  });
  const kind: "edition" | "drop" | null = isDrop.data === true ? "drop" : isEdition.data === true ? "edition" : null;
  return { phased: kind !== null, kind, factory: kind === "drop" ? drop : kind === "edition" ? edition : null };
}

export type ProofResult = { eligible: boolean; proof: Hex[] };

// Cuzdanin bir izin listesinde olup olmadigi ve kaniti (sunucudan).
export function useAllowlistProof(root: Hex | null, wallet: Address | undefined) {
  return useQuery({
    queryKey: ["allowlist-proof", root?.toLowerCase(), wallet?.toLowerCase()],
    enabled: root !== null && wallet !== undefined,
    staleTime: 5 * 60_000,
    retry: 1,
    queryFn: async (): Promise<ProofResult | null> => {
      const res = await fetch(`/api/studio/allowlists/proof?root=${root}&address=${wallet}`, { cache: "no-store" });
      if (res.status === 404) return null; // liste sitede kayitli degil
      if (!res.ok) throw new Error("Could not check the allowlist.");
      const json = (await res.json()) as { eligible?: unknown; proof?: unknown };
      const proof = Array.isArray(json.proof) ? json.proof.filter((p): p is Hex => typeof p === "string") : [];
      return { eligible: json.eligible === true, proof };
    },
  });
}
