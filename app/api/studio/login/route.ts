import { isAddress } from "viem";
import type { Address, Hex } from "viem";
import {
  buildSignInMessage,
  createSessionToken,
  isAdminAddress,
  isFreshIssuedAt,
  isSameOrigin,
  sessionCookie,
  verifyWalletSignature,
} from "../../../../lib/studio/auth";
import { getSql } from "../../../../lib/studio/db";
import { errorResponse, jsonResponse, readJsonBody } from "../../../../lib/studio/http";
import { consumeNonce } from "../../../../lib/studio/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 2. adim: imzalanan metin geri gonderilir. Dogruysa oturum cerezi verilir.
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return errorResponse(403, "Invalid origin.");

  const body = (await readJsonBody(req)) as {
    address?: unknown;
    nonce?: unknown;
    issuedAt?: unknown;
    signature?: unknown;
  } | null;
  if (!body) return errorResponse(400, "Invalid request.");

  const { address, nonce, issuedAt, signature } = body;
  if (
    typeof address !== "string" ||
    !isAddress(address, { strict: false }) ||
    typeof nonce !== "string" ||
    !/^[a-f0-9]{32}$/.test(nonce) ||
    typeof issuedAt !== "string" ||
    typeof signature !== "string" ||
    !/^0x[0-9a-fA-F]{2,8192}$/.test(signature)
  ) {
    return errorResponse(400, "Invalid request.");
  }
  if (!isFreshIssuedAt(issuedAt)) return errorResponse(400, "Request expired. Try again.");

  const domain = req.headers.get("host");
  if (!domain) return errorResponse(400, "Missing host.");

  try {
    // Tek kullanimlik deger once harcanir: ayni imza ikinci kez kullanilamaz.
    if (!(await consumeNonce(getSql(), nonce))) {
      return errorResponse(401, "Invalid or expired request. Try again.");
    }

    const message = buildSignInMessage({ domain, address, nonce, issuedAt });
    const ok = await verifyWalletSignature({
      address: address as Address,
      message,
      signature: signature as Hex,
    });
    if (!ok) return errorResponse(401, "Signature could not be verified.");

    const token = await createSessionToken(address);
    return jsonResponse(
      { address: address.toLowerCase(), isAdmin: isAdminAddress(address) },
      200,
      { "set-cookie": sessionCookie(token) }
    );
  } catch {
    return errorResponse(503, "Service unavailable.");
  }
}
