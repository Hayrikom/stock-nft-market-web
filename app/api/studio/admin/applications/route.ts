import { getSessionAddress, isAdminAddress } from "../../../../../lib/studio/auth";
import { getSql } from "../../../../../lib/studio/db";
import { errorResponse, jsonResponse } from "../../../../../lib/studio/http";
import { listApplications } from "../../../../../lib/studio/repo";
import type { ApplicationStatus } from "../../../../../lib/studio/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUSES = ["pending", "approved", "rejected"] as const;

// Yonetici: tum basvurular (varsayilan olarak bekleyenler). Sadece STUDIO_ADMIN_ADDRESS giris yapabilir.
export async function GET(req: Request) {
  const address = await getSessionAddress(req);
  if (!address) return errorResponse(401, "Sign in required.");
  if (!isAdminAddress(address)) return errorResponse(403, "Admin only.");

  const param = new URL(req.url).searchParams.get("status") ?? "pending";
  let status: ApplicationStatus | null;
  if (param === "all") status = null;
  else if ((STATUSES as readonly string[]).includes(param)) status = param as ApplicationStatus;
  else return errorResponse(400, "Invalid status.");

  try {
    return jsonResponse({ applications: await listApplications(getSql(), status) });
  } catch {
    return errorResponse(503, "Service unavailable.");
  }
}
