import { KYBER_ROUTER } from "../../config/swap";

// KyberSwap Aggregator API (v1). Hesap ya da anahtar gerekmez; herkese acik sinir saniyede ~3 istek.
// Komisyon alinmaz: chargeFeeBy / feeReceiver gonderilmez.
const BASE_URL = "https://aggregator-api.kyberswap.com/base/api/v1";
const CLIENT_ID = "stoock";
const TIMEOUT_MS = 8_000;

export type KyberFailure = "no-route" | "busy" | "unavailable";
export class KyberError extends Error {
  constructor(public reason: KyberFailure) {
    super(reason);
  }
}

type RouteSummary = {
  amountIn: string;
  amountOut: string;
  amountInUsd?: string;
  amountOutUsd?: string;
  gasUsd?: string;
  route?: { exchange?: string }[][];
};
export type Route = { summary: RouteSummary; amountOut: bigint };

const NO_ROUTE = new Set([4008, 4009, 4010, 4011]);
const isUint = (v: unknown): v is string => typeof v === "string" && /^\d{1,78}$/.test(v);

async function call(path: string, init?: RequestInit): Promise<Record<string, unknown>> {
  let res: Response;
  let json: { code?: number; data?: Record<string, unknown> } | null;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: { "x-client-id": CLIENT_ID, "content-type": "application/json", accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    json = await res.json().catch(() => null);
  } catch {
    throw new KyberError("unavailable");
  }
  if (res.status === 429) throw new KyberError("busy");
  if (json?.code !== undefined && NO_ROUTE.has(json.code)) throw new KyberError("no-route");
  if (!res.ok || json?.code !== 0 || !json.data) throw new KyberError("unavailable");
  // Yonlendirici adresi bilinen adres degilse hicbir sey yapma
  if (String(json.data.routerAddress).toLowerCase() !== KYBER_ROUTER.toLowerCase()) throw new KyberError("unavailable");
  return json.data;
}

export async function getRoute(sell: string, buy: string, amount: bigint): Promise<Route> {
  const data = await call(`/routes?${new URLSearchParams({ tokenIn: sell, tokenOut: buy, amountIn: amount.toString() })}`);
  const summary = data.routeSummary as RouteSummary | undefined;
  if (!summary || !isUint(summary.amountOut) || summary.amountIn !== amount.toString()) throw new KyberError("unavailable");
  const amountOut = BigInt(summary.amountOut);
  if (amountOut === BigInt(0)) throw new KyberError("no-route");
  return { summary, amountOut };
}

export async function buildSwap(route: Route, taker: string, slippageBps: number): Promise<{ data: string; value: string }> {
  const data = await call("/route/build", {
    method: "POST",
    body: JSON.stringify({
      routeSummary: route.summary,
      sender: taker,
      recipient: taker,
      origin: taker,
      slippageTolerance: slippageBps,
      deadline: Math.floor(Date.now() / 1000) + 10 * 60,
      source: CLIENT_ID,
    }),
  });
  const calldata = data.data;
  if (typeof calldata !== "string" || !/^0x([0-9a-fA-F]{2})+$/.test(calldata)) throw new KyberError("unavailable");
  return { data: calldata, value: isUint(data.transactionValue) ? data.transactionValue : "0" };
}

export const KYBER_ERROR: Record<KyberFailure, { status: number; message: string }> = {
  "no-route": { status: 404, message: "No route found for this amount. Try a different amount." },
  busy: { status: 429, message: "Too many requests right now. Try again in a few seconds." },
  unavailable: { status: 502, message: "The swap service is unavailable right now. Try again soon." },
};
