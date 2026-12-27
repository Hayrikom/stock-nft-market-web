import { errorResponse, jsonResponse } from "../../../../lib/studio/http";
import { STATE_ERROR, swapState } from "../../../../lib/swap/access";
import { parsePair } from "../../../../lib/swap/input";
import { getRoute, KYBER_ERROR, KyberError } from "../../../../lib/swap/kyber";
import type { SwapQuote } from "../../../../lib/swap/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Ayni cift ve tutar 5 saniye icinde tekrar sorulursa KyberSwap'a gidilmez (istek siniri dusuk).
const CACHE_MS = 5_000;
const cache = new Map<string, { at: number; quote: SwapQuote }>();

const usd = (v: string | undefined) => {
  const n = Number(v);
  return v && Number.isFinite(n) && n > 0 ? n : null;
};

// GET /api/swap/quote?sell=0x..&buy=0x..&amount=1000&wallet=0x..
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const state = swapState(req, params.get("wallet"));
  if (state !== "on") return errorResponse(state === "region" ? 451 : 404, STATE_ERROR[state]);
  const pair = parsePair(params.get("sell"), params.get("buy"), params.get("amount"));
  if (!pair) return errorResponse(400, "Invalid swap.");

  const key = `${pair.sell.symbol}-${pair.buy.symbol}-${pair.amount}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return jsonResponse(hit.quote);

  try {
    const { summary, amountOut } = await getRoute(pair.sell.address, pair.buy.address, pair.amount);
    const venues = (summary.route ?? []).flat().map((h) => h.exchange).filter((e): e is string => typeof e === "string");
    const quote: SwapQuote = {
      amountOut: amountOut.toString(),
      inUsd: usd(summary.amountInUsd),
      outUsd: usd(summary.amountOutUsd),
      gasUsd: usd(summary.gasUsd),
      venues: [...new Set(venues)].slice(0, 6),
    };
    if (cache.size > 200) cache.clear();
    cache.set(key, { at: Date.now(), quote });
    return jsonResponse(quote);
  } catch (error) {
    const { status, message } = KYBER_ERROR[error instanceof KyberError ? error.reason : "unavailable"];
    return errorResponse(status, message);
  }
}
