"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useRef, useState, useSyncExternalStore } from "react";
import { isAddress } from "viem";
import type { Address } from "viem";
import { useConnection, useReadContract } from "wagmi";
import { PriceHistory } from "../../../../components/Activity";
import { FiatHint } from "../../../../components/FiatHint";
import { FeeHint } from "../../../../components/FeeHint";
import { ListingActions } from "../../../../components/ListingActions";
import { Paper } from "../../../../components/shell/Paper";
import { CollectionAbout } from "../../../../components/studio/CollectionAbout";
import { TokenImage } from "../../../../components/studio/TokenImage";
import { nftAbi } from "../../../../config/abis";
import { findStockToken, networkConfig } from "../../../../config/chains";
import { LIVELY_BOARD } from "../../../../config/effects";
import { formatAmount, shortenAddress } from "../../../../lib/format";
import { gradientFor } from "../../../../lib/look";
import { useActiveListings } from "../../../../lib/useActiveListings";

function NftDetail({
  contract,
  tokenId,
  marketplace,
}: {
  contract: Address;
  tokenId: bigint;
  marketplace: Address;
}) {
  const connection = useConnection();
  const name = useReadContract({
    address: contract,
    abi: nftAbi,
    functionName: "name",
  });
  const owner = useReadContract({
    address: contract,
    abi: nftAbi,
    functionName: "ownerOf",
    args: [tokenId],
  });
  const { listings, loading } = useActiveListings(marketplace);

  // Kontratta bir NFT icin tek aktif ilan olabilir.
  const listing = listings.find(
    (l) =>
      l.nftContract.toLowerCase() === contract.toLowerCase() &&
      l.tokenId === tokenId
  );
  const token = listing ? findStockToken(listing.paymentToken) : undefined;

  const viewer = connection.address;
  const isOwner =
    viewer !== undefined &&
    owner.data !== undefined &&
    viewer.toLowerCase() === owner.data.toLowerCase();

  const explorer = networkConfig.chain.blockExplorers?.default.url;
  const title = `${name.data ?? "NFT"} #${tokenId.toString()}`;

  // Satin alma ya da iptal sonrasi sahip bilgisini tazele
  // (ilan listesini bilerek yenilemiyoruz: islem sonucu ekranda gorunmeye devam etsin).
  const { refetch: refetchOwner } = owner;

  // Satin alma onaylaninca fotografa SOLD damgasi vurulur (telefonda fotograf yukarida kaldiysa oraya kayar).
  const [sold, setSold] = useState(false);
  const photo = useRef<HTMLDivElement>(null);
  function stampSold() {
    if (!LIVELY_BOARD) return;
    setSold(true);
    photo.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 pt-2">
      <Link
        href="/"
        className="font-hand self-start text-2xl text-white/90 hover:underline"
      >
        Back to marketplace
      </Link>

      <div className="grid gap-8 md:grid-cols-2 md:items-start">
        {/* ---------- Buyuk polaroid ---------- */}
        <div
          ref={photo}
          className={`pin pin-red relative -rotate-1 bg-[#fdfcf8] p-3 pb-6 shadow-[0_10px_22px_rgba(15,35,65,0.35)] ${sold ? "stamped" : "sway"}`}
        >
          <TokenImage
            address={contract}
            tokenId={tokenId}
            alt={String(title)}
            className="aspect-square w-full object-cover"
            fallback={
              <div
                className={`flex aspect-square items-center justify-center bg-gradient-to-br text-5xl font-semibold text-white ${gradientFor(
                  tokenId
                )}`}
              >
                #{tokenId.toString()}
              </div>
            }
          />
          <p className="font-hand mt-3 px-1 text-3xl leading-tight">{title}</p>
          {sold && (
            <span aria-hidden className="sold-stamp">
              SOLD
            </span>
          )}
        </div>

        <div className="flex flex-col gap-8">
          {/* ---------- Fiyat ve islemler ---------- */}
          <Paper pin="yellow" className="rotate-1">
            {loading ? (
              <p className="text-sm text-zinc-700">Loading...</p>
            ) : listing ? (
              <div className="flex flex-col gap-3">
                <div>
                  <p className="text-xs text-zinc-600">Price</p>
                  <p className="font-mono text-2xl font-bold">
                    {token
                      ? `${formatAmount(listing.price, token.decimals)} ${token.symbol}`
                      : "Unsupported token"}
                  </p>
                  {token && <FiatHint token={token} amount={listing.price} />}
                  <FeeHint listing={listing} />
                </div>
                <ListingActions
                  listing={listing}
                  marketplace={marketplace}
                  onChanged={() => {
                    refetchOwner();
                  }}
                  onBought={stampSold}
                />
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="font-mono text-lg font-bold">
                  Not listed for sale
                </p>
                {isOwner ? (
                  <p className="text-sm text-zinc-700">
                    You own this NFT. You can list it from your{" "}
                    <Link href="/profile" className="font-medium underline">
                      profile
                    </Link>
                    .
                  </p>
                ) : (
                  <p className="text-sm text-zinc-700">
                    There is no active listing for this NFT right now.
                  </p>
                )}
              </div>
            )}
          </Paper>

          {/* ---------- Detaylar ---------- */}
          <Paper pin="blue" className="-rotate-1">
            <h2 className="font-mono text-lg font-bold">Details</h2>
            <CollectionAbout contract={contract} className="mt-2" />
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-zinc-600">Collection</dt>
              <dd className="break-words text-right font-medium">
                <Link href={`/collection/${contract}`} className="underline">{name.data ?? "NFT"}</Link>
              </dd>

              <dt className="text-zinc-600">Token ID</dt>
              <dd className="break-all text-right font-medium">
                {tokenId.toString()}
              </dd>

              <dt className="text-zinc-600">Owner</dt>
              <dd className="text-right font-medium">
                {owner.isError
                  ? "Unknown"
                  : owner.data
                    ? isOwner
                      ? "You"
                      : shortenAddress(owner.data)
                    : "..."}
              </dd>

              <dt className="text-zinc-600">Contract</dt>
              <dd className="text-right font-medium">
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
                )}
              </dd>

              <dt className="text-zinc-600">Network</dt>
              <dd className="text-right font-medium">
                {networkConfig.chain.name}
              </dd>
            </dl>
            {owner.isError && (
              <p className="mt-3 text-xs text-amber-700">
                This token ID could not be read. It may not exist on this
                contract.
              </p>
            )}
          </Paper>

          <PriceHistory contract={contract} tokenId={tokenId} />
        </div>
      </div>
    </div>
  );
}

export default function NftPage() {
  const params = useParams<{ contract: string; tokenId: string }>();

  // Sunucuda false, tarayicida true (cuzdan bilgisi sadece tarayicida bilinir).
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  if (!mounted) return null;

  const contract = params.contract;
  const tokenIdText = params.tokenId;
  const marketplace = networkConfig.marketplace;

  if (
    !isAddress(contract, { strict: false }) ||
    !/^\d{1,78}$/.test(tokenIdText)
  ) {
    return (
      <div className="mx-auto w-full max-w-xl pt-2">
        <Paper pin="red">
          <p className="font-mono text-lg font-bold">Invalid NFT link</p>
          <p className="mt-2 text-sm text-zinc-700">
            The contract address or token ID in this link is not valid.{" "}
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

  return (
    <NftDetail
      contract={contract}
      tokenId={BigInt(tokenIdText)}
      marketplace={marketplace}
    />
  );
}
