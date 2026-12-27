import { APP_ENV } from "../../config/chains";
import { BLOCKED_COUNTRIES, BLOCKED_REGIONS } from "../../config/swap";

export type SwapState = "off" | "region" | "on";

// Bu istek icin takas acik mi? Sunucuda karar verilir; tum takas uclari ayni kontrolden gecer.
// (preview'daki cuzdan adresi tarayicidan gelir, kanitlanmaz: gizlilik degil, sadece deneme amaclidir.)
export function swapState(req: Request, wallet: string | null): SwapState {
  if (APP_ENV !== "mainnet") return "off";
  const mode = process.env.SWAP_MODE?.trim().toLowerCase();
  if (mode === "preview") {
    const allowed = (process.env.SWAP_PREVIEW_WALLETS ?? "").toLowerCase().split(/[\s,]+/).filter(Boolean);
    if (!wallet || !allowed.includes(wallet.toLowerCase())) return "off";
  } else if (mode !== "on") {
    return "off";
  }

  // Ulke bilgisini Vercel ekler. Vercel'de bilgi yoksa guvenli taraf: kapali.
  const country = req.headers.get("x-vercel-ip-country")?.toUpperCase();
  const region = req.headers.get("x-vercel-ip-country-region")?.toUpperCase();
  if (!country) return process.env.VERCEL ? "region" : "on";
  if (BLOCKED_COUNTRIES.has(country) || BLOCKED_REGIONS.has(`${country}-${region}`)) return "region";
  return "on";
}

export const STATE_ERROR: Record<Exclude<SwapState, "on">, string> = {
  off: "Swaps are not available.",
  region: "Swaps are not available in your region.",
};
