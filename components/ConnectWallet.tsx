"use client";

import { useState, useSyncExternalStore } from "react";
import {
  useChains,
  useConnection,
  useDisconnect,
  useSwitchChain,
} from "wagmi";
import { EXPECTED_CHAIN, isExpectedChain } from "../config/chains";
import { WalletModal } from "./WalletModal";

function shorten(address: string) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

const buttonClass =
  "rounded-lg border border-zinc-300 px-4 py-3 text-sm font-medium hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900";

const primaryButtonClass =
  "rounded-lg bg-zinc-900 px-5 py-3 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200";

export function ConnectWallet() {
  // Sunucuda false, tarayicida true: cuzdan bilgisi sadece tarayicida bilinir.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const [modalOpen, setModalOpen] = useState(false);

  const connection = useConnection();
  const disconnect = useDisconnect();
  const switchChain = useSwitchChain();

  // Wagmi'nin ayarinda sadece aktif Base agi tanimli (config/wagmi.ts).
  const chains = useChains();
  const targetChain = chains[0];

  if (!mounted) return null;

  // ---------- Connected ----------
  if (connection.isConnected && connection.address) {
    const wrongNetwork = !isExpectedChain(connection.chainId);

    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-zinc-100 px-3 py-3 font-mono text-sm dark:bg-zinc-900">
            {shorten(connection.address)}
          </span>
          <button className={buttonClass} onClick={() => disconnect.mutate()}>
            Disconnect
          </button>
        </div>

        {wrongNetwork && (
          <div className="rounded-lg border border-amber-500 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            <p className="mb-2">
              This marketplace runs on <b>{EXPECTED_CHAIN.name}</b>. Your wallet
              is connected to a different network (chain ID:{" "}
              {connection.chainId}). Transactions are blocked on this network.
            </p>
            <button
              className={buttonClass}
              disabled={switchChain.isPending}
              onClick={() => switchChain.mutate({ chainId: targetChain.id })}
            >
              {switchChain.isPending ? "Waiting for wallet..." : "Switch to Base"}
            </button>
            {switchChain.error && (
              <p className="mt-2 text-xs">{switchChain.error.message}</p>
            )}
          </div>
        )}
      </div>
    );
  }

  // ---------- Not connected ----------
  return (
    <>
      <button className={primaryButtonClass} onClick={() => setModalOpen(true)}>
        Connect Wallet
      </button>
      <WalletModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}