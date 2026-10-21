"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { erc20Abi, zeroAddress } from "viem";
import type { Address } from "viem";
import {
  useChains,
  useConfig,
  useConnection,
  useReadContract,
  useReadContracts,
} from "wagmi";
import { simulateContract } from "wagmi/actions";
import { marketplaceAbi, nftAbi } from "../config/abis";
import {
  EXPECTED_CHAIN,
  findStockToken,
  isExpectedChain,
  networkConfig,
} from "../config/chains";
import { contractErrorsAbi, explainContractError } from "../lib/contractErrors";
import { formatAmount, shortenAddress } from "../lib/format";
import { useTxFlow } from "../lib/useTxFlow";
import { StatusLine, isBusy } from "./ListNftForm";
import { FiatHint } from "./FiatHint";
// Testnet icin basit tarama: 1..nextListingId-1 arasindaki ilanlara bakariz.
// Buyuk olcekte bu yontem calismaz; orada indexer (olay tarayici) gerekir.
const MAX_SCAN = 200;

// Simulasyonda geri donen hata verisini cozebilmek icin hata tanimlarini ABI'ye ekleriz.
const buyAbi = [...marketplaceAbi, ...contractErrorsAbi] as const;

const GRADIENTS = [
  "from-rose-400 to-orange-300",
  "from-sky-400 to-indigo-400",
  "from-emerald-400 to-teal-300",
  "from-fuchsia-400 to-purple-400",
  "from-amber-300 to-lime-300",
  "from-cyan-400 to-blue-400",
];

type Listing = {
  id: bigint;
  seller: Address;
  nftContract: Address;
  tokenId: bigint;
  paymentToken: Address;
  price: bigint;
};

const buttonClass =
  "rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-40 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200";

function ListingCard({
  listing,
  marketplace,
  onChanged,
}: {
  listing: Listing;
  marketplace: Address;
  onChanged: () => void;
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

  // ---------- Ilan hala gecerli mi? (NFT saticida ve izin duruyor mu) ----------
  const name = useReadContract({
    address: listing.nftContract,
    abi: nftAbi,
    functionName: "name",
  });
  const nftOwner = useReadContract({
    address: listing.nftContract,
    abi: nftAbi,
    functionName: "ownerOf",
    args: [listing.tokenId],
  });
  const approvedAddress = useReadContract({
    address: listing.nftContract,
    abi: nftAbi,
    functionName: "getApproved",
    args: [listing.tokenId],
  });
  const approvedForAll = useReadContract({
    address: listing.nftContract,
    abi: nftAbi,
    functionName: "isApprovedForAll",
    args: [listing.seller, marketplace],
  });

  const checking =
    nftOwner.isLoading || approvedAddress.isLoading || approvedForAll.isLoading;
  const ownerOk =
    nftOwner.data !== undefined &&
    nftOwner.data.toLowerCase() === listing.seller.toLowerCase();
  const approvalOk =
    approvedAddress.data?.toLowerCase() === marketplace.toLowerCase() ||
    approvedForAll.data === true;
  const available = ownerOk && approvalOk;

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

  // Satin alma ya da iptal onaylaninca ust listeyi tazele
  const onChangedRef = useRef(onChanged);
  useEffect(() => {
    onChangedRef.current = onChanged;
  });
  useEffect(() => {
    if (buyTx.status === "confirmed" || cancelTx.status === "confirmed") {
      onChangedRef.current();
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
    <li className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
      <div
        className={`flex aspect-square items-center justify-center bg-gradient-to-br text-3xl font-semibold text-white ${
          GRADIENTS[Number(listing.tokenId) % GRADIENTS.length]
        }`}
      >
        #{listing.tokenId.toString()}
      </div>

      <div className="flex flex-col gap-2 p-3 text-sm">
        <div>
          <p className="font-medium">
            {name.data ?? "NFT"} #{listing.tokenId.toString()}
          </p>
          <p className="text-xs text-zinc-500">
            Seller: {isSeller ? "You" : shortenAddress(listing.seller)}
          </p>
        </div>

                <p className="text-base font-semibold">
          {token
            ? `${formatAmount(listing.price, token.decimals)} ${token.symbol}`
            : "Unsupported token"}
        </p>
        {token && <FiatHint token={token} amount={listing.price} />}

        {!checking && !available && (
          <p className="text-xs text-amber-600">
            Unavailable: the seller no longer owns this NFT or removed the
            marketplace approval.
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
              <p className="mt-1 text-xs text-amber-600">{commonBlocker}</p>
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
          <div className="flex flex-col gap-2">
            {buyBlocker && (
              <p className="text-xs text-amber-600">{buyBlocker}</p>
            )}

            <div>
              <p className="text-xs font-medium">
                Step 1: Allow {token?.symbol ?? "token"} spending
              </p>
              {hasAllowance ? (
                <p className="mt-1 text-xs text-emerald-600">Allowed.</p>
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
                <p role="alert" className="mt-1 text-xs text-red-600">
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
    </li>
  );
}

function ListingsContent({ marketplace }: { marketplace: Address }) {
  const next = useReadContract({
    address: marketplace,
    abi: marketplaceAbi,
    functionName: "nextListingId",
  });

  // Gecerli numaralar: 1 .. nextListingId-1
  const count =
    next.data === undefined ? 0 : Math.min(Number(next.data) - 1, MAX_SCAN);
  const ids = Array.from({ length: Math.max(count, 0) }, (_, i) =>
    BigInt(i + 1)
  );

  const reads = useReadContracts({
    contracts: ids.map((id) => ({
      address: marketplace,
      abi: marketplaceAbi,
      functionName: "listings" as const,
      args: [id] as const,
    })),
    query: { enabled: ids.length > 0 },
  });

  const listings: Listing[] = [];
  ids.forEach((id, index) => {
    const entry = reads.data?.[index];
    if (entry?.status !== "success") return;
    const [seller, nftContract, tokenId, paymentToken, price, active] =
      entry.result;
    if (active) {
      listings.push({ id, seller, nftContract, tokenId, paymentToken, price });
    }
  });

  const { refetch: refetchNext } = next;
  const { refetch: refetchReads } = reads;
  function refresh() {
    refetchNext();
    refetchReads();
  }

    const paused = useReadContract({
    address: marketplace,
    abi: marketplaceAbi,
    functionName: "paused",
  });

  const loading = next.isLoading || reads.isLoading;

  return (
    <>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">Marketplace</h2>
          <p className="text-xs text-zinc-500">
            Active listings on {networkConfig.chain.name}
          </p>
        </div>
        <button
          className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
          onClick={refresh}
        >
          Refresh
        </button>
      </div>

            {paused.data === true && (
        <p className="mt-3 rounded-lg border border-amber-500 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          The marketplace is temporarily paused. Buying and listing are
          unavailable, but you can still cancel your listings.
        </p>
      )}

      {loading && <p className="mt-3 text-sm text-zinc-500">Loading...</p>}

      {!loading && listings.length === 0 && (
        <p className="mt-3 text-sm text-zinc-500">No active listings yet.</p>
      )}

      <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {listings.map((listing) => (
          <ListingCard
            key={listing.id.toString()}
            listing={listing}
            marketplace={marketplace}
            onChanged={refresh}
          />
        ))}
      </ul>
    </>
  );
}

export function MarketListings() {
  // Sunucuda false, tarayicida true (cuzdan bilgisi sadece tarayicida bilinir).
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  if (!mounted) return null;

  const marketplace = networkConfig.marketplace;

  return (
    <section className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      {marketplace ? (
        <ListingsContent marketplace={marketplace} />
      ) : (
        <>
          <h2 className="text-base font-semibold">Marketplace</h2>
          <p className="mt-2 text-sm text-zinc-500">
            The marketplace is not deployed on this network yet.
          </p>
        </>
      )}
    </section>
  );
}