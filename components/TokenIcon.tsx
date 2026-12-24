"use client";

import { useState } from "react";
import type { StockTokenConfig } from "../config/chains";

// Kare token simgesi; simge yoksa ya da yuklenemezse sembolun ilk harfi.
export function TokenIcon({ token }: { token: StockTokenConfig }) {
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
