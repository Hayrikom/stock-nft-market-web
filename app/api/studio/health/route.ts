import { getSql } from "../../../../lib/studio/db";
import { jsonResponse } from "../../../../lib/studio/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Veritabani baglantisi calisiyor mu? Tarayicida /api/studio/health adresini acarak kontrol edilir.
export async function GET() {
  try {
    const sql = getSql();
    await sql`select 1 as ok`;
    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ ok: false }, 503);
  }
}
