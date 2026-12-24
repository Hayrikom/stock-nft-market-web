"use client";

import Link from "next/link";
import { useConnection } from "wagmi";
import { findStockToken } from "../config/chains";
import { formatAmount, shortenAddress } from "../lib/format";
import { gradientFor, lookFor } from "../lib/look";
import type { Listing } from "../lib/useActiveListings";
import { quoteFor, useTokenPrices } from "../lib/useTokenPrices";
import { UsdPrice } from "./FiatHint";
import { Paper } from "./shell/Paper";
import { TokenImage } from "./studio/TokenImage";

// Koleksiyondaki satilik NFT'ler: en ucuz once, her kartta "Buy" dugmesi.
// Dugme NFT sayfasini acar; onay ve satin alma orada yapilir. Dugmeli kartlar bilerek sallanmaz.
export function ForSaleGrid({
  listings,
  loading,
  onMint,
}: {
  listings: Listing[];
  loading: boolean;
  onMint: (() => void) | null; // ilan yoksa mint sekmesine yonlendirmek icin
}) {
  const viewer = useConnection().address?.toLowerCase();
  const prices = useTokenPrices();

  if (loading) return <p className="text-sm text-white/90">Loading...</p>;

  if (listings.length === 0) {
    return (
      <Paper pin="blue" className="max-w-md rotate-1">
        <p className="text-sm text-zinc-700">
          Nobody is selling an NFT from this collection right now.
          {onMint && (
            <>
              {" "}
              <button type="button" className="font-medium underline" onClick={onMint}>
                Mint a new one
              </button>
              .
            </>
          )}
        </p>
      </Paper>
    );
  }

  // Farkli tokenlar dolar referansiyla kiyaslanir; referansi olmayanlar sonda, kendi aralarinda fiyata gore.
  const usdOf = (l: Listing): number | null => {
    const token = findStockToken(l.paymentToken);
    return token ? (quoteFor(prices.data, token, l.price)?.usd ?? null) : null;
  };
  const rows = listings
    .map((listing) => ({ listing, usd: usdOf(listing) }))
    .sort((a, b) => {
      if (a.usd !== null && b.usd !== null && a.usd !== b.usd) return a.usd - b.usd;
      if ((a.usd === null) !== (b.usd === null)) return a.usd === null ? 1 : -1;
      return a.listing.price < b.listing.price ? -1 : a.listing.price > b.listing.price ? 1 : 0;
    });

  return (
    <ul className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
      {rows.map(({ listing: l }, index) => {
        const look = lookFor(BigInt(index));
        const token = findStockToken(l.paymentToken);
        const mine = viewer === l.seller.toLowerCase();
        return (
          <li
            key={l.id.toString()}
            className={`pin ${look.pin} relative bg-[#fdfcf8] shadow-[0_8px_18px_rgba(15,35,65,0.32)] transition-transform hover:rotate-0 ${look.tilt}`}
          >
            <Link href={`/nft/${l.nftContract}/${l.tokenId.toString()}`} className="group block p-2.5">
              <TokenImage
                address={l.nftContract}
                tokenId={l.tokenId}
                alt={`#${l.tokenId.toString()}`}
                className="aspect-square w-full object-cover"
                fallback={
                  <div
                    className={`flex aspect-square items-center justify-center bg-gradient-to-br text-xl font-semibold text-white ${gradientFor(l.tokenId)}`}
                  >
                    #{l.tokenId.toString()}
                  </div>
                }
              />
              <div className="mt-2.5 flex items-baseline justify-between gap-2 px-0.5">
                <span className="font-mono text-sm font-bold">#{l.tokenId.toString()}</span>
                <span className="truncate text-[11px] text-zinc-600">{mine ? "Your listing" : `by ${shortenAddress(l.seller)}`}</span>
              </div>
              <p className="mt-1 truncate px-0.5 font-mono text-sm font-bold">
                {token ? `${formatAmount(l.price, token.decimals)} ${token.symbol}` : "Unsupported token"}
              </p>
              <UsdPrice token={token} amount={l.price} className="px-0.5 text-[11px] text-zinc-600" />
              <span
                className={`mt-2.5 block rounded-lg px-3 py-2 text-center text-sm font-medium ${
                  mine ? "border border-zinc-400 group-hover:bg-black/5" : "bg-zinc-900 text-white group-hover:bg-zinc-700"
                }`}
              >
                {mine ? "Manage" : "Buy"}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
