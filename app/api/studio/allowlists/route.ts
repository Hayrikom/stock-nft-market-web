import { getSessionAddress, isSameOrigin } from "../../../../lib/studio/auth";
import { ALLOWLISTS_PER_HOUR, MAX_LIST_BODY_BYTES } from "../../../../lib/studio/config";
import { getSql } from "../../../../lib/studio/db";
import { errorResponse, jsonResponse, readJsonBody } from "../../../../lib/studio/http";
import { MAX_ALLOWLIST_SIZE, allowlistRoot, parseAllowlistText } from "../../../../lib/studio/merkle";
import { countRecentAllowlists, saveAllowlist } from "../../../../lib/studio/repo";
import { phasesEnabled } from "../../../../config/chains";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Yaratici, baslamamis bir fazin izin listesini degistirirken yeni listeyi buraya kaydeder.
// Kok SUNUCUDA hesaplanir ve doner; yaratici bu koku kontrata (updatePhase) yazar.
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return errorResponse(403, "Invalid origin.");
  if (!phasesEnabled()) return errorResponse(503, "Mint phases are not open on this network yet.");

  const address = await getSessionAddress(req);
  if (!address) return errorResponse(401, "Sign in required.");

  const body = (await readJsonBody(req, MAX_LIST_BODY_BYTES)) as { allowlist?: unknown } | null;
  if (!body || typeof body.allowlist !== "string") return errorResponse(400, "Invalid request.");

  const parsed = parseAllowlistText(body.allowlist);
  if (parsed.invalid.length > 0) {
    return jsonResponse({ error: "Invalid list.", details: [`Not wallet addresses: ${parsed.invalid.slice(0, 3).join(", ")}`] }, 400);
  }
  if (parsed.addresses.length === 0) return errorResponse(400, "The list is empty.");
  if (parsed.addresses.length > MAX_ALLOWLIST_SIZE) {
    return errorResponse(400, `At most ${MAX_ALLOWLIST_SIZE.toLocaleString("en-US")} wallets per list.`);
  }

  try {
    const sql = getSql();
    if ((await countRecentAllowlists(sql, address)) >= ALLOWLISTS_PER_HOUR) {
      return errorResponse(429, "Too many lists saved in the last hour. Try again later.");
    }
    const root = allowlistRoot(parsed.addresses);
    await saveAllowlist(sql, root, parsed.addresses, address);
    return jsonResponse({ root, size: parsed.addresses.length }, 201);
  } catch {
    return errorResponse(503, "Service unavailable.");
  }
}
