"use client";

import { useState } from "react";
import { parseUnits } from "viem";
import { APP_ENV, networkConfig } from "../../config/chains";
import type { StockTokenConfig } from "../../config/chains";
import { quoteFor, useTokenPrices } from "../../lib/useTokenPrices";
import { Paper } from "../shell/Paper";

function ageText(ageMs: number): string {
  const minutes = Math.round(ageMs / 60000);
  if (minutes < 60) return `${Math.max(minutes, 1)} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.round(hours / 24)} days ago`;
}

function formatUsd(value: number): string {
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value < 1 ? 4 : 2,
  });
}

// Kare token simgesi; simge yoksa ya da yuklenemezse sembolun ilk harfi.
function TokenIcon({ token }: { token: StockTokenConfig }) {
  const [failed, setFailed] = useState(false);
  const box = "h-9 w-9 shrink-0 rounded-lg";
  if (!token.icon || failed) {
    return (
      <span className={`${box} flex items-center justify-center bg-zinc-800 font-mono text-sm font-bold text-white`}>
        {token.symbol.charAt(0)}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={token.icon}
      alt=""
      width={36}
      height={36}
      className={`${box} bg-white object-cover shadow-sm ring-1 ring-black/10`}
      onError={() => setFailed(true)}
    />
  );
}

// Ana sayfadaki "Stock Tokens" notu: her token icin 1 adetin referans dolar degeri.
// Fiyat yoksa ya da cok bayatsa "-" gosterir; hicbir deger uydurulmaz.
export function StockTokensPanel() {
  const { data } = useTokenPrices();
  const tokens = networkConfig.stockTokens;

  return (
    <Paper pin="yellow" className="rotate-1">
      <h2 className="font-mono text-lg font-bold">Stock Tokens</h2>
      <p className="font-hand text-xl leading-none text-zinc-700">
        reference value of 1 token
      </p>

      {tokens.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-700">
          No stock tokens are configured on this network yet.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-zinc-500/30">
          {tokens.map((token) => {
            const quote = quoteFor(
              data,
              token,
              parseUnits("1", token.decimals)
            );

            return (
              <li
                key={token.address}
                className="flex items-center justify-between gap-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <TokenIcon token={token} />
                  <div className="min-w-0">
                  <p className="flex items-center gap-2 font-mono text-sm font-bold">
                    {token.symbol}
                    {APP_ENV === "testnet" && (
                      <span className="rounded bg-black/10 px-1.5 py-0.5 text-[10px] font-normal">
                        test
                      </span>
                    )}
                  </p>
                  <p className="truncate text-xs text-zinc-600">{token.name}</p>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p className="font-mono text-sm font-bold">
                    {quote ? formatUsd(quote.usd) : "-"}
                  </p>
                  <p className="text-[11px] text-zinc-600">
                    {quote
                      ? quote.referenceSymbol
                        ? `priced like ${quote.referenceSymbol}`
                        : `updated ${ageText(quote.ageMs)}`
                      : "no reference value"}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-3 text-[11px] leading-snug text-zinc-600">
        Reference values only. They are not live market prices and not
        investment advice.
      </p>
    </Paper>
  );
}
