import { isAddress } from "viem";
import { buildSignInMessage, isSameOrigin } from "../../../../lib/studio/auth";
import { NONCE_TTL_SECONDS } from "../../../../lib/studio/config";
import { getSql } from "../../../../lib/studio/db";
import { errorResponse, jsonResponse, readJsonBody } from "../../../../lib/studio/http";
import { saveNonce } from "../../../../lib/studio/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 1. adim: cuzdan adresi gonderilir, sunucu imzalanacak metni ve tek kullanimlik degeri doner.
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return errorResponse(403, "Invalid origin.");

  const body = (await readJsonBody(req)) as { address?: unknown } | null;
  const address = body && typeof body.address === "string" ? body.address : "";
  if (!isAddress(address, { strict: false })) return errorResponse(400, "Invalid address.");

  const domain = req.headers.get("host");
  if (!domain) return errorResponse(400, "Missing host.");

  const nonce = crypto.randomUUID().replace(/-/g, "");
  const issuedAt = new Date().toISOString();

  try {
    await saveNonce(getSql(), nonce, NONCE_TTL_SECONDS);
  } catch {
    return errorResponse(503, "Service unavailable.");
  }

  return jsonResponse({ nonce, issuedAt, message: buildSignInMessage({ domain, address, nonce, issuedAt }) });
}
