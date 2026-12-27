import { jsonResponse } from "../../../../lib/studio/http";
import { swapState } from "../../../../lib/swap/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/swap/status?wallet=0x...  -> { state: "off" | "region" | "on" }
export async function GET(req: Request) {
  return jsonResponse({ state: swapState(req, new URL(req.url).searchParams.get("wallet")) });
}
