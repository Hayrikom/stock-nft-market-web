"use client";

import { useQuery } from "@tanstack/react-query";
import type { Address } from "viem";
import { useConfig } from "wagmi";
import { readContract } from "wagmi/actions";
import { networkConfig } from "../../config/chains";
import { studioCollectionAbi, studioFactoryAbi } from "../../config/studioAbis";

export type StudioCollection = {
  address: Address;
  name: string;
  symbol: string;
  price: bigint;
  maxSupply: bigint;
  totalSupply: bigint;
  paymentToken: Address;
  mintPaused: boolean;
};

// Fabrikadan olusturulmus Studio koleksiyonlarini (en yeni once) ve temel bilgilerini okur.
// Okumalar wagmi tarafindan otomatik olarak toplu (multicall) gonderilir.
export function useStudioCollections(limit = 24) {
  const config = useConfig();
  const factory = networkConfig.studioFactory;

  return useQuery({
    queryKey: ["studio-collections", factory, limit],
    enabled: factory !== null,
    refetchInterval: 20_000,
    queryFn: async (): Promise<StudioCollection[]> => {
      if (!factory) return [];
      const count = Number(
        await readContract(config, { address: factory, abi: studioFactoryAbi, functionName: "collectionsCount" })
      );
      const indexes = Array.from({ length: Math.min(count, limit) }, (_, i) => count - 1 - i);
      const addresses = await Promise.all(
        indexes.map((i) =>
          readContract(config, { address: factory, abi: studioFactoryAbi, functionName: "collectionAt", args: [BigInt(i)] })
        )
      );
      return Promise.all(
        addresses.map(async (address) => {
          const read = <F extends "name" | "symbol" | "price" | "maxSupply" | "totalSupply" | "paymentToken" | "mintPaused">(
            functionName: F
          ) => readContract(config, { address, abi: studioCollectionAbi, functionName });
          const [name, symbol, price, maxSupply, totalSupply, paymentToken, mintPaused] = await Promise.all([
            read("name"),
            read("symbol"),
            read("price"),
            read("maxSupply"),
            read("totalSupply"),
            read("paymentToken"),
            read("mintPaused"),
          ]);
          return { address, name, symbol, price, maxSupply, totalSupply, paymentToken, mintPaused };
        })
      );
    },
  });
}
