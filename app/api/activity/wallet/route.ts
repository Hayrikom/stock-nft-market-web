import { syncAfterResponse } from "../../../../lib/activity/schedule";
import { ensureTables, isMissingTable, listWalletActivity } from "../../../../lib/activity/store";
import { WALLET_FILTERS, type WalletFilter, type WalletResponse } from "../../../../lib/activity/types";
import { getSql } from "../../../../lib/studio/db";
import { errorResponse, jsonResponse } from "../../../../lib/studio/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Bir cuzdanin Stoock islemleri (hepsi zincirde herkese acik bilgiler).
// GET /api/activity/wallet?address=0x...&filter=sales&limit=20
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const address = params.get("address")?.toLowerCase() ?? "";
  const filter = params.get("filter") ?? "all";
  const limit = Math.min(Math.max(Math.floor(Number(params.get("limit"))) || 20, 1), 200);
  if (!/^0x[0-9a-f]{40}$/.test(address)) return errorResponse(400, "Invalid address.");
  if (!Object.hasOwn(WALLET_FILTERS, filter)) return errorResponse(400, "Invalid filter.");
  const kinds = WALLET_FILTERS[filter as WalletFilter];

  try {
    const sql = getSql();
    const read = () => listWalletActivity(sql, address, kinds, limit + 1);
    const rows = await read().catch(async (error) => {
      if (!isMissingTable(error)) throw error;
      await ensureTables(sql);
      return read();
    });
    syncAfterResponse(sql);
    const body: WalletResponse = { items: rows.slice(0, limit), more: rows.length > limit };
    return jsonResponse(body, 200, { "cache-control": "public, max-age=0, s-maxage=10" });
  } catch {
    return errorResponse(503, "Service unavailable.");
  }
}
