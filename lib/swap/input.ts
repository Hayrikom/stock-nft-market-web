import { findSwapToken } from "../../config/swap";
import type { StockTokenConfig } from "../../config/chains";

export const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

// Takas edilecek cift ve tutar: sadece sitenin listesindeki tokenlar.
export function parsePair(
  sell: unknown,
  buy: unknown,
  amount: unknown
): { sell: StockTokenConfig; buy: StockTokenConfig; amount: bigint } | null {
  if (typeof sell !== "string" || typeof buy !== "string" || typeof amount !== "string") return null;
  const s = findSwapToken(sell);
  const b = findSwapToken(buy);
  if (!s || !b || s === b || !/^[1-9]\d{0,29}$/.test(amount)) return null;
  return { sell: s, buy: b, amount: BigInt(amount) };
}
