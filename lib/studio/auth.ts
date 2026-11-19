import { SignJWT, jwtVerify } from "jose";
import {
  createPublicClient,
  getAddress,
  http,
  isAddress,
  verifyMessage,
} from "viem";
import type { Address, Hex } from "viem";
import { networkConfig } from "../../config/chains";
import {
  NONCE_TTL_SECONDS,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  getAdminAddress,
  getSessionSecret,
} from "./config";

// ---------- Giris mesaji ----------

export type SignInFields = {
  domain: string;
  address: string;
  nonce: string;
  issuedAt: string; // ISO tarih
};

// Kullanicinin cuzdanda imzalayacagi metin. Sunucu bunu ayni sekilde yeniden kurar ve imzayi dogrular.
// Alan adi (domain) metne girdigi icin baska bir sitede alinmis imza burada gecmez.
export function buildSignInMessage(f: SignInFields): string {
  return [
    `${f.domain} wants you to sign in to Studio with your wallet.`,
    "",
    `Address: ${getAddress(f.address)}`,
    `Nonce: ${f.nonce}`,
    `Issued at: ${f.issuedAt}`,
    `Network: ${networkConfig.chain.name} (${networkConfig.chain.id})`,
    "",
    "Signing does not send a transaction and costs no gas.",
  ].join("\n");
}

// issuedAt gecerli bir tarih mi, cok eski ya da gelecekte mi degil mi?
export function isFreshIssuedAt(issuedAt: string, now: number = Date.now()): boolean {
  const t = Date.parse(issuedAt);
  if (!Number.isFinite(t)) return false;
  const age = now - t;
  return age >= -60_000 && age <= NONCE_TTL_SECONDS * 1000;
}

// ---------- Imza dogrulama ----------

// Once normal (EOA) imzayi dener. Olmazsa akilli sozlesme cuzdanlari icin (ERC-1271) zincirden dogrular.
export async function verifyWalletSignature(a: {
  address: Address;
  message: string;
  signature: Hex;
}): Promise<boolean> {
  try {
    if (await verifyMessage(a)) return true;
  } catch {
    // normal dogrulama olmadi, asagidaki yolu dene
  }
  try {
    const client = createPublicClient({
      chain: networkConfig.chain,
      transport: http(networkConfig.rpcUrl),
    });
    return await client.verifyMessage(a);
  } catch {
    return false;
  }
}

// ---------- Oturum ----------

export async function createSessionToken(address: string): Promise<string> {
  return await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(address.toLowerCase())
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSessionSecret());
}

export async function readSessionToken(token: string | undefined | null): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSessionSecret(), {
      algorithms: ["HS256"],
    });
    const sub = payload.sub;
    return typeof sub === "string" && isAddress(sub, { strict: false })
      ? sub.toLowerCase()
      : null;
  } catch {
    return null;
  }
}

function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return undefined;
}

// Istekteki oturum cerezinden cuzdan adresini (kucuk harfli) okur; giris yoksa null.
export async function getSessionAddress(req: Request): Promise<string | null> {
  return readSessionToken(readCookie(req.headers.get("cookie"), SESSION_COOKIE));
}

export function isAdminAddress(address: string | null): boolean {
  const admin = getAdminAddress();
  return admin !== null && address !== null && address.toLowerCase() === admin;
}

export function sessionCookie(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}${secure}`;
}

export function clearedSessionCookie(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`;
}

// Degisiklik yapan isteklerde (POST) istegin kendi sitemizden geldigini dogrular.
export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
