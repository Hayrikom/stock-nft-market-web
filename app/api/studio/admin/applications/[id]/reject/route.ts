import { getSessionAddress, isAdminAddress, isSameOrigin } from "../../../../../../../lib/studio/auth";
import { getSql } from "../../../../../../../lib/studio/db";
import { errorResponse, jsonResponse, readJsonBody } from "../../../../../../../lib/studio/http";
import { rejectApplication } from "../../../../../../../lib/studio/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Yonetici: bekleyen bir basvuruyu nedeniyle birlikte reddeder.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return errorResponse(403, "Invalid origin.");

  const address = await getSessionAddress(req);
  if (!address) return errorResponse(401, "Sign in required.");
  if (!isAdminAddress(address)) return errorResponse(403, "Admin only.");

  const { id } = await ctx.params;
  if (!UUID.test(id)) return errorResponse(400, "Invalid application id.");

  const body = (await readJsonBody(req)) as { reason?: unknown } | null;
  const reason = body && typeof body.reason === "string" ? body.reason.trim() : "";
  if (reason.length < 1 || reason.length > 500) {
    return errorResponse(400, "Reason must be 1 to 500 characters.");
  }

  try {
    const application = await rejectApplication(getSql(), id, reason);
    if (!application) return errorResponse(409, "Application not found or already decided.");
    return jsonResponse({ application });
  } catch {
    return errorResponse(503, "Service unavailable.");
  }
}
