"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import { networkConfig, phasesEnabled } from "../../config/chains";
import { apiGet, apiPost } from "../../lib/studio/client";
import { IMAGE_MAX_BYTES, gatewayImgCrossOrigin, ipfsToHttp } from "../../lib/studio/ipfs";
import { MAX_SUPPLY, MIN_SUPPLY } from "../../lib/studio/config";
import type { Application, CollectionKind } from "../../lib/studio/repo";
import { MAX_MINT_DAYS, MIN_MINT_DAYS } from "../../lib/studio/validation";
import { StudioIdeaDoodle, StudioMargins } from "../shell/PageDoodles";
import { Paper } from "../shell/Paper";
import { PhaseEditor, draftsToPayload, newDraft, type PhaseDraft } from "./PhaseEditor";
import { PhaseSummary } from "./PhaseSummary";
import { useStudioAuth } from "./useStudioAuth";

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
  // Fazli fabrikalar kuruluysa yeni basvurular fazlidir (fiyat ve sure fazlardan gelir).
  const phased = phasesEnabled();
  const dropsOpen = phased || networkConfig.dropFactory !== null;
  const [drafts, setDrafts] = useState<PhaseDraft[]>(() => [newDraft()]);
  const [kind, setKind] = useState<CollectionKind>("edition");
  const [baseUri, setBaseUri] = useState("");
  const [mintDays, setMintDays] = useState("7");
  const [acceptedHosting, setAcceptedHosting] = useState(false);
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
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);

  async function handleFile(file: File | undefined) {
    setImageError(null);
    setImageUrl(null);
    setPreview(null);
    if (!file) return;
    if (!/^image\/(png|jpeg|gif)$/.test(file.type)) {
      setImageError("Only PNG, JPG or GIF images are allowed.");
      return;
    }
    if (file.size > IMAGE_MAX_BYTES) {
      setImageError("Image must be 2 MB or smaller.");
      return;
    }
    setPreview(URL.createObjectURL(file));
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/studio/upload", { method: "POST", body, cache: "no-store" });
      const json = (await res.json().catch(() => ({}))) as { imageUrl?: unknown; error?: unknown };
      if (!res.ok || typeof json.imageUrl !== "string") {
        setPreview(null);
        setImageError(typeof json.error === "string" ? json.error : "Upload failed. Please try again.");
      } else {
        setImageUrl(json.imageUrl);
      }
    } catch {
      setPreview(null);
      setImageError("Network error. Please try again.");
    }
    setUploading(false);
  }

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
      ...(phased ? { phases: draftsToPayload(drafts) } : { mintPrice }),
      paymentToken,
      acceptedTerms: accepted,
      imageUrl,
      kind,
      ...(kind === "drop"
        ? { baseUri: baseUri.trim(), acceptedHosting, ...(phased ? {} : { mintDays: Number(mintDays) }) }
        : {}),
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
    setImageUrl(null);
    setPreview(null);
    setFileName(null);
    setAccepted(false);
    setBaseUri("");
    setAcceptedHosting(false);
    setDrafts([newDraft()]);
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
      {dropsOpen && (
        <fieldset className="flex flex-col gap-2 text-sm">
          <legend className="mb-1 font-medium">Collection type</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                { value: "edition", title: "Single image", note: "Every NFT shares one image." },
                { value: "drop", title: "Unique NFTs", note: "Each NFT has its own image, revealed after the mint." },
              ] as const
            ).map((option) => (
              <label
                key={option.value}
                className={`flex cursor-pointer flex-col gap-0.5 rounded-lg border-2 px-3 py-2 ${
                  kind === option.value ? "border-zinc-900 bg-white" : "border-zinc-400 bg-white/40"
                }`}
              >
                <span className="flex items-center gap-2 font-semibold">
                  <input
                    type="radio"
                    name="kind"
                    value={option.value}
                    checked={kind === option.value}
                    onChange={() => setKind(option.value)}
                  />
                  {option.title}
                </span>
                <span className="text-xs text-zinc-600">{option.note}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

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

      {phased ? (
        <PhaseEditor drafts={drafts} onChange={setDrafts} allowNoEnd={kind === "edition"} tokenSymbol={token?.symbol ?? "token"} />
      ) : (
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">
            Mint price per NFT{token ? ` (in ${token.symbol})` : ""}
          </span>
          <input className={inputClass} inputMode="decimal" value={mintPrice} onChange={(e) => setMintPrice(e.target.value.trim())} placeholder="0.05" />
        </label>
      )}

      {kind === "drop" && (
        <div className="flex flex-col gap-4 rounded-lg border border-zinc-400 bg-white/40 p-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">IPFS folder address</span>
            <input
              className={`${inputClass} font-mono`}
              value={baseUri}
              maxLength={300}
              spellCheck={false}
              onChange={(e) => setBaseUri(e.target.value.trim())}
              placeholder="ipfs://bafy.../"
            />
            <span className="text-xs text-zinc-600">
              The folder must contain one metadata file per NFT, named <code>1.json</code>,{" "}
              <code>2.json</code> ... up to the supply. Each file has a name and an <code>image</code>{" "}
              (ipfs:// or https://). The address must end with a slash. It cannot be changed after approval.
            </span>
          </label>

          {phased ? (
            <p className="text-xs text-zinc-600">
              The mint ends when the last phase ends. Images are revealed after the collection sells out or the last
              phase ends, whichever comes first. You reveal them yourself from the collection page.
            </p>
          ) : (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">
              Mint duration in days ({MIN_MINT_DAYS} to {MAX_MINT_DAYS})
            </span>
            <input
              className={`${inputClass} max-w-[10rem]`}
              inputMode="numeric"
              value={mintDays}
              onChange={(e) => setMintDays(e.target.value.replace(/[^0-9]/g, ""))}
            />
            <span className="text-xs text-zinc-600">
              Starts when your collection is approved. Images are revealed after the collection sells out or the
              mint ends, whichever comes first. You reveal them yourself from the collection page.
            </span>
          </label>
          )}

          <label className="flex items-start gap-2 text-xs text-zinc-700">
            <input type="checkbox" className="mt-0.5" checked={acceptedHosting} onChange={(e) => setAcceptedHosting(e.target.checked)} />
            <span>
              I will keep this folder pinned on IPFS permanently. If it is removed, the NFTs lose their images.
            </span>
          </label>
        </div>
      )}

      <div className="flex flex-col gap-2 text-sm">
        <span className="font-medium">{kind === "drop" ? "Hidden image (shown until reveal)" : "Collection image"}</span>
        <div className="flex flex-wrap items-center gap-3">
          {/* Tarayicinin kendi "Dosya Sec" dugmesi tarayici diliyle gelir; bu yuzden kendi dugmemizi kullaniyoruz. */}
          <label className="cursor-pointer rounded-lg border-2 border-zinc-900 bg-white px-4 py-2 text-sm font-semibold shadow-[2px_2px_0_#18181b] hover:bg-zinc-100 focus-within:ring-2 focus-within:ring-blue-600 focus-within:ring-offset-2">
            {imageUrl || uploading ? "Change image" : "Choose image"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/gif"
              aria-label="Collection image"
              className="sr-only"
              onChange={(e) => {
                const input = e.target;
                const file = input.files?.[0];
                setFileName(file ? file.name : null);
                void handleFile(file);
                input.value = ""; // ayni dosya tekrar secilebilsin
              }}
            />
          </label>
          <span className="min-w-0 truncate text-xs text-zinc-700">{fileName ?? "No file chosen"}</span>
        </div>
        <p className="text-xs text-zinc-600">
          PNG, JPG or GIF, up to 2 MB.{" "}
          {kind === "drop"
            ? "Every NFT shows this image until the reveal. It is also the collection's cover image."
            : "Every NFT in the collection uses this image."}
        </p>
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Preview" className="h-32 w-32 border border-zinc-400 object-cover" />
        )}
        {uploading && <p className="text-xs text-zinc-700">Uploading...</p>}
        {imageUrl && !uploading && <p className="text-xs text-emerald-700">Image uploaded.</p>}
        {imageError && <p role="alert" className="text-xs text-red-700">{imageError}</p>}
      </div>

      <label className="flex items-start gap-2 text-xs text-zinc-700">
        <input type="checkbox" className="mt-0.5" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
        <span>
          I confirm that I have the rights to the content of this collection and that it does not
          contain anything illegal or infringing.{" "}
          {phased
            ? "I understand that supply and payment token cannot be changed after approval, and a mint phase can only be changed before it starts."
            : "I understand that supply, price and payment token cannot be changed after approval."}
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

      <button
        className={`${primaryButton} self-start`}
        disabled={busy || !accepted || uploading || !imageUrl || (kind === "drop" && (!acceptedHosting || baseUri === ""))}
      >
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
                {ipfsToHttp(a.imageUrl) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={ipfsToHttp(a.imageUrl) ?? ""}
                    alt=""
                    className="h-10 w-10 shrink-0 border border-zinc-400 object-cover"
                    crossOrigin={gatewayImgCrossOrigin(ipfsToHttp(a.imageUrl))}
                  />
                )}
                <p className="min-w-0 flex-1 truncate font-medium">
                  {a.name} <span className="font-mono text-xs text-zinc-600">{a.symbol}</span>
                </p>
                <StatusChip status={a.status} />
              </div>
              <p className="text-xs text-zinc-600">
                {a.kind === "drop" ? "Unique NFTs" : "Single image"} · {a.supply.toLocaleString("en-US")} items
                {a.phases ? "" : `, ${a.mintPrice} ${tokenSymbol(a.paymentToken)} each`}
                {a.kind === "drop" && a.mintDays ? ` · ${a.mintDays}-day mint` : ""}
              </p>
              {a.phases && a.status === "pending" && <PhaseSummary phases={a.phases} tokenSymbol={tokenSymbol(a.paymentToken)} />}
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
  const { connection, session, wallet, signedIn, signingIn, signInError, signIn, signOut } =
    useStudioAuth();

  const [items, setItems] = useState<Application[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);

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

  async function handleSignOut() {
    await signOut();
    setItems([]);
  }

  if (!mounted) return null;

  return (
    <div className="relative mx-auto grid w-full max-w-5xl gap-8 pt-2 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <StudioMargins long={signedIn} />
      <div className="flex flex-col gap-8">
        <Paper pin="red" tape className="-rotate-1">
          <h1 className="font-mono text-2xl font-bold tracking-tight sm:text-3xl">Studio</h1>
          <p className="mt-2 text-sm text-zinc-700 sm:text-base">
            Launch your own collection. Every application is reviewed by hand. Once approved, your
            collection goes on sale right away and anyone can mint it, paid in stock tokens.
          </p>
          <ul className="mt-3 list-disc pl-5 text-xs text-zinc-700 sm:text-sm">
            <li>Between {MIN_SUPPLY} and {MAX_SUPPLY.toLocaleString("en-US")} items per collection.</li>
            <li>
              {networkConfig.dropFactory
                ? "Single image (every item shares one image) or unique NFTs (each item has its own image, revealed after the mint)."
                : "One image for every item (edition). More formats come later."}
            </li>
            {phasesEnabled() ? (
              <li>Mint in phases (for example OG → WL → Public), each with its own price, wallet limit and optional allowlist.</li>
            ) : null}
            <li>
              {phasesEnabled()
                ? "Supply and payment token are fixed after approval. A phase can be edited until it starts."
                : "Supply, price and payment token are fixed after approval."}
            </li>
          </ul>
          {signedIn && session?.isAdmin && (
            <p className="mt-3 text-sm">
              <Link href="/studio/admin" className="font-medium underline">
                Open the admin screen
              </Link>
            </p>
          )}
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
            <button className={`${primaryButton} mt-3`} disabled={signingIn} onClick={signIn}>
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
              {networkConfig.studioFactory ? (
                <ApplicationForm onSubmitted={loadItems} />
              ) : (
                <p className="text-sm text-zinc-700">
                  The Studio is not open on this network yet. Applications open when the collection factory is live.
                </p>
              )}
            </div>
          </Paper>
        )}
      </div>

      <div className="flex flex-col gap-8">
        {signedIn && <MyApplications items={items} loading={loadingItems} />}
        <StudioIdeaDoodle />
      </div>
    </div>
  );
}
