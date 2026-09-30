"use client";

import { useEffect, useState } from "react";
import type { Address } from "viem";
import { useBalance, useDisconnect } from "wagmi";
import { networkConfig } from "../config/chains";
import { formatAmount, shortenAddress } from "../lib/format";

type AccountModalProps = {
  open: boolean;
  address: Address;
  onClose: () => void;
};

const EMOJIS = ["🌶️", "🦊", "🐼", "🐙", "🦉", "🐳", "🌵", "🍀", "🔥", "⚡", "🍉", "🎲"];
const COLORS = [
  "#ef6a5a",
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#f97316",
];

// Adresten her zaman ayni avatari uretir (emoji + renk).
function avatarFor(address: string) {
  const n = parseInt(address.slice(2, 10), 16);
  return {
    emoji: EMOJIS[n % EMOJIS.length],
    color: COLORS[Math.floor(n / 16) % COLORS.length],
  };
}

function CopyIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h9" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

const actionClass =
  "flex flex-col items-center gap-2 rounded-xl border border-zinc-200 px-4 py-4 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800";

// Pencere kapaliyken hicbir sey render edilmez; acilinca icerik yeniden kurulur.
export function AccountModal({ open, address, onClose }: AccountModalProps) {
  if (!open) return null;
  return <AccountModalContent address={address} onClose={onClose} />;
}

function AccountModalContent({
  address,
  onClose,
}: {
  address: Address;
  onClose: () => void;
}) {
  const balance = useBalance({ address });
  const disconnect = useDisconnect();
  const [copied, setCopied] = useState(false);

  const avatar = avatarFor(address);
  const explorerUrl = networkConfig.chain.blockExplorers?.default.url;

  // ESC tusu ile kapat
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  // "Copied!" yazisini 1.5 saniye sonra geri al
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
    } catch {
      // Tarayici panoya erisimi engellediyse sessizce gec.
    }
  }

  function handleDisconnect() {
    disconnect.mutate();
    onClose();
  }

  const balanceText = balance.data
    ? `${formatAmount(balance.data.value, balance.data.decimals)} ${balance.data.symbol}`
    : balance.isLoading
      ? "Loading..."
      : "-";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Account"
        className="w-full rounded-t-2xl bg-white p-5 shadow-xl dark:bg-zinc-900 sm:max-w-sm sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex justify-end">
          <button
            aria-label="Close"
            onClick={onClose}
            className="rounded-full p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-col items-center gap-1 pb-5">
          <div
            className="flex h-20 w-20 items-center justify-center rounded-full text-4xl"
            style={{ backgroundColor: avatar.color }}
          >
            {avatar.emoji}
          </div>
          <p className="mt-3 text-xl font-semibold">{shortenAddress(address)}</p>
          <p className="text-sm font-medium text-zinc-500">{balanceText}</p>
          <p className="text-xs text-zinc-400">{networkConfig.chain.name}</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button className={actionClass} onClick={copyAddress}>
            <CopyIcon />
            {copied ? "Copied!" : "Copy address"}
          </button>
          <button className={actionClass} onClick={handleDisconnect}>
            <LogoutIcon />
            Disconnect
          </button>
        </div>

        {explorerUrl && (
          <a
            href={`${explorerUrl}/address/${address}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 block text-center text-sm text-zinc-500 underline hover:text-zinc-700 dark:hover:text-zinc-300"
          >
            View on block explorer
          </a>
        )}
      </div>
    </div>
  );
}