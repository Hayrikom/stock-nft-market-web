"use client";

import { useQuery } from "@tanstack/react-query";
import type { Address } from "viem";
import { useConfig } from "wagmi";
import { readContract } from "wagmi/actions";
import { networkConfig } from "../../config/chains";
import {
  dropCollectionAbi,
  dropFactoryAbi,
  phasedCollectionAbi,
  phasedFactoryAbi,
  studioCollectionAbi,
  studioFactoryAbi,
} from "../../config/studioAbis";
import { phaseState } from "./phases";

export type StudioCollection = {
  address: Address;
  name: string;
  symbol: string;
  // Fazsiz: sabit fiyat. Fazli: acik fazin fiyati, yoksa siradaki fazin; hic kalmadiysa son fazin. null: bilinmiyor.
  price: bigint | null;
  maxSupply: bigint;
  totalSupply: bigint;
  paymentToken: Address;
  mintPaused: boolean;
  kind: "edition" | "drop";
  phased: boolean;
  mintEnd: bigint | null; // mint bitisi (drop ya da son fazi bitisli fazli koleksiyon); yoksa null
};

type Source = { factory: Address; kind: "edition" | "drop"; phased: boolean };

// Fabrikalardan olusturulmus Studio koleksiyonlarini (once fazli, sonra eski fabrikalar; drop'lar once;
// her grupta en yeni once) ve temel bilgilerini okur. Okumalar wagmi tarafindan otomatik olarak toplu
// (multicall) gonderilir.
export function useStudioCollections(limit = 24) {
  const config = useConfig();
  const sources: Source[] = [];
  if (networkConfig.phasedDropFactory) sources.push({ factory: networkConfig.phasedDropFactory, kind: "drop", phased: true });
  if (networkConfig.phasedEditionFactory) {
    sources.push({ factory: networkConfig.phasedEditionFactory, kind: "edition", phased: true });
  }
  if (networkConfig.dropFactory) sources.push({ factory: networkConfig.dropFactory, kind: "drop", phased: false });
  if (networkConfig.studioFactory) sources.push({ factory: networkConfig.studioFactory, kind: "edition", phased: false });

  return useQuery({
    queryKey: ["studio-collections", sources.map((s) => s.factory).join(","), limit],
    enabled: sources.length > 0,
    refetchInterval: 20_000,
    queryFn: async (): Promise<StudioCollection[]> => {
      const found: { address: Address; kind: "edition" | "drop"; phased: boolean }[] = [];
      for (const src of sources) {
        if (found.length >= limit) break;
        const abi = src.phased ? phasedFactoryAbi : src.kind === "drop" ? dropFactoryAbi : studioFactoryAbi;
        const count = Number(await readContract(config, { address: src.factory, abi, functionName: "collectionsCount" }));
        const take = Math.min(count, limit - found.length);
        const indexes = Array.from({ length: take }, (_, i) => count - 1 - i);
        const addresses = await Promise.all(
          indexes.map((i) => readContract(config, { address: src.factory, abi, functionName: "collectionAt", args: [BigInt(i)] }))
        );
        for (const address of addresses) found.push({ address, kind: src.kind, phased: src.phased });
      }

      const nowSec = Math.floor(Date.now() / 1000);
      return Promise.all(
        found.map(async ({ address, kind, phased }): Promise<StudioCollection> => {
          const read = <F extends "name" | "symbol" | "maxSupply" | "totalSupply" | "paymentToken" | "mintPaused">(
            functionName: F
          ) => readContract(config, { address, abi: studioCollectionAbi, functionName });
          const [name, symbol, maxSupply, totalSupply, paymentToken, mintPaused] = await Promise.all([
            read("name"),
            read("symbol"),
            read("maxSupply"),
            read("totalSupply"),
            read("paymentToken"),
            read("mintPaused"),
          ]);

          if (phased) {
            const phases = await readContract(config, { address, abi: phasedCollectionAbi, functionName: "allPhases" });
            const live = phases.find((p) => phaseState(p, nowSec) === "live");
            const next = phases.find((p) => phaseState(p, nowSec) === "upcoming");
            const last = phases[phases.length - 1];
            const price = (live ?? next ?? last)?.price ?? null;
            const mintEnd = last && last.end !== BigInt(0) ? last.end : null;
            return { address, name, symbol, price, maxSupply, totalSupply, paymentToken, mintPaused, kind, phased, mintEnd };
          }

          const [price, mintEnd] = await Promise.all([
            readContract(config, { address, abi: studioCollectionAbi, functionName: "price" }),
            kind === "drop"
              ? readContract(config, { address, abi: dropCollectionAbi, functionName: "mintEnd" })
              : Promise.resolve(null),
          ]);
          return { address, name, symbol, price, maxSupply, totalSupply, paymentToken, mintPaused, kind, phased, mintEnd };
        })
      );
    },
  });
}
