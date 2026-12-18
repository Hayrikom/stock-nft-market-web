import { getSql } from "../../../../../lib/studio/db";
import { errorResponse, jsonResponse } from "../../../../../lib/studio/http";
import { getApprovedByCollection } from "../../../../../lib/studio/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Onaylanmis bir Studio koleksiyonunun herkese acik bilgisi (gorsel ve aciklama). Gizli bir sey donmez.
export async function GET(_req: Request, ctx: { params: Promise<{ address: string }> }) {
  const { address } = await ctx.params;
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) return errorResponse(400, "Invalid address.");
  try {
    const app = await getApprovedByCollection(getSql(), address.toLowerCase());
    if (!app) return errorResponse(404, "Not found.");
    return jsonResponse(
      {
        name: app.name,
        description: app.description,
        imageUrl: app.imageUrl,
        kind: app.kind,
        // Faz adlari sadece veritabaninda (kontrat sadece numara bilir)
        phaseNames: app.phases ? app.phases.map((p) => p.name) : [],
      },
      200,
      { "cache-control": "public, max-age=60" }
    );
  } catch {
    return errorResponse(503, "Service unavailable.");
  }
}
