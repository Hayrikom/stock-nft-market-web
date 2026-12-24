"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { isAddress } from "viem";
import type { Address } from "viem";
import { useReadContract } from "wagmi";
import { UsdPrice } from "../../../components/FiatHint";
import { CollectionActivity } from "../../../components/Activity";
import { ForSaleGrid } from "../../../components/ForSaleGrid";
import { Paper } from "../../../components/shell/Paper";
import { CollectionAbout } from "../../../components/studio/CollectionAbout";
import { MintPanel } from "../../../components/studio/MintPanel";
import { PhasedMintPanel } from "../../../components/studio/PhasedMintPanel";
import { RevealPanel } from "../../../components/studio/RevealPanel";
import { nftAbi } from "../../../config/abis";
import { findStockToken, networkConfig } from "../../../config/chains";
import { formatAmount, shortenAddress } from "../../../lib/format";
import { useCollectionInfo } from "../../../lib/studio/useCollectionInfo";
import { useActiveListings } from "../../../lib/useActiveListings";
import type { Listing } from "../../../lib/useActiveListings";
import { useAvailableListings } from "../../../lib/useAvailableListings";

function formatPrice(listing: Listing): string {
  const token = findStockToken(listing.paymentToken);
  return token
    ? `${formatAmount(listing.price, token.decimals)} ${token.symbol}`
    : "Unsupported token";
}

type Tab = "sale" | "mint";

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`rounded-lg px-5 py-2.5 font-mono text-base font-bold transition-colors ${
        active
          ? "-rotate-1 bg-[#ffe27a] text-[#2b2510] shadow-[0_6px_12px_rgba(15,35,65,0.3)]"
          : "border-2 border-dashed border-white/60 text-white hover:border-white"
      }`}
    >
      {children}
    </button>
  );
}

function CollectionView({
  contract,
  marketplace,
}: {
  contract: Address;
  marketplace: Address;
}) {
  const name = useReadContract({
    address: contract,
    abi: nftAbi,
    functionName: "name",
  });
  const { listings, loading } = useActiveListings(marketplace);

  const inCollection = listings.filter(
    (l) => l.nftContract.toLowerCase() === contract.toLowerCase()
  );
  const { available, checking } = useAvailableListings(
    inCollection,
    marketplace
  );
  const busy = loading || checking;

  // Taban fiyat: farkli tokenlar birbiriyle kiyaslanamaz, bu yuzden her odeme tokeni icin ayri.
  const floorByToken = new Map<string, Listing>();
  for (const l of available) {
    const key = l.paymentToken.toLowerCase();
    const current = floorByToken.get(key);
    if (!current || l.price < current.price) floorByToken.set(key, l);
  }
  const floors = Array.from(floorByToken.values());
  const sellerCount = new Set(available.map((l) => l.seller.toLowerCase()))
    .size;

  // Sekmeler: "For sale" (ilanlar) ve "Mint". Ilana tiklayan satisi, Launches'tan gelen (?tab=mint) mint'i gorur.
  // Secim yapilmadiysa: satilik varsa For sale, yoksa Mint. Mint sadece Studio koleksiyonlarinda var.
  const requested = useSearchParams().get("tab");
  const [picked, setPicked] = useState<Tab | null>(requested === "mint" || requested === "sale" ? requested : null);
  const hasMint = Boolean(useCollectionInfo(contract).data);
  const tab: Tab = !hasMint ? "sale" : (picked ?? (busy || available.length > 0 ? "sale" : "mint"));

  const explorer = networkConfig.chain.blockExplorers?.default.url;
  const collectionName = name.data ?? "NFT collection";

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 pt-2">
      <Link
        href="/"
        className="font-hand self-start text-2xl text-white/90 hover:underline"
      >
        Back to marketplace
      </Link>

      <Paper pin="red" tape className="-rotate-1">
        <p className="text-xs uppercase tracking-wide text-zinc-600">
          Collection
        </p>
        <h1 className="font-mono text-2xl font-bold tracking-tight sm:text-3xl">
          {collectionName}
        </h1>
        <CollectionAbout contract={contract} className="mt-2" />
        <p className="mt-2 text-sm text-zinc-700">
          Contract:{" "}
          {explorer ? (
            <a
              href={`${explorer}/address/${contract}`}
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              {shortenAddress(contract)}
            </a>
          ) : (
            shortenAddress(contract)
          )}{" "}
          on {networkConfig.chain.name}
        </p>
      </Paper>

      {/* ---------- Istatistikler (hepsi zincirdeki gercek ilanlardan hesaplanir) ---------- */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-8">
        <Paper pin="green" className="rotate-1">
          <p className="text-xs text-zinc-600">Listed</p>
          <p className="font-mono text-2xl font-bold">
            {busy ? "..." : available.length}
          </p>
        </Paper>

        <Paper pin="yellow" className="order-first col-span-2 -rotate-1 sm:order-none sm:col-span-1">
          <p className="text-xs text-zinc-600">Floor price</p>
          {busy ? (
            <p className="font-mono text-2xl font-bold">...</p>
          ) : floors.length === 0 ? (
            <p className="font-mono text-2xl font-bold">-</p>
          ) : (
            <ul className="flex flex-col">
              {floors.map((l) => (
                <li
                  key={l.paymentToken}
                  className="break-words font-mono text-base font-bold"
                >
                  {formatPrice(l)}
                  <UsdPrice
                    token={findStockToken(l.paymentToken)}
                    amount={l.price}
                    className="font-sans text-xs font-normal text-zinc-600"
                  />
                </li>
              ))}
            </ul>
          )}
          <p className="mt-1 text-[11px] text-zinc-600">
            Lowest listed price, per payment token.
          </p>
        </Paper>

        <Paper pin="blue" className="rotate-1">
          <p className="text-xs text-zinc-600">Sellers</p>
          <p className="font-mono text-2xl font-bold">
            {busy ? "..." : sellerCount}
          </p>
        </Paper>
      </div>

      {hasMint && (
        <div role="tablist" aria-label="Buy or mint" className="flex gap-3">
          <TabButton active={tab === "sale"} onClick={() => setPicked("sale")}>
            For sale{busy ? "" : ` (${available.length})`}
          </TabButton>
          <TabButton active={tab === "mint"} onClick={() => setPicked("mint")}>
            Mint
          </TabButton>
        </div>
      )}

      {tab === "sale" ? (
        <ForSaleGrid listings={available} loading={busy} onMint={hasMint ? () => setPicked("mint") : null} />
      ) : (
        <>
          <MintPanel contract={contract} />
          <PhasedMintPanel contract={contract} />
        </>
      )}

      <RevealPanel contract={contract} />

      <CollectionActivity contract={contract} />
    </div>
  );
}

export default function CollectionPage() {
  const params = useParams<{ contract: string }>();

  // Sunucuda false, tarayicida true (cuzdan bilgisi sadece tarayicida bilinir).
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  if (!mounted) return null;

  const contract = params.contract;
  const marketplace = networkConfig.marketplace;

  if (!isAddress(contract, { strict: false })) {
    return (
      <div className="mx-auto w-full max-w-xl pt-2">
        <Paper pin="red">
          <p className="font-mono text-lg font-bold">Invalid collection link</p>
          <p className="mt-2 text-sm text-zinc-700">
            The contract address in this link is not valid.{" "}
            <Link href="/" className="font-medium underline">
              Back to marketplace
            </Link>
          </p>
        </Paper>
      </div>
    );
  }

  if (!marketplace) {
    return (
      <div className="mx-auto w-full max-w-xl pt-2">
        <Paper pin="red">
          <p className="mt-2 text-sm text-zinc-700">
            The marketplace is not deployed on this network yet.
          </p>
        </Paper>
      </div>
    );
  }

  return <CollectionView contract={contract} marketplace={marketplace} />;
}
