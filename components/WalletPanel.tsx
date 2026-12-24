"use client";

import { useSyncExternalStore } from "react";
import { erc20Abi } from "viem";
import type { Address } from "viem";
import { useConnection, useReadContracts } from "wagmi";
import { networkConfig } from "../config/chains";
import { formatAmount } from "../lib/format";
import { Paper } from "./shell/Paper";
import { TokenIcon } from "./TokenIcon";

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
      <p className="mt-3 text-sm text-zinc-700">
        No supported stock tokens configured yet.
      </p>
    );
  }

  return (
    <ul className="mt-3 divide-y divide-zinc-500/30">
      {tokens.map((token, index) => {
        const entry = reads.data?.[index];
        return (
          <li
            key={token.address}
            className="flex items-center justify-between gap-3 py-2"
          >
            <div className="flex min-w-0 items-center gap-3">
              <TokenIcon token={token} />
              <div className="min-w-0">
                <p className="font-mono text-sm font-bold">{token.symbol}</p>
                <p className="truncate text-xs text-zinc-600">{token.name}</p>
              </div>
            </div>
            <p className="shrink-0 font-mono text-sm font-bold">
              {entry?.status === "success"
                ? formatAmount(entry.result, token.decimals)
                : reads.isLoading
                  ? "Loading..."
                  : "-"}
            </p>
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

  if (!mounted) return null;

  if (!connection.isConnected || !connection.address) {
    return (
      <Paper pin="green" className="-rotate-1">
        <h2 className="font-mono text-lg font-bold">Your profile</h2>
        <p className="mt-2 text-sm text-zinc-700">
          Connect your wallet with the button at the top to see your stock
          tokens and your NFTs.
        </p>
      </Paper>
    );
  }

  return (
    <Paper pin="green" className="-rotate-1">
      <h2 className="font-mono text-lg font-bold">Your stock tokens</h2>
      <p className="font-hand text-xl leading-none text-zinc-700">
        balances on {networkConfig.chain.name}
      </p>
      <TokenBalances address={connection.address} />
    </Paper>
  );
}
