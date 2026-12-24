"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import { isAddress } from "viem";
import type { Address } from "viem";
import { useConnection, useReadContract } from "wagmi";
import { UsdPrice } from "../../../components/FiatHint";
import { CollectionActivity } from "../../../components/Activity";
import { Paper } from "../../../components/shell/Paper";
import { CollectionAbout } from "../../../components/studio/CollectionAbout";
import { MintPanel } from "../../../components/studio/MintPanel";
import { PhasedMintPanel } from "../../../components/studio/PhasedMintPanel";
import { RevealPanel } from "../../../components/studio/RevealPanel";
import { TokenImage } from "../../../components/studio/TokenImage";
import { nftAbi } from "../../../config/abis";
import { findStockToken, networkConfig } from "../../../config/chains";
import { formatAmount, shortenAddress } from "../../../lib/format";
import { gradientFor } from "../../../lib/look";
import { useActiveListings } from "../../../lib/useActiveListings";
import type { Listing } from "../../../lib/useActiveListings";
import { useAvailableListings } from "../../../lib/useAvailableListings";

function formatPrice(listing: Listing): string {
  const token = findStockToken(listing.paymentToken);
  return token
    ? `${formatAmount(listing.price, token.decimals)} ${token.symbol}`
    : "Unsupported token";
}

function CollectionView({
  contract,
  marketplace,
}: {
  contract: Address;
  marketplace: Address;
}) {
  const connection = useConnection();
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

  // En yeni ilan en ustte
  const rows = [...available].sort((a, b) =>
    a.id < b.id ? 1 : a.id > b.id ? -1 : 0
  );

  const viewer = connection.address?.toLowerCase();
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
      <div className="grid gap-8 sm:grid-cols-3">
        <Paper pin="green" className="rotate-1">
          <p className="text-xs text-zinc-600">Listed</p>
          <p className="font-mono text-2xl font-bold">
            {busy ? "..." : available.length}
          </p>
        </Paper>

        <Paper pin="yellow" className="-rotate-1">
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

      <MintPanel contract={contract} />
      <PhasedMintPanel contract={contract} />
      <RevealPanel contract={contract} />

      {/* ---------- Satistaki urunler ---------- */}
      <Paper pin="blue">
        <h2 className="font-mono text-lg font-bold">Items for sale</h2>

        {busy ? (
          <p className="mt-3 text-sm text-zinc-700">Loading...</p>
        ) : rows.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-700">
            No active listings in this collection right now.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-zinc-500/30">
            {rows.map((l) => (
              <li key={l.id.toString()}>
                <Link
                  href={`/nft/${l.nftContract}/${l.tokenId.toString()}`}
                  className="flex items-center gap-3 py-3 hover:bg-black/5"
                >
                  <TokenImage
                    address={l.nftContract}
                    tokenId={l.tokenId}
                    alt={`${collectionName} #${l.tokenId.toString()}`}
                    className="h-14 w-14 shrink-0 object-cover"
                    fallback={
                      <div
                        className={`flex h-14 w-14 shrink-0 items-center justify-center bg-gradient-to-br text-sm font-semibold text-white ${gradientFor(
                          l.tokenId
                        )}`}
                      >
                        #{l.tokenId.toString()}
                      </div>
                    }
                  />

                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      {collectionName} #{l.tokenId.toString()}
                    </p>
                    <p className="text-xs text-zinc-600">
                      Seller:{" "}
                      {viewer === l.seller.toLowerCase()
                        ? "You"
                        : shortenAddress(l.seller)}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="font-mono text-sm font-bold">
                      {formatPrice(l)}
                    </p>
                    <UsdPrice token={findStockToken(l.paymentToken)} amount={l.price} />
                    <p className="text-xs font-medium underline">
                      View and buy
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Paper>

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
