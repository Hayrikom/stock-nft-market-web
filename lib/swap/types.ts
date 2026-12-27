export type SwapQuote = {
  amountOut: string;
  inUsd: number | null;
  outUsd: number | null;
  gasUsd: number | null;
  venues: string[];
};
export type SwapBuild = { data: `0x${string}`; value: string; amountOut: string };
