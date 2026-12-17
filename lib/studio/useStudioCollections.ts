"use client";

import { useQuery } from "@tanstack/react-query";
import type { Address } from "viem";
import { useConfig } from "wagmi";
import { readContract } from "wagmi/actions";
import { networkConfig } from "../../config/chains";
import { dropCollectionAbi, dropFactoryAbi, studioCollectionAbi, studioFactoryAbi } from "../../config/studioAbis";

export type StudioCollection = {
  address: Address;
  name: string;
  symbol: string;
  price: bigint;
  maxSupply: bigint;
  totalSupply: bigint;
  paymentToken: Address;
  mintPaused: boolean;
  kind: "edition" | "drop";
  mintEnd: bigint | null; // sadece drop
};

// Fabrikalardan olusturulmus Studio koleksiyonlarini (once drop'lar, sonra tek gorselliler; her grupta en yeni once)
// ve temel bilgilerini okur. Okumalar wagmi tarafindan otomatik olarak toplu (multicall) gonderilir.
export function useStudioCollections(limit = 24) {
  const config = useConfig();
  const factory = networkConfig.studioFactory;
  const dropFactory = networkConfig.dropFactory;

  return useQuery({
    queryKey: ["studio-collections", factory, dropFactory, limit],
    enabled: factory !== null || dropFactory !== null,
    refetchInterval: 20_000,
    queryFn: async (): Promise<StudioCollection[]> => {
      const sources: { factory: Address; kind: "edition" | "drop" }[] = [];
      if (dropFactory) sources.push({ factory: dropFactory, kind: "drop" });
      if (factory) sources.push({ factory, kind: "edition" });

      const found: { address: Address; kind: "edition" | "drop" }[] = [];
      for (const src of sources) {
        if (found.length >= limit) break;
        const abi = src.kind === "drop" ? dropFactoryAbi : studioFactoryAbi;
        const count = Number(await readContract(config, { address: src.factory, abi, functionName: "collectionsCount" }));
        const take = Math.min(count, limit - found.length);
        const indexes = Array.from({ length: take }, (_, i) => count - 1 - i);
        const addresses = await Promise.all(
          indexes.map((i) => readContract(config, { address: src.factory, abi, functionName: "collectionAt", args: [BigInt(i)] }))
        );
        for (const address of addresses) found.push({ address, kind: src.kind });
      }

      return Promise.all(
        found.map(async ({ address, kind }) => {
          const read = <F extends "name" | "symbol" | "price" | "maxSupply" | "totalSupply" | "paymentToken" | "mintPaused">(
            functionName: F
          ) => readContract(config, { address, abi: studioCollectionAbi, functionName });
          const [name, symbol, price, maxSupply, totalSupply, paymentToken, mintPaused, mintEnd] = await Promise.all([
            read("name"),
            read("symbol"),
            read("price"),
            read("maxSupply"),
            read("totalSupply"),
            read("paymentToken"),
            read("mintPaused"),
            kind === "drop"
              ? readContract(config, { address, abi: dropCollectionAbi, functionName: "mintEnd" })
              : Promise.resolve(null),
          ]);
          return { address, name, symbol, price, maxSupply, totalSupply, paymentToken, mintPaused, kind, mintEnd };
        })
      );
    },
  });
}
