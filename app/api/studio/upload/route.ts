import { getSessionAddress, isSameOrigin } from "../../../../lib/studio/auth";
import { getSql } from "../../../../lib/studio/db";
import { errorResponse, jsonResponse } from "../../../../lib/studio/http";
import { IMAGE_MAX_BYTES, UPLOADS_PER_HOUR, detectImageType } from "../../../../lib/studio/ipfs";
import { pinImage } from "../../../../lib/studio/pinata";
import { countRecentUploads, recordUpload } from "../../../../lib/studio/repo";
import { networkConfig } from "../../../../config/chains";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Basvuru gorselini yukler. Giris sart; sayi ve boyut sinirli; tur dosyanin icinden dogrulanir.
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return errorResponse(403, "Invalid origin.");
  // Fabrika bu agda henuz kurulmadiysa (or. mainnet acilisindan once) Studio basvuru kabul etmez.
  if (!networkConfig.studioFactory) return errorResponse(503, "The Studio is not open on this network yet.");

  const address = await getSessionAddress(req);
  if (!address) return errorResponse(401, "Sign in required.");

  // Govdeyi okumadan once boyutu kontrol et (form alanlari icin kucuk bir pay birakilir)
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (!Number.isFinite(declared) || declared <= 0 || declared > IMAGE_MAX_BYTES + 10_000) {
    return errorResponse(413, "Image must be 2 MB or smaller.");
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await req.formData()).get("file");
  } catch {
    return errorResponse(400, "Invalid request.");
  }
  if (!(file instanceof Blob)) return errorResponse(400, "Choose an image file.");
  if (file.size === 0 || file.size > IMAGE_MAX_BYTES) return errorResponse(413, "Image must be 2 MB or smaller.");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectImageType(bytes);
  if (!type) return errorResponse(415, "Only PNG, JPG or GIF images are allowed.");

  try {
    const sql = getSql();
    if ((await countRecentUploads(sql, address)) >= UPLOADS_PER_HOUR) {
      return errorResponse(429, "Too many uploads. Please try again in an hour.");
    }
    let imageUrl: string;
    try {
      imageUrl = await pinImage(bytes, type);
    } catch {
      return errorResponse(502, "Image storage is unavailable right now. Please try again.");
    }
    await recordUpload(sql, address, imageUrl);
    return jsonResponse({ imageUrl }, 201);
  } catch {
    return errorResponse(503, "Service unavailable.");
  }
}
