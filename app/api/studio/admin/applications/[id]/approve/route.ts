import { getSessionAddress, isAdminAddress, isSameOrigin } from "../../../../../../../lib/studio/auth";
import {
  getPublicClient,
  verifyCreationTx,
  verifyDropCreationTx,
  verifyPhasedCreationTx,
} from "../../../../../../../lib/studio/chain";
import { getSql } from "../../../../../../../lib/studio/db";
import { errorResponse, jsonResponse, readJsonBody } from "../../../../../../../lib/studio/http";
import { getApplication, markApproved } from "../../../../../../../lib/studio/repo";
import { networkConfig } from "../../../../../../../config/chains";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Yonetici, fabrikadan koleksiyonu olusturdu ve islem numarasini (txHash) gonderiyor.
// Sunucu islemi zincirden dogrular; basvuruyla birebir eslesiyorsa basvuruyu "Approved" yapar.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return errorResponse(403, "Invalid origin.");

  const address = await getSessionAddress(req);
  if (!address) return errorResponse(401, "Sign in required.");
  if (!isAdminAddress(address)) return errorResponse(403, "Admin only.");

  const { id } = await ctx.params;
  if (!UUID.test(id)) return errorResponse(400, "Invalid application id.");

  const body = (await readJsonBody(req)) as { txHash?: unknown } | null;
  const txHash = body && typeof body.txHash === "string" ? body.txHash : "";
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) return errorResponse(400, "Invalid transaction hash.");

  try {
    const sql = getSql();
    const application = await getApplication(sql, id);
    if (!application) return errorResponse(404, "Application not found.");
    if (application.status !== "pending") return errorResponse(409, "Application is not pending.");

    // Basvurunun turune gore dogru fabrika ve dogru olay kontrol edilir.
    const isDrop = application.kind === "drop";
    const phased = application.phases !== null;
    const factory = phased
      ? isDrop
        ? networkConfig.phasedDropFactory
        : networkConfig.phasedEditionFactory
      : isDrop
        ? networkConfig.dropFactory
        : networkConfig.studioFactory;
    if (!factory) return errorResponse(503, "The Studio factory is not deployed on this network.");

    const check = phased
      ? await verifyPhasedCreationTx(getPublicClient(), application, txHash, factory)
      : isDrop
        ? await verifyDropCreationTx(getPublicClient(), application, txHash, factory)
        : await verifyCreationTx(getPublicClient(), application, txHash, factory);
    if (!check.ok) return errorResponse(check.status, check.error);

    try {
      const updated = await markApproved(sql, id, check.collection);
      if (!updated) return errorResponse(409, "Application was already decided.");
      return jsonResponse({ application: updated });
    } catch (error) {
      if ((error as { code?: string }).code === "23505") {
        return errorResponse(409, "This collection is already linked to another application.");
      }
      throw error;
    }
  } catch {
    return errorResponse(503, "Service unavailable.");
  }
}
