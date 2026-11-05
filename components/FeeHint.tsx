"use client";

import { findStockToken } from "../config/chains";
import { formatAmount } from "../lib/format";
import type { Listing } from "../lib/useActiveListings";

// Ilanin platform ucretini gosterir. Oran, NFT listelendigi anda kontrat tarafindan kaydedilir.
export function FeeHint({ listing }: { listing: Listing }) {
  const token = findStockToken(listing.paymentToken);
  const percent = Number(listing.feeBps) / 100;
  const feeAmount = (listing.price * listing.feeBps) / BigInt(10000);

  if (listing.feeBps === BigInt(0)) {
    return (
      <p className="text-xs text-zinc-600">
        Marketplace fee: 0%. The rate is fixed when an NFT is listed.
      </p>
    );
  }

  return (
    <p className="text-xs text-zinc-600">
      Marketplace fee: {percent}%
      {token
        ? ` (${formatAmount(feeAmount, token.decimals)} ${token.symbol})`
        : ""}
      . The rate is fixed when an NFT is listed.
    </p>
  );
}
