import { after } from "next/server";
import { networkConfig } from "../../../config/chains";
import { ensureTables, isMissingTable, listActivity, salesTotals, syncStatus } from "../../../lib/activity/store";
import { syncActivity, type ActivityClient } from "../../../lib/activity/sync";
import type { ActivityResponse } from "../../../lib/activity/types";
import { getPublicClient } from "../../../lib/studio/chain";
import { getSql, type Sql } from "../../../lib/studio/db";
import { errorResponse, jsonResponse } from "../../../lib/studio/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Son satislar ve mintler. Yanit veritabanindan hemen doner; yanittan SONRA, son tarama 1 dakikadan
// eskiyse zincirdeki yeni islemler toplanir (bir sonraki istekte gorunur).
// GET /api/activity?collection=0x...&token=12&limit=20
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const collection = params.get("collection")?.toLowerCase() ?? null;
  const tokenId = params.get("token");
  const limit = Math.min(Math.max(Number(params.get("limit")) || 10, 1), 50);
  if (collection !== null && !/^0x[0-9a-f]{40}$/.test(collection)) return errorResponse(400, "Invalid collection.");
  if (tokenId !== null && (collection === null || !/^\d{1,78}$/.test(tokenId))) return errorResponse(400, "Invalid token.");

  try {
    const sql = getSql();
    const body = await read(sql, { collection, tokenId, limit }).catch(async (error) => {
      if (!isMissingTable(error)) throw error;
      await ensureTables(sql); // ilk kullanim
      return read(sql, { collection, tokenId, limit });
    });

    const marketplace = networkConfig.marketplace;
    if (marketplace) {
      after(async () => {
        try {
          await syncActivity(
            sql,
            getPublicClient() as unknown as ActivityClient,
            marketplace,
            networkConfig.demoNft ? [networkConfig.demoNft] : []
          );
        } catch {
          console.error("activity sync failed");
        }
      });
    }
    return jsonResponse(body, 200, { "cache-control": "public, max-age=0, s-maxage=10" });
  } catch {
    return errorResponse(503, "Service unavailable.");
  }
}

async function read(
  sql: Sql,
  filter: { collection: string | null; tokenId: string | null; limit: number }
): Promise<ActivityResponse> {
  const [items, totals, status] = await Promise.all([
    listActivity(sql, filter),
    filter.collection && !filter.tokenId ? salesTotals(sql, filter.collection) : Promise.resolve([]),
    syncStatus(sql),
  ]);
  return { items, totals, status };
}
