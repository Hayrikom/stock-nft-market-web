"use client";

import Link from "next/link";
import type { Address } from "viem";
import { useReadContract } from "wagmi";
import { nftAbi } from "../config/abis";
import { findStockToken } from "../config/chains";
import { formatAmount } from "../lib/format";
import { gradientFor, lookFor, swayFor } from "../lib/look";
import type { Listing } from "../lib/useActiveListings";
import { UsdPrice } from "./FiatHint";
import { CollectionImage } from "./studio/CollectionImage";

// Pazar yerindeki koleksiyon karti: gorsel, koleksiyon adi ve taban fiyat (floor).
// Tiklayinca koleksiyon sayfasi acilir; orada tek tek ilanlar ve satin alma var.
export function CollectionCard({
  collection,
  floor,
  index,
}: {
  collection: Address;
  floor: Listing;
  index: number;
}) {
  const name = useReadContract({
    address: collection,
    abi: nftAbi,
    functionName: "name",
  });
  const token = findStockToken(floor.paymentToken);
  const look = lookFor(BigInt(index));
  const sway = swayFor(index);
  const title = name.data ?? "Collection";

  return (
    <li
      className={`pin ${look.pin} relative bg-[#fdfcf8] shadow-[0_8px_18px_rgba(15,35,65,0.32)] transition-transform hover:rotate-0 ${look.tilt} ${sway.className}`}
      style={sway.style}
    >
      <Link href={`/collection/${collection}`} className="block p-2.5 pb-3">
        <CollectionImage
          address={collection}
          alt={title}
          className="aspect-square w-full object-cover"
          fallback={
            <div
              className={`flex aspect-square items-center justify-center bg-gradient-to-br text-xl font-semibold text-white ${gradientFor(
                BigInt(index)
              )}`}
            >
              {title.slice(0, 2).toUpperCase()}
            </div>
          }
        />

        <p className="mt-2.5 truncate px-0.5 font-mono text-sm font-bold">{title}</p>
        <div className="mt-1 flex items-center justify-between gap-2 px-0.5 text-[11px]">
          <span className="inline-flex items-center gap-1.5 uppercase tracking-wide text-zinc-600">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Floor
          </span>
          <span className="truncate font-mono font-bold text-zinc-900">
            {token ? `${formatAmount(floor.price, token.decimals)} ${token.symbol}` : "-"}
          </span>
        </div>
        <UsdPrice token={token} amount={floor.price} className="px-0.5 text-right text-[11px] text-zinc-600" />
      </Link>
    </li>
  );
}
