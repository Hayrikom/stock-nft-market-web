"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { parseUnits } from "viem";
import type { Address } from "viem";
import { useChains, useReadContract } from "wagmi";
import { EXPECTED_CHAIN, isExpectedChain, networkConfig } from "../../config/chains";
import {
  dropFactoryAbi,
  marketplaceAdminAbi,
  phasedDropFactoryAbi,
  phasedEditionFactoryAbi,
  studioFactoryAbi,
} from "../../config/studioAbis";
import { toChainPhase } from "../../lib/studio/phases";
import { anyUriToHttp, gatewayImgCrossOrigin, ipfsToHttp } from "../../lib/studio/ipfs";
import { useTokenMetadata } from "../../lib/studio/tokenMetadata";
import { apiGet, apiPost } from "../../lib/studio/client";
import type { Application } from "../../lib/studio/repo";
import { useTxFlow } from "../../lib/useTxFlow";
import { StatusLine, isBusy } from "../ListNftForm";
import { Paper } from "../shell/Paper";
import { PhaseSummary } from "./PhaseSummary";
import { useStudioAuth } from "./useStudioAuth";

const primaryButton =
  "rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-40";
const outlineButton =
  "rounded-lg border border-zinc-400 px-4 py-2 text-xs font-medium hover:bg-black/5 disabled:opacity-40";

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

function tokenOf(address: string) {
  return networkConfig.stockTokens.find((t) => t.address.toLowerCase() === address);
}

function AddressLink({ address }: { address: string }) {
  const explorer = networkConfig.chain.blockExplorers?.default.url;
  return explorer ? (
    <a href={`${explorer}/address/${address}`} target="_blank" rel="noopener noreferrer" className="font-mono underline">
      {shorten(address)}
    </a>
  ) : (
    <span className="font-mono">{shorten(address)}</span>
  );
}

// ---------- Drop basvurusu: klasorden ornek NFT'ler ----------

function SampleItem({ baseUri, id, onResult }: { baseUri: string; id: number; onResult: (id: number, ok: boolean) => void }) {
  const meta = useTokenMetadata(`${baseUri}${id}.json`);
  const ok = meta.isSuccess && meta.data.image !== null;
  const failed = meta.isError || (meta.isSuccess && meta.data.image === null);
  useEffect(() => {
    if (ok) onResult(id, true);
    else if (failed) onResult(id, false);
  }, [ok, failed, id, onResult]);

  return (
    <li className="flex w-28 flex-col gap-1 text-[11px]">
      {meta.isLoading ? (
        <div className="flex h-28 w-28 items-center justify-center border border-zinc-400 bg-black/5 text-zinc-600">Loading...</div>
      ) : ok ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={meta.data.image ?? ""}
          alt={`#${id}`}
          className="h-28 w-28 border border-zinc-400 object-cover"
          crossOrigin={gatewayImgCrossOrigin(meta.data.image)}
        />
      ) : (
        <div className="flex h-28 w-28 items-center justify-center border border-red-400 bg-red-50 p-1 text-center text-red-800">
          {meta.isError ? (meta.error as Error).message : "No image in file"}
        </div>
      )}
      <span className="truncate font-mono">
        {id}.json{meta.data?.name ? ` · ${meta.data.name}` : ""}
      </span>
    </li>
  );
}

// Klasorden ilk, ortadaki ve son NFT'nin metadata'si okunur. Hepsi gorsel icermeden onay verilemez.
function DropSamples({ baseUri, supply, onReady }: { baseUri: string; supply: number; onReady: (ok: boolean) => void }) {
  const ids = Array.from(new Set([1, Math.ceil(supply / 2), supply]));
  const [results, setResults] = useState<Record<number, boolean>>({});
  const onResult = useCallback((id: number, ok: boolean) => {
    setResults((prev) => (prev[id] === ok ? prev : { ...prev, [id]: ok }));
  }, []);
  const allOk = ids.every((id) => results[id] === true);
  useEffect(() => {
    onReady(allOk);
  }, [allOk, onReady]);

  const folderHttp = anyUriToHttp(baseUri.replace(/\/$/, ""));
  return (
    <div className="flex flex-col gap-2 rounded bg-black/5 p-2 text-xs">
      <p>
        Folder:{" "}
        {folderHttp ? (
          <a href={folderHttp} target="_blank" rel="noopener noreferrer" className="break-all font-mono underline">
            {baseUri}
          </a>
        ) : (
          <span className="break-all font-mono">{baseUri}</span>
        )}
      </p>
      <ul className="flex flex-wrap gap-3">
        {ids.map((id) => (
          <SampleItem key={id} baseUri={baseUri} id={id} onResult={onResult} />
        ))}
      </ul>
      <p className={allOk ? "text-emerald-700" : "text-amber-800"}>
        {allOk
          ? "Samples loaded. Check that the images look right and belong to this creator."
          : "Approval is enabled once the first, middle and last files load with an image. Public IPFS gateways can be slow; wait or reload."}
      </p>
    </div>
  );
}

// ---------- Bekleyen basvuru karti: incele, reddet ya da onayla ----------

function PendingCard({
  app,
  adminReady,
  onChanged,
}: {
  app: Application;
  adminReady: boolean; // dogru cuzdan bagli ve dogru agda mi?
  onChanged: () => void;
}) {
  const [targetChain] = useChains();
  const isDrop = app.kind === "drop";
  const phases = app.phases;
  const factory = phases
    ? isDrop
      ? networkConfig.phasedDropFactory
      : networkConfig.phasedEditionFactory
    : isDrop
      ? networkConfig.dropFactory
      : networkConfig.studioFactory;
  const token = tokenOf(app.paymentToken);
  // Fazli basvuruda bitmis bir faz varsa kontrat olusturmayi reddeder; yaratici yeni tarihlerle basvurmali.
  const [nowSec] = useState(() => Math.floor(Date.now() / 1000)); // kart acildigi an
  const expiredPhase = phases?.find((p) => p.end !== null && p.end <= nowSec + 5 * 60) ?? null;
  const [samplesOk, setSamplesOk] = useState(false);

  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [rejectBusy, setRejectBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const createTx = useTxFlow();
  const recordedRef = useRef(false);
  const [recording, setRecording] = useState(false);
  const [recordError, setRecordError] = useState<string | null>(null);

  // Islem onaylaninca sunucuya bildirilir; sunucu islemi zincirden dogrular.
  const record = useCallback(
    async (hash: string) => {
      setRecording(true);
      setRecordError(null);
      const result = await apiPost(`/api/studio/admin/applications/${app.id}/approve`, { txHash: hash });
      setRecording(false);
      if (!result.ok) {
        setRecordError(result.error);
        return;
      }
      onChanged();
    },
    [app.id, onChanged]
  );

  const createHash = createTx.write.data;
  useEffect(() => {
    if (createTx.status !== "confirmed" || !createHash || recordedRef.current) return;
    recordedRef.current = true;
    void record(createHash);
  }, [createTx.status, createHash, record]);

  const [pinning, setPinning] = useState(false);

  async function handleCreate() {
    if (!factory || !token || !adminReady || pinning) return;
    setMessage(null);
    recordedRef.current = false;

    // Gorselli basvurularda metadata once IPFS'e sabitlenir; kontrata IPFS adresi yazilir.
    // Gorselsiz (eski) basvurularda eski sunucu adresi kullanilir.
    let metadataURI = `${window.location.origin}/api/studio/metadata/${app.id}`;
    if (app.imageUrl) {
      setPinning(true);
      const pinned = await apiPost<{ metadataUri: string }>(`/api/studio/admin/applications/${app.id}/pin-metadata`, {});
      setPinning(false);
      if (!pinned.ok) {
        setMessage(pinned.error);
        return;
      }
      metadataURI = pinned.data.metadataUri;
    }

    if (phases) {
      if (expiredPhase) {
        setMessage(`Phase "${expiredPhase.name}" has already ended. Reject and ask the creator for new dates.`);
        return;
      }
      const chainPhases = phases.map((p) => toChainPhase(p, token.decimals));
      if (isDrop) {
        if (!app.baseUri || !app.imageUrl) {
          setMessage("This drop application is incomplete.");
          return;
        }
        createTx.write.mutate({
          address: factory,
          abi: phasedDropFactoryAbi,
          functionName: "createDrop",
          args: [
            {
              name: app.name,
              symbol: app.symbol,
              baseURI: app.baseUri,
              hiddenURI: metadataURI,
              creator: app.creator as Address,
              paymentToken: token.address,
              maxSupply: BigInt(app.supply),
              phases: chainPhases,
            },
          ],
          chainId: targetChain.id,
        });
        return;
      }
      createTx.write.mutate({
        address: factory,
        abi: phasedEditionFactoryAbi,
        functionName: "createCollection",
        args: [
          {
            name: app.name,
            symbol: app.symbol,
            metadataURI,
            creator: app.creator as Address,
            paymentToken: token.address,
            maxSupply: BigInt(app.supply),
            phases: chainPhases,
          },
        ],
        chainId: targetChain.id,
      });
      return;
    }

    if (isDrop) {
      if (!app.baseUri || !app.mintDays || !app.imageUrl) {
        setMessage("This drop application is incomplete.");
        return;
      }
      // Mint suresi onay aninda baslar.
      const mintEnd = BigInt(Math.floor(Date.now() / 1000) + app.mintDays * 24 * 60 * 60);
      createTx.write.mutate({
        address: factory,
        abi: dropFactoryAbi,
        functionName: "createDrop",
        args: [
          {
            name: app.name,
            symbol: app.symbol,
            baseURI: app.baseUri,
            hiddenURI: metadataURI,
            creator: app.creator as Address,
            paymentToken: token.address,
            price: parseUnits(app.mintPrice, token.decimals),
            maxSupply: BigInt(app.supply),
            mintEnd,
          },
        ],
        chainId: targetChain.id,
      });
      return;
    }

    createTx.write.mutate({
      address: factory,
      abi: studioFactoryAbi,
      functionName: "createCollection",
      args: [
        {
          name: app.name,
          symbol: app.symbol,
          metadataURI,
          creator: app.creator as Address,
          paymentToken: token.address,
          price: parseUnits(app.mintPrice, token.decimals),
          maxSupply: BigInt(app.supply),
        },
      ],
      chainId: targetChain.id,
    });
  }

  async function handleReject() {
    setRejectBusy(true);
    setMessage(null);
    const result = await apiPost(`/api/studio/admin/applications/${app.id}/reject`, { reason });
    setRejectBusy(false);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    onChanged();
  }

  const busy = isBusy(createTx.status) || recording || pinning;

  return (
    <li className="flex flex-col gap-2 py-4 text-sm">
      <div>
        <p className="font-medium">
          {app.name} <span className="font-mono text-xs text-zinc-600">{app.symbol}</span>
        </p>
        <p className="text-xs text-zinc-600">
          by <AddressLink address={app.creator} /> on{" "}
          {new Date(app.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
        </p>
      </div>
      {ipfsToHttp(app.imageUrl) ? (
        <a href={ipfsToHttp(app.imageUrl) ?? "#"} target="_blank" rel="noopener noreferrer" className="self-start">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ipfsToHttp(app.imageUrl) ?? ""}
            alt="Collection image"
            className="h-40 w-40 border border-zinc-400 object-cover"
            crossOrigin={gatewayImgCrossOrigin(ipfsToHttp(app.imageUrl))}
          />
        </a>
      ) : (
        <p className="text-xs text-amber-800">No image uploaded (older application).</p>
      )}
      <p className="whitespace-pre-wrap break-words rounded bg-black/5 p-2 text-xs">{app.description}</p>
      <p className="text-xs">
        Type: <b>{isDrop ? "Unique NFTs (drop)" : "Single image"}</b>
        {phases ? <> · <b>{phases.length}</b> mint phase{phases.length === 1 ? "" : "s"}</> : null}
        {isDrop ? (
          <>
            {app.mintDays ? <> · <b>{app.mintDays}-day</b> mint, starting at approval.</> : null} Image above is the
            hidden (pre-reveal) image.
            {app.hostingAcceptedAt ? " Folder hosting confirmed." : " No hosting confirmation on record."}
          </>
        ) : null}
      </p>
      {isDrop && app.baseUri && <DropSamples baseUri={app.baseUri} supply={app.supply} onReady={setSamplesOk} />}
      {phases && <PhaseSummary phases={phases} tokenSymbol={token?.symbol ?? "?"} />}
      {expiredPhase && (
        <p className="text-xs text-red-700">
          Phase &quot;{expiredPhase.name}&quot; has already ended (or ends within 5 minutes). The collection cannot be
          created with these dates; reject and ask the creator to apply again.
        </p>
      )}
      <p className="text-xs">
        <b>{app.supply.toLocaleString("en-US")}</b> items
        {phases ? "." : <> at <b>{app.mintPrice} {token?.symbol ?? "?"}</b> each.</>}
        {app.termsAcceptedAt
          ? ` Rights confirmation accepted ${new Date(app.termsAcceptedAt).toLocaleString("en-US")}.`
          : " No rights confirmation on record."}
      </p>

      {!factory && (
        <p className="text-xs text-amber-700">
          {isDrop ? "The drop factory is not configured on this network." : "The Studio factory is not configured on this network."}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          className={primaryButton}
          disabled={
            !adminReady || !factory || !token || busy || createTx.status === "confirmed" || (isDrop && !samplesOk) || expiredPhase !== null
          }
          onClick={handleCreate}
        >
          {isBusy(createTx.status) ? "Waiting..." : isDrop ? "Approve and create drop" : "Approve and create collection"}
        </button>
        <button className={outlineButton} disabled={busy} onClick={() => setRejecting((v) => !v)}>
          Reject
        </button>
      </div>

      <StatusLine status={createTx.status} message={createTx.message} explorerUrl={createTx.explorerUrl} />
      {recording && <p className="text-xs text-zinc-600">Checking the transaction on-chain...</p>}
      {recordError && (
        <div className="text-xs text-red-700">
          <p role="alert">{recordError}</p>
          {createHash && (
            <button className="mt-1 underline" onClick={() => void record(createHash)}>
              Try again
            </button>
          )}
        </div>
      )}

      {rejecting && (
        <div className="flex flex-col gap-2 rounded bg-black/5 p-3">
          <label className="text-xs font-medium" htmlFor={`reason-${app.id}`}>
            Reason (shown to the creator)
          </label>
          <textarea
            id={`reason-${app.id}`}
            className="w-full rounded-lg border border-zinc-400 bg-white/60 px-3 py-2 text-xs"
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <button className={`${primaryButton} self-start`} disabled={rejectBusy || reason.trim().length === 0} onClick={handleReject}>
            {rejectBusy ? "Rejecting..." : "Confirm rejection"}
          </button>
        </div>
      )}
      {message && <p role="alert" className="text-xs text-red-700">{message}</p>}
    </li>
  );
}

// ---------- Olusturulmus koleksiyon: marketplace onayi ----------

function CreatedCard({ app, adminReady }: { app: Application; adminReady: boolean }) {
  const [targetChain] = useChains();
  const marketplace = networkConfig.marketplace;
  const collection = app.collectionAddress as Address;

  const approved = useReadContract({
    address: marketplace ?? undefined,
    abi: marketplaceAdminAbi,
    functionName: "approvedCollection",
    args: [collection],
    query: { enabled: marketplace !== null },
  });
  const approveTx = useTxFlow();

  const { refetch } = approved;
  useEffect(() => {
    if (approveTx.status === "confirmed") void refetch();
  }, [approveTx.status, refetch]);

  function handleApprove() {
    if (!marketplace || !adminReady) return;
    approveTx.write.mutate({
      address: marketplace,
      abi: marketplaceAdminAbi,
      functionName: "setCollectionApproved",
      args: [collection, true],
      chainId: targetChain.id,
    });
  }

  return (
    <li className="flex flex-col gap-1 py-3 text-sm">
      <p className="font-medium">
        {app.name} <span className="font-mono text-xs text-zinc-600">{app.symbol}</span>
      </p>
      <p className="text-xs text-zinc-600">
        Collection <AddressLink address={app.collectionAddress as string} /> · minting is open
      </p>
      {approved.data === true ? (
        <p className="text-xs text-emerald-700">
          Approved on the marketplace.{" "}
          <Link href={`/collection/${app.collectionAddress}`} className="underline">
            Open collection page
          </Link>
        </p>
      ) : approved.data === false ? (
        <div className="flex flex-col gap-1">
          <p className="text-xs text-amber-700">Not yet approved on the marketplace (resale listing is blocked).</p>
          <button className={`${primaryButton} self-start`} disabled={!adminReady || isBusy(approveTx.status)} onClick={handleApprove}>
            Approve on marketplace
          </button>
          <StatusLine status={approveTx.status} message={approveTx.message} explorerUrl={approveTx.explorerUrl} />
        </div>
      ) : (
        <p className="text-xs text-zinc-600">Checking marketplace approval...</p>
      )}
    </li>
  );
}

// ---------- Ana bilesen ----------

export function AdminApp() {
  const mounted = useMounted();
  const { connection, session, wallet, signedIn, signingIn, signInError, signIn, signOut } = useStudioAuth();

  const [pending, setPending] = useState<Application[]>([]);
  const [created, setCreated] = useState<Application[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const isAdmin = signedIn && session?.isAdmin === true;
  const adminReady = isAdmin && isExpectedChain(connection.chainId);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const [p, c] = await Promise.all([
      apiGet<{ applications: Application[] }>("/api/studio/admin/applications?status=pending"),
      apiGet<{ applications: Application[] }>("/api/studio/admin/applications?status=approved"),
    ]);
    if (!p.ok || !c.ok) setLoadError(!p.ok ? p.error : !c.ok ? c.error : "Failed to load.");
    if (p.ok) setPending(p.data.applications);
    if (c.ok) setCreated(c.data.applications.filter((a) => a.collectionAddress !== null));
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
  }, [isAdmin, load]);

  if (!mounted) return null;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 pt-2">
      <Link href="/studio" className="font-hand self-start text-2xl text-white/90 hover:underline">
        Back to Studio
      </Link>

      <Paper pin="red" tape className="-rotate-1">
        <h1 className="font-mono text-2xl font-bold tracking-tight sm:text-3xl">Studio admin</h1>
        <p className="mt-2 text-sm text-zinc-700">
          Review applications. Approving creates the collection on-chain from your wallet, then you approve it on the
          marketplace. Every wallet prompt shows the network and contract, check them before confirming.
        </p>
      </Paper>

      {!connection.isConnected ? (
        <Paper pin="yellow" className="rotate-1">
          <p className="text-sm text-zinc-700">Connect the admin wallet with the button at the top.</p>
        </Paper>
      ) : session === null ? (
        <Paper pin="yellow" className="rotate-1">
          <p className="text-sm text-zinc-700">Loading...</p>
        </Paper>
      ) : !signedIn ? (
        <Paper pin="yellow" className="rotate-1">
          <p className="text-sm text-zinc-700">Sign in with the admin wallet. This sends no transaction.</p>
          {signInError && <p role="alert" className="mt-2 text-xs text-red-700">{signInError}</p>}
          <button className={`${primaryButton} mt-3`} disabled={signingIn} onClick={signIn}>
            {signingIn ? "Waiting for wallet..." : "Sign in with wallet"}
          </button>
        </Paper>
      ) : !session.isAdmin ? (
        <Paper pin="yellow" className="rotate-1">
          <p className="font-mono text-lg font-bold">Admin only</p>
          <p className="mt-2 text-sm text-zinc-700">
            {wallet ? shorten(wallet) : "This wallet"} is not the Studio admin wallet.
          </p>
        </Paper>
      ) : (
        <>
          {!isExpectedChain(connection.chainId) && (
            <p className="rounded border border-amber-500 bg-amber-50 p-3 text-sm text-amber-900">
              Wrong network. Switch your wallet to {EXPECTED_CHAIN.name} to approve collections.
            </p>
          )}

          <Paper pin="blue" className="rotate-1">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-mono text-lg font-bold">Pending applications</h2>
              <div className="flex gap-3 text-xs">
                <button className="underline" onClick={() => void load()}>Refresh</button>
                <button className="underline" onClick={signOut}>Sign out</button>
              </div>
            </div>
            {loadError && <p role="alert" className="mt-2 text-xs text-red-700">{loadError}</p>}
            {loading && pending.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-700">Loading...</p>
            ) : pending.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-700">No pending applications.</p>
            ) : (
              <ul className="mt-2 divide-y divide-zinc-500/30">
                {pending.map((app) => (
                  <PendingCard key={app.id} app={app} adminReady={adminReady} onChanged={() => void load()} />
                ))}
              </ul>
            )}
          </Paper>

          <Paper pin="green" className="-rotate-1">
            <h2 className="font-mono text-lg font-bold">Created collections</h2>
            {created.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-700">None yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-zinc-500/30">
                {created.map((app) => (
                  <CreatedCard key={app.id} app={app} adminReady={adminReady} />
                ))}
              </ul>
            )}
          </Paper>
        </>
      )}
    </div>
  );
}
