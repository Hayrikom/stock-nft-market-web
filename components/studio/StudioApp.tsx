"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import { useConnection, useSignMessage } from "wagmi";
import { networkConfig } from "../../config/chains";
import { apiGet, apiPost, walletErrorText } from "../../lib/studio/client";
import type { Session } from "../../lib/studio/client";
import { MAX_SUPPLY, MIN_SUPPLY } from "../../lib/studio/config";
import type { Application } from "../../lib/studio/repo";
import { Paper } from "../shell/Paper";

const inputClass =
  "w-full rounded-lg border border-zinc-400 bg-white/60 px-3 py-2 text-sm placeholder:text-zinc-500";
const primaryButton =
  "rounded-lg bg-zinc-900 px-5 py-3 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-40";

function useMounted(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
}

// Giris durumunu sunucudan okur. session === null: henuz yukleniyor.
function useSession() {
  const [session, setSession] = useState<Session | null>(null);

  const refresh = useCallback(async () => {
    const result = await apiGet<Session>("/api/studio/me");
    setSession(result.ok ? result.data : { address: null, isAdmin: false });
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { session, refresh };
}

function shorten(address: string): string {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function StatusChip({ status }: { status: Application["status"] }) {
  const style =
    status === "approved"
      ? "bg-emerald-200 text-emerald-900"
      : status === "rejected"
        ? "bg-red-200 text-red-900"
        : "bg-amber-200 text-amber-900";
  const label = status === "approved" ? "Approved" : status === "rejected" ? "Rejected" : "Pending";
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${style}`}>{label}</span>;
}

// ---------- Basvuru formu ----------

function ApplicationForm({ onSubmitted }: { onSubmitted: () => void }) {
  const tokens = networkConfig.stockTokens;
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [description, setDescription] = useState("");
  const [supply, setSupply] = useState("1000");
  const [paymentToken, setPaymentToken] = useState<string>(tokens[0]?.address ?? "");
  const [mintPrice, setMintPrice] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [done, setDone] = useState(false);

  const token = tokens.find((t) => t.address === paymentToken);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setErrors([]);
    setDone(false);
    const result = await apiPost<{ application: Application }>("/api/studio/applications", {
      name,
      symbol,
      description,
      supply: Number(supply),
      mintPrice,
      paymentToken,
      acceptedTerms: accepted,
    });
    setBusy(false);
    if (!result.ok) {
      setErrors(result.details && result.details.length > 0 ? result.details : [result.error]);
      return;
    }
    setName("");
    setSymbol("");
    setDescription("");
    setMintPrice("");
    setAccepted(false);
    setDone(true);
    onSubmitted();
  }

  if (tokens.length === 0) {
    return (
      <p className="text-sm text-zinc-700">
        No payment tokens are configured on this network yet.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Collection name</span>
          <input className={inputClass} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="My first edition" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Symbol</span>
          <input className={inputClass} value={symbol} maxLength={10} onChange={(e) => setSymbol(e.target.value.toUpperCase())} placeholder="MYED" />
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Description</span>
        <textarea className={inputClass} rows={4} value={description} maxLength={1000} onChange={(e) => setDescription(e.target.value)} placeholder="What is this collection about?" />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">
            Supply ({MIN_SUPPLY} to {MAX_SUPPLY.toLocaleString("en-US")})
          </span>
          <input className={inputClass} inputMode="numeric" value={supply} onChange={(e) => setSupply(e.target.value.replace(/[^0-9]/g, ""))} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Payment token</span>
          <select className={inputClass} value={paymentToken} onChange={(e) => setPaymentToken(e.target.value)}>
            {tokens.map((t) => (
              <option key={t.address} value={t.address}>
                {t.symbol}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">
          Mint price per NFT{token ? ` (in ${token.symbol})` : ""}
        </span>
        <input className={inputClass} inputMode="decimal" value={mintPrice} onChange={(e) => setMintPrice(e.target.value.trim())} placeholder="0.05" />
      </label>

      <p className="text-xs text-zinc-600">
        Image upload is coming soon. For now applications are text only.
      </p>

      <label className="flex items-start gap-2 text-xs text-zinc-700">
        <input type="checkbox" className="mt-0.5" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
        <span>
          I confirm that I have the rights to the content of this collection and that it does not
          contain anything illegal or infringing. I understand that supply, price and payment token
          cannot be changed after approval.
        </span>
      </label>

      {errors.length > 0 && (
        <ul role="alert" className="list-disc pl-5 text-xs text-red-700">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {done && (
        <p className="text-xs text-emerald-700">
          Application sent. You can follow its status on the right.
        </p>
      )}

      <button className={`${primaryButton} self-start`} disabled={busy || !accepted}>
        {busy ? "Sending..." : "Submit application"}
      </button>
    </form>
  );
}

// ---------- Basvurularim ----------

function MyApplications({ items, loading }: { items: Application[]; loading: boolean }) {
  const explorer = networkConfig.chain.blockExplorers?.default.url;
  const tokenSymbol = (address: string) =>
    networkConfig.stockTokens.find((t) => t.address.toLowerCase() === address)?.symbol ?? "token";

  return (
    <Paper pin="blue" className="-rotate-1">
      <h2 className="font-mono text-lg font-bold">My applications</h2>

      {loading ? (
        <p className="mt-3 text-sm text-zinc-700">Loading...</p>
      ) : items.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-700">You have not applied yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-zinc-500/30">
          {items.map((a) => (
            <li key={a.id} className="flex flex-col gap-1 py-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate font-medium">
                  {a.name} <span className="font-mono text-xs text-zinc-600">{a.symbol}</span>
                </p>
                <StatusChip status={a.status} />
              </div>
              <p className="text-xs text-zinc-600">
                {a.supply.toLocaleString("en-US")} items, {a.mintPrice} {tokenSymbol(a.paymentToken)} each
              </p>
              <p className="text-xs text-zinc-600">
                Sent {new Date(a.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
              </p>
              {a.status === "rejected" && a.rejectReason && (
                <p className="text-xs text-red-800">Reason: {a.rejectReason}</p>
              )}
              {a.status === "approved" && a.collectionAddress && (
                <p className="text-xs">
                  <Link href={`/collection/${a.collectionAddress}`} className="font-medium underline">
                    View collection
                  </Link>
                  {explorer && (
                    <>
                      {" "}
                      <a href={`${explorer}/address/${a.collectionAddress}`} target="_blank" rel="noopener noreferrer" className="underline">
                        {shorten(a.collectionAddress)}
                      </a>
                    </>
                  )}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Paper>
  );
}

// ---------- Ana bilesen ----------

export function StudioApp() {
  const mounted = useMounted();
  const connection = useConnection();
  const { mutateAsync: signMessageAsync } = useSignMessage();
  const { session, refresh } = useSession();

  const [signingIn, setSigningIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);
  const [items, setItems] = useState<Application[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);

  const wallet = connection.isConnected ? connection.address?.toLowerCase() ?? null : null;
  const signedIn = session !== null && session.address !== null && session.address === wallet;

  const loadItems = useCallback(async () => {
    setLoadingItems(true);
    const result = await apiGet<{ applications: Application[] }>("/api/studio/applications");
    if (result.ok) setItems(result.data.applications);
    setLoadingItems(false);
  }, []);

  const signedInAddress = signedIn ? session?.address : null;
  useEffect(() => {
    if (signedInAddress) void loadItems();
  }, [signedInAddress, loadItems]);

  async function handleSignIn() {
    if (!connection.address) return;
    setSigningIn(true);
    setSignInError(null);
    try {
      const nonce = await apiPost<{ nonce: string; issuedAt: string; message: string }>(
        "/api/studio/nonce",
        { address: connection.address }
      );
      if (!nonce.ok) throw new Error(nonce.error);
      const signature = await signMessageAsync({ message: nonce.data.message });
      const login = await apiPost<Session>("/api/studio/login", {
        address: connection.address,
        nonce: nonce.data.nonce,
        issuedAt: nonce.data.issuedAt,
        signature,
      });
      if (!login.ok) throw new Error(login.error);
      await refresh();
    } catch (error) {
      setSignInError(walletErrorText(error));
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    await apiPost("/api/studio/logout", {});
    setItems([]);
    await refresh();
  }

  if (!mounted) return null;

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-8 pt-2 lg:grid-cols-[1fr_22rem] lg:items-start">
      <div className="flex flex-col gap-8">
        <Paper pin="red" tape className="-rotate-1">
          <h1 className="font-mono text-2xl font-bold tracking-tight sm:text-3xl">Studio</h1>
          <p className="mt-2 text-sm text-zinc-700 sm:text-base">
            Launch your own collection. Every application is reviewed by hand. Once approved, your
            collection goes on sale right away and anyone can mint it, paid in stock tokens.
          </p>
          <ul className="mt-3 list-disc pl-5 text-xs text-zinc-700 sm:text-sm">
            <li>Between {MIN_SUPPLY} and {MAX_SUPPLY.toLocaleString("en-US")} items per collection.</li>
            <li>One image for every item (edition). More formats come later.</li>
            <li>Supply, price and payment token are fixed after approval.</li>
          </ul>
        </Paper>

        {!connection.isConnected ? (
          <Paper pin="yellow" className="rotate-1">
            <p className="font-mono text-lg font-bold">Connect your wallet</p>
            <p className="mt-2 text-sm text-zinc-700">
              Use the button at the top of the page, then come back here to sign in.
            </p>
          </Paper>
        ) : session === null ? (
          <Paper pin="yellow" className="rotate-1">
            <p className="text-sm text-zinc-700">Loading...</p>
          </Paper>
        ) : !signedIn ? (
          <Paper pin="yellow" className="rotate-1">
            <p className="font-mono text-lg font-bold">Sign in</p>
            <p className="mt-2 text-sm text-zinc-700">
              {session.address
                ? `You are signed in as ${shorten(session.address)}, but your wallet is now ${wallet ? shorten(wallet) : "different"}. Sign in again with this wallet.`
                : "Sign a short message with your wallet to prove it is yours. This sends no transaction and costs no gas."}
            </p>
            {signInError && <p role="alert" className="mt-2 text-xs text-red-700">{signInError}</p>}
            <button className={`${primaryButton} mt-3`} disabled={signingIn} onClick={handleSignIn}>
              {signingIn ? "Waiting for wallet..." : "Sign in with wallet"}
            </button>
          </Paper>
        ) : (
          <Paper pin="yellow" className="rotate-1">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-mono text-lg font-bold">New collection</h2>
              <button className="text-xs text-zinc-700 underline" onClick={handleSignOut}>
                Sign out
              </button>
            </div>
            <div className="mt-3">
              <ApplicationForm onSubmitted={loadItems} />
            </div>
          </Paper>
        )}
      </div>

      {signedIn && <MyApplications items={items} loading={loadingItems} />}
    </div>
  );
}
