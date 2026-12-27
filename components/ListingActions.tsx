"use client";

import { useEffect, useRef, useState } from "react";
import { erc20Abi, zeroAddress } from "viem";
import type { Address } from "viem";
import { useChains, useConfig, useConnection, useReadContract } from "wagmi";
import { simulateContract } from "wagmi/actions";
import { marketplaceAbi } from "../config/abis";
import {
  EXPECTED_CHAIN,
  findStockToken,
  isExpectedChain,
} from "../config/chains";
import { contractErrorsAbi, explainContractError } from "../lib/contractErrors";
import type { Listing } from "../lib/useActiveListings";
import { useListingStatus } from "../lib/useListingStatus";
import { useTxFlow } from "../lib/useTxFlow";
import { GetTokenLink } from "./GetTokenLink";
import { StatusLine, isBusy } from "./ListNftForm";

// Simulasyonda geri donen hata verisini cozebilmek icin hata tanimlarini ABI'ye ekleriz.
const buyAbi = [...marketplaceAbi, ...contractErrorsAbi] as const;

const buttonClass =
  "rounded-lg bg-zinc-900 px-5 py-3 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-40";

// Bir ilan icin islem paneli: satici icin iptal, alici icin izin + satin alma.
// (Eski ListingCard'in islem mantigi, degistirilmeden buraya tasindi.)
export function ListingActions({
  listing,
  marketplace,
  onChanged,
  onBought,
}: {
  listing: Listing;
  marketplace: Address;
  onChanged?: () => void;
  onBought?: () => void; // sadece satin alma onaylaninca
}) {
  const config = useConfig();
  const connection = useConnection();
  const [targetChain] = useChains();

  const buyer = connection.address;
  const isSeller =
    buyer !== undefined &&
    buyer.toLowerCase() === listing.seller.toLowerCase();
  const token = findStockToken(listing.paymentToken);

  const [simulating, setSimulating] = useState(false);
  const [preflightError, setPreflightError] = useState<string | null>(null);

  const { checking, available } = useListingStatus(listing, marketplace);

  // ---------- Alici: token izni ve bakiye ----------
  const buyerReady = buyer !== undefined && !isSeller;
  const allowance = useReadContract({
    address: listing.paymentToken,
    abi: erc20Abi,
    functionName: "allowance",
    args: [buyer ?? zeroAddress, marketplace],
    query: { enabled: buyerReady },
  });
  const balance = useReadContract({
    address: listing.paymentToken,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [buyer ?? zeroAddress],
    query: { enabled: buyerReady },
  });

  const approveTx = useTxFlow();
  const buyTx = useTxFlow();
  const cancelTx = useTxFlow();

  // Token izni onaylaninca izin durumunu yeniden oku
  const { refetch: refetchAllowance } = allowance;
  useEffect(() => {
    if (approveTx.status === "confirmed") refetchAllowance();
  }, [approveTx.status, refetchAllowance]);

  // Satin alma ya da iptal onaylaninca ust sayfayi haberdar et
  const onChangedRef = useRef(onChanged);
  const onBoughtRef = useRef(onBought);
  useEffect(() => {
    onChangedRef.current = onChanged;
    onBoughtRef.current = onBought;
  });
  useEffect(() => {
    if (buyTx.status === "confirmed" || cancelTx.status === "confirmed") {
      onChangedRef.current?.();
      if (buyTx.status === "confirmed") onBoughtRef.current?.();
    }
  }, [buyTx.status, cancelTx.status]);

  const hasAllowance =
    allowance.data !== undefined && allowance.data >= listing.price;
  const balanceKnown = balance.data !== undefined;
  const enoughBalance = balanceKnown && balance.data! >= listing.price;

  // ---------- Islem oncesi kontroller ----------
  const commonBlocker =
    !connection.isConnected || !buyer
      ? "Connect your wallet to continue."
      : !isExpectedChain(connection.chainId)
        ? `Wrong network. Switch to ${EXPECTED_CHAIN.name} first.`
        : null;

  const buyBlocker =
    commonBlocker ??
    (!token
      ? "This payment token is not supported."
      : checking
        ? "Checking availability..."
        : !available
          ? "This listing is no longer available."
          : balanceKnown && !enoughBalance
            ? `Insufficient ${token.symbol} balance.`
            : null);

  function handleApproveToken() {
    if (buyBlocker) return;
    approveTx.write.mutate({
      address: listing.paymentToken,
      abi: erc20Abi,
      functionName: "approve",
      args: [marketplace, listing.price], // sadece bu ilanin fiyati kadar izin
      chainId: targetChain.id,
    });
  }

  async function handleBuy() {
    if (buyBlocker || !hasAllowance || !enoughBalance || !buyer) return;

    // Cuzdana gondermeden once islemi simule et: basarisiz olacaksa nedenini goster.
    setPreflightError(null);
    setSimulating(true);
    try {
      await simulateContract(config, {
        address: marketplace,
        abi: buyAbi,
        functionName: "buy",
        args: [listing.id],
        account: buyer,
        chainId: targetChain.id,
      });
    } catch (error) {
      setPreflightError(
        explainContractError(error) ??
          "This purchase would fail right now. Please refresh and try again."
      );
      return;
    } finally {
      setSimulating(false);
    }

    buyTx.write.mutate({
      address: marketplace,
      abi: marketplaceAbi,
      functionName: "buy",
      args: [listing.id],
      chainId: targetChain.id,
    });
  }

  function handleCancel() {
    if (commonBlocker || !isSeller) return;
    cancelTx.write.mutate({
      address: marketplace,
      abi: marketplaceAbi,
      functionName: "cancel",
      args: [listing.id],
      chainId: targetChain.id,
    });
  }

  const bought = buyTx.status === "confirmed";
  const cancelled = cancelTx.status === "confirmed";

  return (
    <div className="flex flex-col gap-4 text-sm">
      {!checking && !available && (
        <p className="text-xs text-amber-700">
          Unavailable: the seller no longer owns this NFT, removed the marketplace approval, or the collection is no longer approved.
        </p>
      )}

      {/* ---------- Satici: iptal ---------- */}
      {isSeller && (
        <div>
          <button
            className={buttonClass}
            disabled={
              commonBlocker !== null || isBusy(cancelTx.status) || cancelled
            }
            onClick={handleCancel}
          >
            {cancelled ? "Cancelled" : "Cancel listing"}
          </button>
          {commonBlocker && (
            <p className="mt-1 text-xs text-amber-700">{commonBlocker}</p>
          )}
          <StatusLine
            status={cancelTx.status}
            message={cancelTx.message}
            explorerUrl={cancelTx.explorerUrl}
          />
        </div>
      )}

      {/* ---------- Alici: izin + satin alma ---------- */}
      {!isSeller && available && (
        <div className="flex flex-col gap-4">
          {buyBlocker && (
            <p className="text-xs text-amber-700">
              {buyBlocker} {token && balanceKnown && !enoughBalance && <GetTokenLink symbol={token.symbol} />}
            </p>
          )}

          <div>
            <p className="text-xs font-medium">
              Step 1: Allow {token?.symbol ?? "token"} spending
            </p>
            {hasAllowance ? (
              <p className="mt-1 text-xs text-emerald-700">Allowed.</p>
            ) : (
              <button
                className={`${buttonClass} mt-1`}
                disabled={buyBlocker !== null || isBusy(approveTx.status)}
                onClick={handleApproveToken}
              >
                Approve {token?.symbol ?? "token"}
              </button>
            )}
            <StatusLine
              status={approveTx.status}
              message={approveTx.message}
              explorerUrl={approveTx.explorerUrl}
            />
          </div>

          <div>
            <p className="text-xs font-medium">Step 2: Buy</p>
            <button
              className={`${buttonClass} mt-1`}
              disabled={
                buyBlocker !== null ||
                !hasAllowance ||
                !enoughBalance ||
                simulating ||
                isBusy(buyTx.status) ||
                bought
              }
              onClick={handleBuy}
            >
              {simulating ? "Checking..." : bought ? "Purchased" : "Buy now"}
            </button>
            {preflightError && (
              <p role="alert" className="mt-1 text-xs text-red-700">
                {preflightError}
              </p>
            )}
            <StatusLine
              status={buyTx.status}
              message={buyTx.message}
              explorerUrl={buyTx.explorerUrl}
            />
          </div>
        </div>
      )}
    </div>
  );
}
