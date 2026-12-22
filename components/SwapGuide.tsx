"use client";

import { useState } from "react";
import { APP_ENV } from "../config/chains";
import { MAINNET_SITE_URL } from "../config/links";
import { lookFor, swayFor } from "../lib/look";
import { SwapMargins, SwapNoteDoodle } from "./shell/PageDoodles";
import { Paper } from "./shell/Paper";

// Swap sayfasi: Stoock kendisi takas yapmaz. Coinbase hisse tokenlarini destekleyen
// takas platformlarini polaroid kartlar halinde listeler; kart yeni sekmede platformu acar.
type Venue = {
  name: string;
  href: string;
  domain: string; // logo (site simgesi) icin
  bg: string; // gorsel alaninin rengi
};

const VENUES: Venue[] = [
  { name: "Aerodrome", href: "https://aerodrome.finance/swap", domain: "aerodrome.finance", bg: "#0433ff" },
  { name: "1inch", href: "https://app.1inch.io/", domain: "1inch.io", bg: "#0e1b2b" },
  { name: "0x · Matcha", href: "https://matcha.xyz/", domain: "matcha.xyz", bg: "#1f2a1f" },
  { name: "KyberSwap", href: "https://kyberswap.com/swap/base", domain: "kyberswap.com", bg: "#0f3d33" },
  { name: "CoW Swap", href: "https://swap.cow.fi/#/8453/swap", domain: "swap.cow.fi", bg: "#052b65" },
];

function VenueLogo({ venue }: { venue: Venue }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return <span className="font-mono text-2xl font-bold text-white">{venue.name.slice(0, 2)}</span>;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://www.google.com/s2/favicons?domain=${venue.domain}&sz=128`}
      alt={`${venue.name} logo`}
      width={64}
      height={64}
      className="h-16 w-16 rounded-xl bg-white object-contain p-1.5 shadow"
      onError={() => setFailed(true)}
    />
  );
}

export function SwapGuide() {
  const testnet = APP_ENV !== "mainnet";

  return (
    <div className="relative mx-auto flex w-full max-w-5xl flex-col gap-8 pt-2">
      <SwapMargins />
      <SwapNoteDoodle />
      <Paper pin="yellow" className="max-w-md -rotate-1">
        <h1 className="font-mono text-lg font-bold">Swap</h1>
        <p className="text-xs text-zinc-600">
          {testnet
            ? "These exchanges trade real tokenized stocks on Base mainnet."
            : "Get tokenized stocks on these exchanges, then mint and trade on Stoock."}
        </p>
      </Paper>

      <ul className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
        {VENUES.map((v, index) => {
          const look = lookFor(BigInt(index));
          const sway = swayFor(index);
          return (
            <li
              key={v.name}
              className={`pin ${look.pin} relative bg-[#fdfcf8] shadow-[0_8px_18px_rgba(15,35,65,0.32)] transition-transform hover:rotate-0 ${look.tilt} ${sway.className}`}
              style={sway.style}
            >
              <a href={v.href} target="_blank" rel="noopener noreferrer" className="block p-2.5 pb-3">
                <div className="flex aspect-square items-center justify-center" style={{ backgroundColor: v.bg }}>
                  <VenueLogo venue={v} />
                </div>
                <p className="mt-2.5 truncate px-0.5 font-mono text-sm font-bold">{v.name}</p>
              </a>
            </li>
          );
        })}
      </ul>

      <Paper className="rotate-1">
        <ul className="flex list-disc flex-col gap-1.5 pl-4 text-xs text-zinc-700">
          <li>
            Swaps happen on these third-party exchanges, not on Stoock. Before
            you confirm, check that the token address matches the one on{" "}
            <a href="https://www.base.org/stocks" target="_blank" rel="noopener noreferrer" className="underline">
              base.org/stocks
            </a>
            .
          </li>
          <li>
            Coinbase Tokenized Stocks are not available to U.S. persons or in
            other restricted jurisdictions. Check the issuer&apos;s prospectus
            and your local laws first.
          </li>
          <li>
            Stoock is not affiliated with these exchanges and does not receive
            any fee from them. Nothing here is investment advice.
          </li>
          {testnet && (
            <li>
              This is the testnet site. The live marketplace is at{" "}
              <a href={MAINNET_SITE_URL} className="underline">
                {new URL(MAINNET_SITE_URL).host}
              </a>
              .
            </li>
          )}
        </ul>
      </Paper>
    </div>
  );
}
