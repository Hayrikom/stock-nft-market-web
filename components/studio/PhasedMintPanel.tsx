"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BaseError, ContractFunctionRevertedError, erc20Abi, formatUnits, parseUnits, zeroAddress, zeroHash } from "viem";
import type { Address, Hex } from "viem";
import { useChains, useConfig, useConnection, useReadContract } from "wagmi";
import { simulateContract } from "wagmi/actions";
import { EXPECTED_CHAIN, findStockToken, isExpectedChain } from "../../config/chains";
import type { StockTokenConfig } from "../../config/chains";
import { phasedCollectionAbi } from "../../config/studioAbis";
import { formatAmount, shortenAddress } from "../../lib/format";
import { apiPost } from "../../lib/studio/client";
import { useCollectionInfo } from "../../lib/studio/useCollectionInfo";
import { formatPhaseTime, isValidPrice, phaseState, type ChainPhase } from "../../lib/studio/phases";
import { useAllowlistProof, usePhasedCollection } from "../../lib/studio/usePhasedCollection";
import { useTxFlow } from "../../lib/useTxFlow";
import { FiatHint } from "../FiatHint";
import { StatusLine, isBusy } from "../ListNftForm";
import { GetTokenLink } from "../GetTokenLink";
import { Paper } from "../shell/Paper";
import { CollectionImage } from "./CollectionImage";
import { PhaseFields, fromLocalInput, newDraft, toLocalInput, type PhaseDraft } from "./PhaseEditor";
import { useStudioAuth } from "./useStudioAuth";

const buttonClass =
  "rounded-lg bg-zinc-900 px-5 py-3 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-40";
const smallButton =
  "rounded-lg border border-zinc-400 px-3 py-1.5 text-xs font-medium hover:bg-black/5 disabled:opacity-40";
const stepperClass =
  "h-10 w-10 rounded-lg border border-zinc-400 text-lg leading-none hover:bg-black/5 disabled:opacity-40";

// Kontrat hatalarini sade metne cevirir.
function revertText(error: unknown, fallback: string): string {
  if (error instanceof BaseError) {
    const reverted = error.walk((e) => e instanceof ContractFunctionRevertedError);
    if (reverted instanceof ContractFunctionRevertedError) {
      switch (reverted.data?.errorName) {
        case "SoldOut":
          return "Not enough items left for this amount.";
        case "MintIsPaused":
          return "Minting is paused for this collection.";
        case "TooManyPerTransaction":
          return "Too many items in one transaction.";
        case "ZeroQuantity":
          return "Choose at least 1 item.";
        case "PhaseNotActive":
          return "This phase is not open right now.";
        case "NotOnAllowlist":
          return "This wallet is not on the allowlist for this phase.";
        case "WalletLimitReached":
          return "This wallet has reached its limit for this phase.";
        case "PhaseAlreadyStarted":
          return "This phase has already started and can no longer be changed.";
        case "InvalidPhaseTimes":
          return "These times are not valid: phases cannot overlap, the end must be after the start, the start must be in the future and at most one year ahead.";
        case "NotPhaseEditor":
          return "Only the collection creator can change phases.";
      }
    }
  }
  return fallback;
}

function useNowSeconds(): number {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 15_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function relative(seconds: number): string {
  if (seconds <= 0) return "now";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${Math.max(m, 1)}m`;
}

function priceText(price: bigint, token: StockTokenConfig | undefined): string {
  if (price === BigInt(0)) return "Free";
  return token ? `${formatAmount(price, token.decimals)} ${token.symbol}` : "?";
}

// ---------- Faz satiri ----------

function PhaseRow({
  index,
  phase,
  name,
  now,
  token,
  wallet,
  isCreator,
  onEdit,
}: {
  index: number;
  phase: ChainPhase;
  name: string;
  now: number;
  token: StockTokenConfig | undefined;
  wallet: Address | undefined;
  isCreator: boolean;
  onEdit: (index: number) => void;
}) {
  const state = phaseState(phase, now);
  const hasList = phase.merkleRoot !== zeroHash;
  const proof = useAllowlistProof(hasList && state !== "ended" ? phase.merkleRoot : null, wallet);

  const chip =
    state === "live"
      ? "bg-emerald-200 text-emerald-900"
      : state === "upcoming"
        ? "bg-amber-200 text-amber-900"
        : "bg-zinc-300 text-zinc-700";
  const when =
    state === "upcoming"
      ? `Starts ${formatPhaseTime(phase.start)} (in ${relative(Number(phase.start) - now)})`
      : state === "live"
        ? phase.end === BigInt(0)
          ? "Open until sold out"
          : `Ends ${formatPhaseTime(phase.end)} (in ${relative(Number(phase.end) - now)})`
        : `Ended ${formatPhaseTime(phase.end)}`;

  return (
    <li className="flex flex-col gap-0.5 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-bold">{name}</span>
        <span className={`rounded px-1.5 py-0.5 font-medium ${chip}`}>
          {state === "live" ? "Live" : state === "upcoming" ? "Upcoming" : "Ended"}
        </span>
        <span className="font-mono font-bold">{priceText(phase.price, token)}</span>
        {isCreator && state === "upcoming" && (
          <button className="ml-auto underline" onClick={() => onEdit(index)}>
            Edit
          </button>
        )}
      </div>
      <p className="text-zinc-700">{when}</p>
      <p className="text-zinc-600">
        {hasList ? "Allowlist only" : "Public"}
        {phase.maxPerWallet > 0 ? ` · ${phase.maxPerWallet} per wallet` : " · no wallet limit"}
        {hasList && wallet && state !== "ended" && (
          <>
            {" · "}
            {proof.isLoading ? (
              "checking your wallet..."
            ) : proof.data?.eligible ? (
              <span className="font-medium text-emerald-800">you are on this list</span>
            ) : proof.data === null ? (
              <span className="text-amber-800">list not found on this site</span>
            ) : proof.isError ? (
              <span className="text-amber-800">could not check the list</span>
            ) : (
              <span className="text-zinc-700">your wallet is not on this list</span>
            )}
          </>
        )}
      </p>
    </li>
  );
}

// ---------- Acik fazda mint ----------

function MintBox({
  contract,
  phaseIndex,
  phase,
  token,
  remaining,
  maxPerTx,
  onMinted,
}: {
  contract: Address;
  phaseIndex: number;
  phase: ChainPhase;
  token: StockTokenConfig | undefined;
  remaining: bigint;
  maxPerTx: bigint;
  onMinted: () => void;
}) {
  const config = useConfig();
  const connection = useConnection();
  const [targetChain] = useChains();
  const buyer = connection.address;
  const hasList = phase.merkleRoot !== zeroHash;
  const proof = useAllowlistProof(hasList ? phase.merkleRoot : null, buyer);
  const free = phase.price === BigInt(0);

  const mintedHere = useReadContract({
    address: contract,
    abi: phasedCollectionAbi,
    functionName: "mintedInPhase",
    args: [BigInt(phaseIndex), buyer ?? zeroAddress],
    query: { enabled: buyer !== undefined },
  });
  const allowance = useReadContract({
    address: token?.address,
    abi: erc20Abi,
    functionName: "allowance",
    args: [buyer ?? zeroAddress, contract],
    query: { enabled: !free && token !== undefined && buyer !== undefined },
  });
  const balance = useReadContract({
    address: token?.address,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [buyer ?? zeroAddress],
    query: { enabled: !free && token !== undefined && buyer !== undefined },
  });

  const approveTx = useTxFlow();
  const mintTx = useTxFlow();
  const [quantityText, setQuantityText] = useState("1");
  const [simulating, setSimulating] = useState(false);
  const [preflightError, setPreflightError] = useState<string | null>(null);

  const { refetch: refetchAllowance } = allowance;
  const { refetch: refetchBalance } = balance;
  const { refetch: refetchMinted } = mintedHere;
  useEffect(() => {
    if (approveTx.status === "confirmed") void refetchAllowance();
  }, [approveTx.status, refetchAllowance]);
  useEffect(() => {
    if (mintTx.status === "confirmed") {
      void refetchMinted();
      void refetchBalance();
      void refetchAllowance();
      onMinted();
    }
  }, [mintTx.status, refetchMinted, refetchBalance, refetchAllowance, onMinted]);

  // Bu fazda cuzdanin kalan hakki
  const walletLeft =
    phase.maxPerWallet > 0 && mintedHere.data !== undefined
      ? BigInt(phase.maxPerWallet) > mintedHere.data
        ? BigInt(phase.maxPerWallet) - mintedHere.data
        : BigInt(0)
      : null;
  let limitBig = remaining < maxPerTx ? remaining : maxPerTx;
  if (walletLeft !== null && walletLeft < limitBig) limitBig = walletLeft;
  const limit = Number(limitBig);

  const parsed = /^\d+$/.test(quantityText) ? Number(quantityText) : 0;
  const quantity = Math.min(Math.max(parsed, 1), Math.max(limit, 1));
  const cost = phase.price * BigInt(quantity);
  const hasAllowance = free || (allowance.data !== undefined && allowance.data >= cost);
  const balanceKnown = free || balance.data !== undefined;
  const enoughBalance = free || (balance.data !== undefined && balance.data >= cost);
  const proofList: Hex[] = proof.data?.proof ?? [];

  const blocker =
    !connection.isConnected || !buyer
      ? "Connect your wallet to mint."
      : !isExpectedChain(connection.chainId)
        ? `Wrong network. Switch to ${EXPECTED_CHAIN.name} first.`
        : !token
          ? "This payment token is not supported."
          : hasList && proof.isLoading
            ? "Checking the allowlist..."
            : hasList && proof.data === null
              ? "This phase's allowlist is not available on this site."
              : hasList && !proof.data?.eligible
                ? "Your wallet is not on the allowlist for this phase."
                : walletLeft !== null && walletLeft === BigInt(0)
                  ? "You have minted the maximum for this phase."
                  : balanceKnown && !enoughBalance
                    ? `Insufficient ${token.symbol} balance.`
                    : null;

  function handleApprove() {
    if (blocker || !token) return;
    approveTx.write.mutate({
      address: token.address,
      abi: erc20Abi,
      functionName: "approve",
      args: [contract, cost], // sadece bu mint'in tutari kadar izin
      chainId: targetChain.id,
    });
  }

  async function handleMint() {
    if (blocker || !hasAllowance || !buyer) return;
    setPreflightError(null);
    setSimulating(true);
    const args = [BigInt(phaseIndex), BigInt(quantity), proofList] as const;
    try {
      await simulateContract(config, {
        address: contract,
        abi: phasedCollectionAbi,
        functionName: "mint",
        args,
        account: buyer,
        chainId: targetChain.id,
      });
    } catch (error) {
      setPreflightError(
        revertText(error, "This mint would fail right now. Check your balance and token allowance, then try again.")
      );
      return;
    } finally {
      setSimulating(false);
    }
    mintTx.write.mutate({
      address: contract,
      abi: phasedCollectionAbi,
      functionName: "mint",
      args,
      chainId: targetChain.id,
    });
  }

  return (
    <div className="mt-4 flex flex-col gap-4 text-sm">
      <div>
        <p className="text-xs font-medium">Quantity (up to {Math.max(limit, 0)})</p>
        <div className="mt-1 flex items-center gap-2">
          <button className={stepperClass} aria-label="Less" disabled={quantity <= 1} onClick={() => setQuantityText(String(quantity - 1))}>
            -
          </button>
          <input
            aria-label="Quantity"
            className="h-10 w-16 rounded-lg border border-zinc-400 bg-white/60 text-center"
            inputMode="numeric"
            value={quantityText}
            onChange={(e) => setQuantityText(e.target.value.replace(/[^0-9]/g, ""))}
            onBlur={() => setQuantityText(String(quantity))}
          />
          <button className={stepperClass} aria-label="More" disabled={quantity >= limit} onClick={() => setQuantityText(String(quantity + 1))}>
            +
          </button>
          <p className="ml-2 font-mono text-sm font-bold" data-testid="total-cost">
            {priceText(cost, token)}
          </p>
        </div>
        {walletLeft !== null && buyer && (
          <p className="mt-1 text-xs text-zinc-600">
            You can mint {walletLeft.toString()} more in this phase.
          </p>
        )}
      </div>

      {blocker && (
        <p className="text-xs text-amber-800">
          {blocker} {token && balanceKnown && !enoughBalance && <GetTokenLink symbol={token.symbol} />}
        </p>
      )}

      {!free && (
        <div>
          <p className="text-xs font-medium">Step 1: Allow {token?.symbol ?? "token"} spending</p>
          {hasAllowance ? (
            <p className="mt-1 text-xs text-emerald-700">Allowed.</p>
          ) : (
            <button className={`${buttonClass} mt-1`} disabled={blocker !== null || isBusy(approveTx.status)} onClick={handleApprove}>
              Approve {token?.symbol ?? "token"}
            </button>
          )}
          <StatusLine status={approveTx.status} message={approveTx.message} explorerUrl={approveTx.explorerUrl} />
        </div>
      )}

      <div>
        <p className="text-xs font-medium">{free ? "Free mint" : "Step 2: Mint"}</p>
        <button
          className={`${buttonClass} mt-1`}
          disabled={blocker !== null || !hasAllowance || simulating || isBusy(mintTx.status) || limit < 1}
          onClick={handleMint}
        >
          {simulating ? "Checking..." : `Mint ${quantity}`}
        </button>
        {preflightError && (
          <p role="alert" className="mt-1 text-xs text-red-700">
            {preflightError}
          </p>
        )}
        <StatusLine status={mintTx.status} message={mintTx.message} explorerUrl={mintTx.explorerUrl} />
      </div>

      {mintTx.status === "confirmed" && (
        <p className="text-sm text-emerald-800">
          Minted! Your NFTs are in your{" "}
          <Link href="/profile" className="font-medium underline">
            profile
          </Link>
          , where you can list them for sale.
        </p>
      )}
    </div>
  );
}

// ---------- Yaratici: baslamamis fazi duzenle ----------

function draftFromChain(phase: ChainPhase, name: string, token: StockTokenConfig | undefined): PhaseDraft {
  return newDraft({
    name,
    start: toLocalInput(Number(phase.start)),
    end: phase.end === BigInt(0) ? toLocalInput(Number(phase.start) + 7 * 24 * 3600) : toLocalInput(Number(phase.end)),
    noEnd: phase.end === BigInt(0),
    price: token ? formatUnits(phase.price, token.decimals) : "",
    maxPerWallet: phase.maxPerWallet > 0 ? String(phase.maxPerWallet) : "",
    useAllowlist: phase.merkleRoot !== zeroHash,
    allowlist: "",
  });
}

function PhaseEditForm({
  contract,
  index,
  phase,
  name,
  isLast,
  allowNoEnd,
  token,
  onDone,
}: {
  contract: Address;
  index: number;
  phase: ChainPhase;
  name: string;
  isLast: boolean;
  allowNoEnd: boolean;
  token: StockTokenConfig | undefined;
  onDone: () => void;
}) {
  const config = useConfig();
  const connection = useConnection();
  const [targetChain] = useChains();
  const auth = useStudioAuth();
  const [draft, setDraft] = useState<PhaseDraft>(() => draftFromChain(phase, name, token));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const tx = useTxFlow();
  const hadList = phase.merkleRoot !== zeroHash;
  const newList = draft.useAllowlist && draft.allowlist.trim() !== "";

  useEffect(() => {
    if (tx.status === "confirmed") onDone();
  }, [tx.status, onDone]);

  async function save() {
    if (!token || !connection.address) return;
    setError(null);
    const start = fromLocalInput(draft.start);
    const end = isLast && allowNoEnd && draft.noEnd ? 0 : fromLocalInput(draft.end);
    if (start === null || end === null) return setError("Choose a start and end time.");
    if (!isValidPrice(draft.price, token.decimals)) {
      return setError(`Price must be a number (0 for a free mint) with at most ${token.decimals} decimals.`);
    }
    if (draft.useAllowlist && !newList && !hadList) return setError("Paste the allowlist wallets, or choose Public.");

    setBusy(true);
    let root: Hex = zeroHash;
    if (draft.useAllowlist) {
      root = phase.merkleRoot; // liste bos birakildiysa mevcut liste korunur
      if (newList) {
        const saved = await apiPost<{ root: Hex; size: number }>("/api/studio/allowlists", { allowlist: draft.allowlist });
        if (!saved.ok) {
          setBusy(false);
          return setError(
            /sign in/i.test(saved.error) ? "Sign in to the Studio first (button below), then save again." : saved.details?.[0] ?? saved.error
          );
        }
        root = saved.data.root;
      }
    }

    const next = {
      start: BigInt(start),
      end: BigInt(end),
      price: parseUnits(draft.price, token.decimals),
      maxPerWallet: draft.maxPerWallet.trim() === "" ? 0 : Number(draft.maxPerWallet),
      merkleRoot: root,
    };
    try {
      await simulateContract(config, {
        address: contract,
        abi: phasedCollectionAbi,
        functionName: "updatePhase",
        args: [BigInt(index), next],
        account: connection.address,
        chainId: targetChain.id,
      });
    } catch (e) {
      setBusy(false);
      return setError(revertText(e, "This change would fail. Check the times and try again."));
    }
    setBusy(false);
    tx.write.mutate({
      address: contract,
      abi: phasedCollectionAbi,
      functionName: "updatePhase",
      args: [BigInt(index), next],
      chainId: targetChain.id,
    });
  }

  return (
    <div className="mt-3 flex flex-col gap-3 rounded-lg border border-zinc-400 bg-white/50 p-3">
      <p className="font-mono text-sm font-bold">Edit phase: {name}</p>
      <PhaseFields
        draft={draft}
        onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
        isLast={isLast}
        allowNoEnd={allowNoEnd}
        tokenSymbol={token?.symbol ?? "token"}
        hideName
      />
      {draft.useAllowlist && hadList && (
        <p className="text-xs text-zinc-600">Leave the list empty to keep the current allowlist.</p>
      )}
      {newList && !auth.signedIn && (
        <div className="text-xs text-zinc-700">
          Saving a new list needs a Studio sign-in (a signature, no transaction).{" "}
          <button className="underline" disabled={auth.signingIn} onClick={() => void auth.signIn()}>
            {auth.signingIn ? "Waiting for wallet..." : "Sign in"}
          </button>
          {auth.signInError && <span className="text-red-700"> {auth.signInError}</span>}
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button className={buttonClass} disabled={busy || isBusy(tx.status) || !isExpectedChain(connection.chainId)} onClick={() => void save()}>
          {busy ? "Checking..." : "Save phase"}
        </button>
        <button className={smallButton} onClick={onDone}>
          Cancel
        </button>
      </div>
      <StatusLine status={tx.status} message={tx.message} explorerUrl={tx.explorerUrl} />
    </div>
  );
}

// ---------- Ana panel ----------

// Fazli Studio koleksiyonlarinin mint paneli (OG / WL / Public ...). Fazli fabrikalardan acilmamis
// koleksiyonlarda hicbir sey gostermez (onlar icin MintPanel var).
export function PhasedMintPanel({ contract }: { contract: Address }) {
  const connection = useConnection();
  const { phased, kind } = usePhasedCollection(contract);
  const info = useCollectionInfo(phased ? contract : undefined);
  const now = useNowSeconds();
  const [editing, setEditing] = useState<number | null>(null);

  const read = { address: contract, abi: phasedCollectionAbi, query: { enabled: phased, refetchInterval: 15_000 } } as const;
  const name = useReadContract({ ...read, functionName: "name" });
  const creator = useReadContract({ ...read, functionName: "creator" });
  const paymentToken = useReadContract({ ...read, functionName: "paymentToken" });
  const maxSupply = useReadContract({ ...read, functionName: "maxSupply" });
  const totalSupply = useReadContract({ ...read, functionName: "totalSupply" });
  const mintPaused = useReadContract({ ...read, functionName: "mintPaused" });
  const maxPerTx = useReadContract({ ...read, functionName: "MAX_MINT_PER_TX" });
  const feeBps = useReadContract({ ...read, functionName: "feeBps" });
  const phases = useReadContract({ ...read, functionName: "allPhases" });

  const { refetch: refetchSupply } = totalSupply;
  const { refetch: refetchPhases } = phases;
  const onMinted = useCallback(() => void refetchSupply(), [refetchSupply]);
  const closeEditor = useCallback(() => {
    setEditing(null);
    void refetchPhases();
  }, [refetchPhases]);

  if (!phased) return null;
  if (
    phases.data === undefined ||
    maxSupply.data === undefined ||
    totalSupply.data === undefined ||
    maxPerTx.data === undefined
  ) {
    return (
      <Paper pin="yellow" className="rotate-1">
        <p className="text-sm text-zinc-700">Loading mint details...</p>
      </Paper>
    );
  }

  const list = phases.data as readonly ChainPhase[];
  const token = paymentToken.data ? findStockToken(paymentToken.data) : undefined;
  const supply = maxSupply.data;
  const minted = totalSupply.data;
  const remaining = supply > minted ? supply - minted : BigInt(0);
  const soldOut = remaining === BigInt(0);
  const paused = mintPaused.data === true;
  const percent = supply > BigInt(0) ? Number((minted * BigInt(1000)) / supply) / 10 : 0;
  const liveIndex = list.findIndex((p) => phaseState(p, now) === "live");
  const live = liveIndex >= 0 ? list[liveIndex] : null;
  const upcoming = list.find((p) => phaseState(p, now) === "upcoming") ?? null;
  const allEnded = list.every((p) => phaseState(p, now) === "ended");
  const names = info.data?.phaseNames ?? [];
  const phaseName = (i: number) => names[i] || `Phase ${i + 1}`;
  const wallet = connection.address;
  const isCreator = wallet !== undefined && creator.data !== undefined && wallet.toLowerCase() === creator.data.toLowerCase();
  const fee = feeBps.data ?? BigInt(0);

  return (
    <Paper pin="yellow" className="rotate-1">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-mono text-lg font-bold">Mint {name.data ?? "this collection"}</h2>
        <p className="text-xs text-zinc-600">Creator {creator.data ? shortenAddress(creator.data) : "..."}</p>
      </div>

      <CollectionImage
        address={contract}
        alt={String(name.data ?? "Collection")}
        className="mt-3 aspect-square w-full max-w-[16rem] border border-zinc-400 object-cover"
        fallback={null}
      />

      <div className="mt-3">
        <div className="flex justify-between text-xs text-zinc-700">
          <span>
            {minted.toString()} / {supply.toString()} minted
          </span>
          <span>{percent}%</span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded bg-black/10">
          <div className="h-full bg-zinc-900" style={{ width: `${Math.min(percent, 100)}%` }} />
        </div>
      </div>

      <div className="mt-3">
        <p className="text-xs font-medium">Mint phases</p>
        <ol className="divide-y divide-zinc-500/30">
          {list.map((p, i) => (
            <PhaseRow
              key={i}
              index={i}
              phase={p}
              name={phaseName(i)}
              now={now}
              token={token}
              wallet={wallet}
              isCreator={isCreator}
              onEdit={setEditing}
            />
          ))}
        </ol>
        {isCreator && editing !== null && list[editing] && (
          <PhaseEditForm
            key={editing}
            contract={contract}
            index={editing}
            phase={list[editing]}
            name={phaseName(editing)}
            isLast={editing === list.length - 1}
            allowNoEnd={kind === "edition"}
            token={token}
            onDone={closeEditor}
          />
        )}
      </div>

      {live && (
        <div className="mt-3">
          <p className="text-xs text-zinc-600">Price per item ({phaseName(liveIndex)})</p>
          <p className="font-mono text-xl font-bold">{priceText(live.price, token)}</p>
          {token && live.price > BigInt(0) && <FiatHint token={token} amount={live.price} />}
          {fee > BigInt(0) && live.price > BigInt(0) && (
            <p className="text-xs text-zinc-600">The price includes a platform fee of {Number(fee) / 100}%.</p>
          )}
        </div>
      )}
      {kind === "drop" && !soldOut && !allEnded && (
        <p className="mt-2 text-xs text-zinc-600">Each NFT gets its own image at the reveal, after the last phase.</p>
      )}

      {paused ? (
        <p className="mt-3 text-sm font-medium text-amber-800">Minting is paused for this collection.</p>
      ) : soldOut ? (
        <p className="mt-3 text-sm font-medium">Sold out.</p>
      ) : allEnded ? (
        <p className="mt-3 text-sm font-medium">Minting has ended.</p>
      ) : !live ? (
        <p className="mt-3 text-sm font-medium">
          {upcoming
            ? `Next phase starts ${formatPhaseTime(upcoming.start)} (in ${relative(Number(upcoming.start) - now)}).`
            : "No phase is open right now."}
        </p>
      ) : (
        <MintBox
          key={liveIndex}
          contract={contract}
          phaseIndex={liveIndex}
          phase={live}
          token={token}
          remaining={remaining}
          maxPerTx={maxPerTx.data}
          onMinted={onMinted}
        />
      )}
    </Paper>
  );
}
