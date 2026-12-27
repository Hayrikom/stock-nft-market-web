import { MAX_SLIPPAGE_BPS } from "../../../../config/swap";
import { errorResponse, jsonResponse, readJsonBody } from "../../../../lib/studio/http";
import { STATE_ERROR, swapState } from "../../../../lib/swap/access";
import { ADDRESS, parsePair } from "../../../../lib/swap/input";
import { buildSwap, getRoute, KYBER_ERROR, KyberError } from "../../../../lib/swap/kyber";
import type { SwapBuild } from "../../../../lib/swap/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIN_ROOM_BPS = 5; // fiyat, ekrandaki "en az" miktara bu kadar yaklastiysa islem buyuk olasilikla basarisiz olur

// Cuzdana gonderilecek islemi hazirlar. Rota her seferinde yeniden alinir; "minOut" (kullanicinin ekranda
// gordugu en az miktar) hicbir zaman dusurulmez.
export async function POST(req: Request) {
  const body = (await readJsonBody(req)) as Record<string, unknown> | null;
  const wallet = typeof body?.wallet === "string" && ADDRESS.test(body.wallet) ? body.wallet : null;
  const state = swapState(req, wallet);
  if (state !== "on") return errorResponse(state === "region" ? 451 : 404, STATE_ERROR[state]);

  const pair = parsePair(body?.sell, body?.buy, body?.amount);
  const slippage = body?.slippageBps;
  const minOutRaw = body?.minOut;
  if (
    !pair ||
    !wallet ||
    typeof slippage !== "number" ||
    !Number.isInteger(slippage) ||
    slippage < 1 ||
    slippage > MAX_SLIPPAGE_BPS ||
    typeof minOutRaw !== "string" ||
    !/^[1-9]\d{0,77}$/.test(minOutRaw)
  ) {
    return errorResponse(400, "Invalid swap.");
  }
  const minOut = BigInt(minOutRaw);

  try {
    const route = await getRoute(pair.sell.address, pair.buy.address, pair.amount);
    const room = route.amountOut > minOut ? Number(((route.amountOut - minOut) * BigInt(10_000)) / route.amountOut) : 0;
    if (room < MIN_ROOM_BPS) return errorResponse(409, "The price moved. Check the new amount and try again.");
    const tx = await buildSwap(route, wallet, Math.min(slippage, room));
    const result: SwapBuild = { data: tx.data as `0x${string}`, value: tx.value, amountOut: route.amountOut.toString() };
    return jsonResponse(result);
  } catch (error) {
    const { status, message } = KYBER_ERROR[error instanceof KyberError ? error.reason : "unavailable"];
    return errorResponse(status, message);
  }
}
