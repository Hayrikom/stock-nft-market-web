"use client";

import { useEffect } from "react";
import { useConnect, useConnectors } from "wagmi";
import type { Connector } from "wagmi";

type WalletModalProps = {
  open: boolean;
  onClose: () => void;
};

function friendlyError(error: Error): string {
  const message =
    "shortMessage" in error && typeof error.shortMessage === "string"
      ? error.shortMessage
      : error.message;
  if (/reject|denied|cancel/i.test(message)) {
    return "Connection request was rejected. Please try again.";
  }
  return message;
}

function displayName(connector: Connector): string {
  return connector.id === "injected" ? "Browser Wallet" : connector.name;
}

// Logo gondermeyen baglayicilar icin projeye koydugumuz resmi logolar.
function localIconFor(connector: Connector): string | undefined {
  const id = connector.id.toLowerCase();
  if (id.includes("metamask")) return "/wallets/metamask.svg";
  if (id === "baseaccount") return "/wallets/base.svg";
  return undefined;
}

function WalletIcon({ connector }: { connector: Connector }) {
  const src = connector.icon ?? localIconFor(connector);
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" className="h-9 w-9 rounded-lg" />;
  }
  return (
    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-200 text-sm font-semibold dark:bg-zinc-700">
      {connector.name.charAt(0)}
    </span>
  );
}

const rowClass =
  "flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-zinc-50 disabled:opacity-50 dark:hover:bg-zinc-800";

// Pencere kapaliyken hicbir sey render edilmez; acilinca icerik yeniden kurulur.
// Boylece onceki baglanti hatasi bir sonraki acilista temizlenmis olur.
export function WalletModal({ open, onClose }: WalletModalProps) {
  if (!open) return null;
  return <WalletModalContent onClose={onClose} />;
}

function WalletModalContent({ onClose }: { onClose: () => void }) {
  const connectors = useConnectors();
  const connect = useConnect();

  // ESC tusu ile kapat
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  // Tarayicida otomatik bulunan cuzdanlar (EIP-6963) varsa genel "Injected" satirini gizle
  const hasDiscovered = connectors.some(
    (c) => c.type === "injected" && c.id !== "injected"
  );
  const walletConnectConnector = connectors.find((c) => c.id === "walletConnect");
    // Tarayicida hicbir cuzdan saglayicisi yoksa genel "Browser Wallet" satiri anlamsiz.
  const hasInjectedProvider = "ethereum" in window;
  const mainConnectors = connectors.filter(
    (c) =>
      c.id !== "walletConnect" &&
      !(c.id === "injected" && (hasDiscovered || !hasInjectedProvider))
  );

  function handleConnect(connector: Connector) {
    connect.mutate({ connector }, { onSuccess: () => onClose() });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="wallet-modal-title"
        className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl dark:bg-zinc-900 sm:max-w-md sm:rounded-2xl"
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

        <h2
          id="wallet-modal-title"
          className="mb-1 text-center text-xl font-semibold"
        >
          Connect a wallet
        </h2>
        <p className="mb-5 text-center text-sm text-zinc-500">
          Choose a wallet to continue. This app runs on Base.
        </p>

        <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {mainConnectors.map((connector) => (
            <li key={connector.uid}>
              <button
                className={rowClass}
                disabled={connect.isPending}
                onClick={() => handleConnect(connector)}
              >
                <WalletIcon connector={connector} />
                <span className="flex-1 font-medium">
                  {displayName(connector)}
                </span>
                {connector.type === "injected" && connector.id !== "injected" && (
                  <span className="rounded-md bg-zinc-200 px-2 py-1 text-xs dark:bg-zinc-700">
                    Installed
                  </span>
                )}
              </button>
            </li>
          ))}

          {walletConnectConnector && (
            <li>
              <button
                className={rowClass}
                disabled={connect.isPending}
                onClick={() => handleConnect(walletConnectConnector)}
              >
                <span className="flex-1 font-medium">More Wallet Options</span>
              </button>
            </li>
          )}
        </ul>

        {connect.isPending && (
          <p className="mt-3 text-center text-sm text-zinc-500">
            Waiting for your wallet...
          </p>
        )}
        {connect.error && (
          <p role="alert" className="mt-3 text-center text-sm text-red-600">
            {friendlyError(connect.error)}
          </p>
        )}
      </div>
    </div>
  );
}