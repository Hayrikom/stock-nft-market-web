import { clearedSessionCookie, isSameOrigin } from "../../../../lib/studio/auth";
import { errorResponse, jsonResponse } from "../../../../lib/studio/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return errorResponse(403, "Invalid origin.");
  return jsonResponse({ ok: true }, 200, { "set-cookie": clearedSessionCookie() });
}
