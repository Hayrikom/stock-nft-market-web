"use client";

import { useSyncExternalStore } from "react";
import { erc20Abi } from "viem";
import type { Address } from "viem";
import { useConnection, useReadContracts } from "wagmi";
import { networkConfig } from "../config/chains";
import { formatAmount } from "../lib/format";

function TokenBalances({ address }: { address: Address }) {
  const tokens = networkConfig.stockTokens;

  // Her stock token icin balanceOf(address) cagrisi; hepsi tek istekte okunur.
  const reads = useReadContracts({
    contracts: tokens.map((token) => ({
      address: token.address,
      abi: erc20Abi,
      functionName: "balanceOf" as const,
      args: [address] as const,
    })),
  });

  if (tokens.length === 0) {
    return (
      <p className="text-sm text-zinc-500">
        No supported stock tokens configured yet.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
      {tokens.map((token, index) => {
        const entry = reads.data?.[index];
        return (
          <li key={token.address} className="flex justify-between py-2">
            <span>{token.symbol}</span>
            <span className="font-mono">
              {entry?.status === "success"
                ? formatAmount(entry.result, token.decimals)
                : reads.isLoading
                  ? "Loading..."
                  : "-"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function WalletPanel() {
  // Sunucuda false, tarayicida true (cuzdan bilgisi sadece tarayicida bilinir).
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const connection = useConnection();

  if (!mounted || !connection.isConnected || !connection.address) return null;

  return (
    <section className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <h2 className="text-base font-semibold">Your stock tokens</h2>
      <p className="mb-2 text-xs text-zinc-500">
        Read from {networkConfig.chain.name}
      </p>
      <TokenBalances address={connection.address} />
    </section>
  );
}