import { getSessionAddress, isSameOrigin } from "../../../../lib/studio/auth";
import { MAX_LIST_BODY_BYTES, MAX_PENDING_PER_CREATOR } from "../../../../lib/studio/config";
import { getSql } from "../../../../lib/studio/db";
import { errorResponse, jsonResponse, readJsonBody } from "../../../../lib/studio/http";
import { createApplication, hasUpload, listApplicationsByCreator, saveAllowlist } from "../../../../lib/studio/repo";
import { validateApplicationInput } from "../../../../lib/studio/validation";
import { networkConfig, phasesEnabled } from "../../../../config/chains";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Giris yapan kullanicinin kendi basvurulari
export async function GET(req: Request) {
  const address = await getSessionAddress(req);
  if (!address) return errorResponse(401, "Sign in required.");
  try {
    return jsonResponse({ applications: await listApplicationsByCreator(getSql(), address) });
  } catch {
    return errorResponse(503, "Service unavailable.");
  }
}

// Yeni basvuru. Yaratici adresi istekten degil, imzayla dogrulanmis oturumdan alinir.
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return errorResponse(403, "Invalid origin.");
  // Fabrika bu agda henuz kurulmadiysa (or. mainnet acilisindan once) Studio basvuru kabul etmez.
  if (!networkConfig.studioFactory) return errorResponse(503, "The Studio is not open on this network yet.");

  const address = await getSessionAddress(req);
  if (!address) return errorResponse(401, "Sign in required.");

  // Fazli fabrikalar kuruluysa yeni basvurular fazlidir (izin listeleri yuzunden govde buyuk olabilir).
  const phased = phasesEnabled();
  const body = await readJsonBody(req, phased ? MAX_LIST_BODY_BYTES : undefined);
  if (body === null) return errorResponse(400, "Invalid request (too large or not valid).");

  const result = validateApplicationInput(body, { phased });
  if (!result.ok) return jsonResponse({ error: "Invalid application.", details: result.errors }, 400);
  if (!phased && result.value.kind === "drop" && !networkConfig.dropFactory) {
    return errorResponse(503, "Unique-NFT collections are not open on this network yet.");
  }

  try {
    // Gorsel, bu cuzdanin Studio uzerinden yukledigi bir gorsel olmali (baskasinin ya da rastgele bir adres olmasin)
    if (!(await hasUpload(getSql(), address, result.value.imageUrl))) {
      return jsonResponse({ error: "Invalid application.", details: ["Upload an image for the collection."] }, 400);
    }
    // Izin listeleri (kokleri sunucuda hesaplandi). Ayni liste zaten kayitliysa tekrar yazilmaz.
    for (const list of result.value.allowlists) {
      await saveAllowlist(getSql(), list.root, list.addresses, address);
    }
    const application = await createApplication(getSql(), address, result.value);
    if (!application) {
      return errorResponse(
        429,
        `You already have ${MAX_PENDING_PER_CREATOR} pending applications. Wait for a decision first.`
      );
    }
    return jsonResponse({ application }, 201);
  } catch {
    return errorResponse(503, "Service unavailable.");
  }
}
