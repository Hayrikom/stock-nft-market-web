import { formatUnits } from "viem";

export function shortenAddress(address: string): string {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

// Ham sayiyi okunabilir hale getirir: 500000000000000000 (18 basamak) -> "0.5"
// En fazla 8 ondalik gosterir (gercek tokenize hisseler 8 basamakli).
export function formatAmount(value: bigint, decimals: number): string {
  const [whole, fraction = ""] = formatUnits(value, decimals).split(".");
  const trimmed = fraction.slice(0, 8).replace(/0+$/, "");
  return trimmed ? `${whole}.${trimmed}` : whole;
}