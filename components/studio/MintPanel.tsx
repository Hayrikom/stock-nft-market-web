"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BaseError, ContractFunctionRevertedError, erc20Abi, zeroAddress } from "viem";
import type { Address } from "viem";
import { useChains, useConfig, useConnection, useReadContract } from "wagmi";
import { simulateContract } from "wagmi/actions";
import { EXPECTED_CHAIN, findStockToken, isExpectedChain, networkConfig } from "../../config/chains";
import { dropCollectionAbi, dropFactoryAbi, studioCollectionAbi, studioFactoryAbi } from "../../config/studioAbis";
import { formatAmount, shortenAddress } from "../../lib/format";
import { useTxFlow } from "../../lib/useTxFlow";
import { FiatHint } from "../FiatHint";
import { CollectionImage } from "./CollectionImage";
import { StatusLine, isBusy } from "../ListNftForm";
import { GetTokenLink } from "../GetTokenLink";
import { Paper } from "../shell/Paper";

const buttonClass =
  "rounded-lg bg-zinc-900 px-5 py-3 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-40";
const stepperClass =
  "h-10 w-10 rounded-lg border border-zinc-400 text-lg leading-none hover:bg-black/5 disabled:opacity-40";

// Simulasyon hatasini sade bir metne cevirir (kontratin kendi hata adlari bilinir).
function mintErrorText(error: unknown): string {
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
        case "MintEnded":
          return "Minting has ended for this collection.";
      }
    }
  }
  return "This mint would fail right now. Check your balance and token allowance, then try again.";
}

// Koleksiyon sayfasindaki "Mint" paneli. Sadece Studio fabrikasindan acilmis koleksiyonlarda gorunur.
export function MintPanel({ contract }: { contract: Address }) {
  const config = useConfig();
  const connection = useConnection();
  const [targetChain] = useChains();
  const factory = networkConfig.studioFactory;
  const dropFactory = networkConfig.dropFactory;

  const isStudio = useReadContract({
    address: factory ?? undefined,
    abi: studioFactoryAbi,
    functionName: "isCollection",
    args: [contract],
    query: { enabled: factory !== null },
  });
  const isDropRead = useReadContract({
    address: dropFactory ?? undefined,
    abi: dropFactoryAbi,
    functionName: "isCollection",
    args: [contract],
    query: { enabled: dropFactory !== null },
  });
  const isDrop = isDropRead.data === true;
  const enabled = isStudio.data === true || isDrop;
  // Drop koleksiyonlarinda mint bitis zamani
  const mintEnd = useReadContract({
    address: contract,
    abi: dropCollectionAbi,
    functionName: "mintEnd",
    query: { enabled: isDrop },
  });
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    if (!isDrop) return;
    const t = setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 30_000);
    return () => clearInterval(t);
  }, [isDrop]);
  const mintEnded = isDrop && mintEnd.data !== undefined && BigInt(nowSec) >= mintEnd.data;

  const read = { address: contract, abi: studioCollectionAbi, query: { enabled, refetchInterval: 15_000 } } as const;
  const name = useReadContract({ ...read, functionName: "name" });
  const price = useReadContract({ ...read, functionName: "price" });
  const maxSupply = useReadContract({ ...read, functionName: "maxSupply" });
  const totalSupply = useReadContract({ ...read, functionName: "totalSupply" });
  const paymentToken = useReadContract({ ...read, functionName: "paymentToken" });
  const mintPaused = useReadContract({ ...read, functionName: "mintPaused" });
  const maxPerTx = useReadContract({ ...read, functionName: "MAX_MINT_PER_TX" });
  const feeBps = useReadContract({ ...read, functionName: "feeBps" });
  const creator = useReadContract({ ...read, functionName: "creator" });

  const buyer = connection.address;
  const tokenAddress = paymentToken.data;
  const token = tokenAddress ? findStockToken(tokenAddress) : undefined;

  const allowance = useReadContract({
    address: tokenAddress,
    abi: erc20Abi,
    functionName: "allowance",
    args: [buyer ?? zeroAddress, contract],
    query: { enabled: enabled && tokenAddress !== undefined && buyer !== undefined },
  });
  const balance = useReadContract({
    address: tokenAddress,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [buyer ?? zeroAddress],
    query: { enabled: enabled && tokenAddress !== undefined && buyer !== undefined },
  });

  const approveTx = useTxFlow();
  const mintTx = useTxFlow();
  const [quantityText, setQuantityText] = useState("1");
  const [simulating, setSimulating] = useState(false);
  const [preflightError, setPreflightError] = useState<string | null>(null);

  // Onay ya da mint onaylaninca okumalari yenile
  const { refetch: refetchAllowance } = allowance;
  const { refetch: refetchBalance } = balance;
  const { refetch: refetchSupply } = totalSupply;
  useEffect(() => {
    if (approveTx.status === "confirmed") void refetchAllowance();
  }, [approveTx.status, refetchAllowance]);
  useEffect(() => {
    if (mintTx.status === "confirmed") {
      void refetchSupply();
      void refetchBalance();
      void refetchAllowance();
    }
  }, [mintTx.status, refetchSupply, refetchBalance, refetchAllowance]);

  if (!enabled) return null;
  if (
    price.data === undefined ||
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

  const unitPrice = price.data;
  const supply = maxSupply.data;
  const minted = totalSupply.data;
  const remaining = supply > minted ? supply - minted : BigInt(0);
  const soldOut = remaining === BigInt(0);
  const paused = mintPaused.data === true;
  const limit = Number(remaining < maxPerTx.data ? remaining : maxPerTx.data);

  const parsed = /^\d+$/.test(quantityText) ? Number(quantityText) : 0;
  const quantity = Math.min(Math.max(parsed, 1), Math.max(limit, 1));
  const cost = unitPrice * BigInt(quantity);
  const percent = supply > BigInt(0) ? Number((minted * BigInt(1000)) / supply) / 10 : 0;

  const hasAllowance = allowance.data !== undefined && allowance.data >= cost;
  const balanceKnown = balance.data !== undefined;
  const enoughBalance = balanceKnown && balance.data! >= cost;

  const blocker =
    !connection.isConnected || !buyer
      ? "Connect your wallet to mint."
      : !isExpectedChain(connection.chainId)
        ? `Wrong network. Switch to ${EXPECTED_CHAIN.name} first.`
        : paused
          ? "Minting is paused for this collection."
          : mintEnded
            ? "Minting has ended for this collection."
          : soldOut
            ? "Sold out."
            : !token
              ? "This payment token is not supported."
              : balanceKnown && !enoughBalance
                ? `Insufficient ${token.symbol} balance.`
                : null;

  function handleApprove() {
    if (blocker || !tokenAddress) return;
    approveTx.write.mutate({
      address: tokenAddress,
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
    try {
      await simulateContract(config, {
        address: contract,
        abi: studioCollectionAbi,
        functionName: "mint",
        args: [BigInt(quantity)],
        account: buyer,
        chainId: targetChain.id,
      });
    } catch (error) {
      setPreflightError(mintErrorText(error));
      return;
    } finally {
      setSimulating(false);
    }
    mintTx.write.mutate({
      address: contract,
      abi: studioCollectionAbi,
      functionName: "mint",
      args: [BigInt(quantity)],
      chainId: targetChain.id,
    });
  }

  const minted_ = mintTx.status === "confirmed";
  const fee = feeBps.data ?? BigInt(0);

  return (
    <Paper pin="yellow" className="rotate-1">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-mono text-lg font-bold">Mint {name.data ?? "this collection"}</h2>
        <p className="text-xs text-zinc-600">
          Creator {creator.data ? shortenAddress(creator.data) : "..."}
        </p>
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
        <p className="text-xs text-zinc-600">Price per item</p>
        <p className="font-mono text-xl font-bold">
          {token ? `${formatAmount(unitPrice, token.decimals)} ${token.symbol}` : "Unsupported token"}
        </p>
        {token && <FiatHint token={token} amount={unitPrice} />}
        {fee > BigInt(0) && (
          <p className="text-xs text-zinc-600">The price includes a platform fee of {Number(fee) / 100}%.</p>
        )}
      </div>

      {isDrop && mintEnd.data !== undefined && !soldOut && !mintEnded && (
        <p className="mt-2 text-xs text-zinc-600">
          Mint ends{" "}
          {new Date(Number(mintEnd.data) * 1000).toLocaleString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })}
          . Each NFT gets its own image at the reveal.
        </p>
      )}
      {paused ? (
        <p className="mt-3 text-sm font-medium text-amber-800">Minting is paused for this collection.</p>
      ) : mintEnded ? (
        <p className="mt-3 text-sm font-medium">Minting has ended.</p>
      ) : soldOut ? (
        <p className="mt-3 text-sm font-medium">Sold out.</p>
      ) : (
        <div className="mt-4 flex flex-col gap-4 text-sm">
          <div>
            <p className="text-xs font-medium">Quantity (up to {limit})</p>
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
                {token ? `${formatAmount(cost, token.decimals)} ${token.symbol}` : ""}
              </p>
            </div>
          </div>

          {blocker && (
        <p className="text-xs text-amber-800">
          {blocker} {token && balanceKnown && !enoughBalance && <GetTokenLink symbol={token.symbol} />}
        </p>
      )}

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

          <div>
            <p className="text-xs font-medium">Step 2: Mint</p>
            <button
              className={`${buttonClass} mt-1`}
              disabled={blocker !== null || !hasAllowance || simulating || isBusy(mintTx.status)}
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
        </div>
      )}

      {minted_ && (
        <p className="mt-3 text-sm text-emerald-800">
          Minted! Your NFTs are in your{" "}
          <Link href="/profile" className="font-medium underline">
            profile
          </Link>
          , where you can list them for sale.
        </p>
      )}
    </Paper>
  );
}
