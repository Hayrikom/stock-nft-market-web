"use client";

import { useEffect, useRef, useState } from "react";
import { parseUnits, zeroAddress } from "viem";
import type { Address } from "viem";
import { useChains, useConnection, useReadContracts } from "wagmi";
import { marketplaceAbi, nftAbi } from "../config/abis";
import { EXPECTED_CHAIN, isExpectedChain, networkConfig } from "../config/chains";
import { useTxFlow } from "../lib/useTxFlow";
import type { TxStatus } from "../lib/useTxFlow";
import { FiatHint } from "./FiatHint";
type ListNftFormProps = {
  nft: Address;
  tokenId: bigint;
  owner: Address;
  startOpen?: boolean;
  onListed?: () => void;
};

const buttonClass =
  "rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-40 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200";

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700";

export function isBusy(status: TxStatus) {
  return status === "waiting-wallet" || status === "submitted";
}

export function StatusLine({
  status,
  message,
  explorerUrl,
}: {
  status: TxStatus;
  message: string;
  explorerUrl?: string;
}) {
  if (status === "idle") return null;
  const color =
    status === "confirmed"
      ? "text-emerald-600"
      : status === "failed" || status === "rejected"
        ? "text-red-600"
        : "text-zinc-500";
  return (
    <p className={`mt-1 text-xs ${color}`}>
      {message}{" "}
      {explorerUrl && (
        <a
          href={explorerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          View transaction
        </a>
      )}
    </p>
  );
}

export function ListNftForm({ nft, tokenId, owner, startOpen = false, onListed }: ListNftFormProps) {
  const connection = useConnection();
  const [targetChain] = useChains();
  const marketplace = networkConfig.marketplace;
  const tokens = networkConfig.stockTokens;

  const [open, setOpen] = useState(startOpen);
  const [tokenIndex, setTokenIndex] = useState(0);
  const [price, setPrice] = useState("");

  const approveTx = useTxFlow();
  const listTx = useTxFlow();

  // Marketplace bu NFT'yi tasiyabilir mi? (tek NFT icin ya da tum koleksiyon icin izin)
  const approval = useReadContracts({
    contracts: [
      {
        address: nft,
        abi: nftAbi,
        functionName: "getApproved",
        args: [tokenId],
      },
      {
        address: nft,
        abi: nftAbi,
        functionName: "isApprovedForAll",
        args: [owner, marketplace ?? zeroAddress],
      },
      {
        // Pazar yeri sadece yoneticinin onayladigi koleksiyonlarda ilana izin verir.
        address: marketplace ?? zeroAddress,
        abi: marketplaceAbi,
        functionName: "approvedCollection",
        args: [nft],
      },
    ],
    query: { enabled: open && marketplace !== null },
  });

  // Approve onaylaninca izin durumunu yeniden oku
  const { refetch: refetchApproval } = approval;
  useEffect(() => {
    if (approveTx.status === "confirmed") refetchApproval();
  }, [approveTx.status, refetchApproval]);

  const onListedRef = useRef(onListed);
  useEffect(() => {
    onListedRef.current = onListed;
  });
  useEffect(() => {
    if (listTx.status === "confirmed") onListedRef.current?.();
  }, [listTx.status]);

  const [approvedAddress, approvedForAll, collectionApproval] = approval.data ?? [];
  const collectionNotApproved =
    collectionApproval?.status === "success" && collectionApproval.result === false;
  const collectionApproved =
    collectionApproval?.status === "success" && collectionApproval.result === true;
  const isApproved =
    marketplace !== null &&
    ((approvedAddress?.status === "success" &&
      approvedAddress.result.toLowerCase() === marketplace.toLowerCase()) ||
      (approvedForAll?.status === "success" && approvedForAll.result === true));

  // Fiyat: sadece sayi, token'in ondalik basamagina gore, 0'dan buyuk
  const token = tokens[tokenIndex];
  let parsedPrice: bigint | null = null;
    const fractionDigits = (price.split(".")[1] ?? "").length;
  if (
    token &&
    /^\d+(\.\d+)?$/.test(price) &&
    fractionDigits <= token.decimals
  ) {
    try {
      const value = parseUnits(price, token.decimals);
      if (value > BigInt(0)) parsedPrice = value;
    } catch {
      parsedPrice = null;
    }
  }

  // ---------- Islem oncesi kontroller ----------
  const blocker =
    !connection.isConnected || !connection.address
      ? "Connect your wallet first."
      : !isExpectedChain(connection.chainId)
        ? `Wrong network. Switch to ${EXPECTED_CHAIN.name} first.`
        : marketplace === null
          ? "The marketplace is not deployed on this network."
          : !token
            ? "No supported payment token is configured."
            : collectionNotApproved
              ? "This collection is not approved for resale on the marketplace yet. Listing will open once it is approved."
              : null;

  function handleApprove() {
    if (blocker || marketplace === null) return;
    approveTx.write.mutate({
      address: nft,
      abi: nftAbi,
      functionName: "approve",
      args: [marketplace, tokenId],
      chainId: targetChain.id,
    });
  }

  function handleList() {
    if (blocker || marketplace === null || !token) return;
    if (!isApproved || !collectionApproved || parsedPrice === null) return;
    listTx.write.mutate({
      address: marketplace,
      abi: marketplaceAbi,
      functionName: "list",
      args: [nft, tokenId, token.address, parsedPrice],
      chainId: targetChain.id,
    });
  }

  if (!open) {
    return (
      <button className={`${buttonClass} mt-2`} onClick={() => setOpen(true)}>
        List for sale
      </button>
    );
  }

  const listed = listTx.status === "confirmed";

  return (
    <div className="mt-3 flex flex-col gap-3 border-t border-zinc-200 pt-3 text-sm dark:border-zinc-800">
      <label className="flex flex-col gap-1">
        <span className="text-xs text-zinc-500">Payment token</span>
        <select
          className={inputClass}
          value={tokenIndex}
          onChange={(event) => setTokenIndex(Number(event.target.value))}
        >
          {tokens.map((t, index) => (
            <option key={t.address} value={index}>
              {t.symbol}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-xs text-zinc-500">Price</span>
        <input
          className={inputClass}
          inputMode="decimal"
          placeholder="0.5"
          value={price}
          onChange={(event) => setPrice(event.target.value.trim())}
        />
      </label>
      {token && parsedPrice !== null && (
        <FiatHint token={token} amount={parsedPrice} />
      )}
      {price !== "" && parsedPrice === null && (
        <p className="text-xs text-amber-600">
          Enter a valid price greater than 0.
        </p>
      )}
      {blocker && <p className="text-xs text-amber-600">{blocker}</p>}

      {/* Adim 1: NFT onayi */}
      <div>
        <p className="text-xs font-medium">Step 1: Allow the marketplace to transfer this NFT</p>
        {isApproved ? (
          <p className="mt-1 text-xs text-emerald-600">Approved.</p>
        ) : (
          <button
            className={`${buttonClass} mt-1`}
            disabled={blocker !== null || isBusy(approveTx.status)}
            onClick={handleApprove}
          >
            Approve NFT
          </button>
        )}
        <StatusLine
          status={approveTx.status}
          message={approveTx.message}
          explorerUrl={approveTx.explorerUrl}
        />
      </div>

      {/* Adim 2: Ilan */}
      <div>
        <p className="text-xs font-medium">Step 2: Create the listing</p>
        <button
          className={`${buttonClass} mt-1`}
          disabled={
            blocker !== null ||
            !isApproved ||
            !collectionApproved ||
            parsedPrice === null ||
            isBusy(listTx.status) ||
            listed
          }
          onClick={handleList}
        >
          {listed ? "Listed" : "List for sale"}
        </button>
        <StatusLine
          status={listTx.status}
          message={listTx.message}
          explorerUrl={listTx.explorerUrl}
        />
      </div>

      <button
        className="self-start text-xs text-zinc-500 underline"
        onClick={() => setOpen(false)}
      >
        Close
      </button>
    </div>
  );
}