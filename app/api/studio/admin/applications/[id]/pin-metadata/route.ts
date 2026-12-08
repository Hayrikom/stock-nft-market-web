import { getSessionAddress, isAdminAddress, isSameOrigin } from "../../../../../../../lib/studio/auth";
import { getSql } from "../../../../../../../lib/studio/db";
import { errorResponse, jsonResponse } from "../../../../../../../lib/studio/http";
import { isIpfsUri } from "../../../../../../../lib/studio/ipfs";
import { pinJson } from "../../../../../../../lib/studio/pinata";
import { getApplication, setMetadataUriOnce } from "../../../../../../../lib/studio/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Yonetici bir basvuruyu onaylamadan once NFT metadata JSON'unu IPFS'e sabitler. Donen "ipfs://..." adresi
// koleksiyonun tokenURI'si olur. Ayni basvuru icin hep ayni adres doner (ilk kayit degismez).
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return errorResponse(403, "Invalid origin.");

  const address = await getSessionAddress(req);
  if (!address) return errorResponse(401, "Sign in required.");
  if (!isAdminAddress(address)) return errorResponse(403, "Admin only.");

  const { id } = await ctx.params;
  if (!UUID.test(id)) return errorResponse(400, "Invalid application id.");

  try {
    const sql = getSql();
    const application = await getApplication(sql, id);
    if (!application) return errorResponse(404, "Application not found.");
    if (application.status !== "pending") return errorResponse(409, "Application is not pending.");
    if (!isIpfsUri(application.imageUrl)) return errorResponse(400, "This application has no image.");

    if (application.metadataUri) return jsonResponse({ metadataUri: application.metadataUri });

    let uri: string;
    try {
      uri = await pinJson(
        {
          name: application.name,
          description: application.description,
          image: application.imageUrl,
          attributes: [],
        },
        `studio-metadata-${application.symbol}.json`
      );
    } catch {
      return errorResponse(502, "Storage is unavailable right now. Please try again.");
    }

    const saved = await setMetadataUriOnce(sql, id, uri);
    if (!saved || !saved.metadataUri) return errorResponse(409, "Application was already decided.");
    return jsonResponse({ metadataUri: saved.metadataUri });
  } catch {
    return errorResponse(503, "Service unavailable.");
  }
}
