"use client";

import Link from "next/link";
import type { Address } from "viem";
import { useConnection } from "wagmi";
import { findStockToken } from "../config/chains";
import { formatAmount, shortenAddress } from "../lib/format";
import { gradientFor, lookFor } from "../lib/look";
import type { Listing } from "../lib/useActiveListings";
import { useListingStatus } from "../lib/useListingStatus";
import { FiatHint } from "./FiatHint";
import { CollectionImage } from "./studio/CollectionImage";

// Ana sayfadaki polaroid kart: sadece gosterir, tiklayinca NFT detay sayfasi acilir.
export function ListingPolaroid({
  listing,
  marketplace,
}: {
  listing: Listing;
  marketplace: Address;
}) {
  const connection = useConnection();
  const { name, checking, available } = useListingStatus(listing, marketplace);

  const token = findStockToken(listing.paymentToken);
  const isSeller =
    connection.address !== undefined &&
    connection.address.toLowerCase() === listing.seller.toLowerCase();
  const look = lookFor(listing.id);

  return (
    <li
      className={`pin ${look.pin} relative bg-[#fdfcf8] shadow-[0_10px_22px_rgba(15,35,65,0.35)] transition-transform hover:rotate-0 ${look.tilt}`}
    >
      <Link
        href={`/nft/${listing.nftContract}/${listing.tokenId.toString()}`}
        className="block p-3 pb-4"
      >
        <CollectionImage
          address={listing.nftContract}
          alt={`${name ?? "NFT"} #${listing.tokenId.toString()}`}
          className="aspect-square w-full object-cover"
          fallback={
            <div
              className={`flex aspect-square items-center justify-center bg-gradient-to-br text-3xl font-semibold text-white ${gradientFor(
                listing.tokenId
              )}`}
            >
              #{listing.tokenId.toString()}
            </div>
          }
        />

        <div className="flex flex-col gap-2 px-1 pt-3 text-sm">
          <div>
            <p className="font-hand text-2xl leading-tight">
              {name ?? "NFT"} #{listing.tokenId.toString()}
            </p>
            <p className="text-xs text-zinc-500">
              Seller: {isSeller ? "You" : shortenAddress(listing.seller)}
            </p>
          </div>

          <p className="font-mono text-base font-bold">
            {token
              ? `${formatAmount(listing.price, token.decimals)} ${token.symbol}`
              : "Unsupported token"}
          </p>
          {token && <FiatHint token={token} amount={listing.price} />}

          {!checking && !available && (
            <p className="text-xs text-amber-700">
              Unavailable: the seller no longer owns this NFT, removed the marketplace approval, or the collection is no longer approved.
            </p>
          )}

          <p className="mt-1 text-xs font-medium text-zinc-700 underline">
            View details
          </p>
        </div>
      </Link>
    </li>
  );
}
