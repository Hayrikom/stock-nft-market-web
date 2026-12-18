import { isAddress } from "viem";

// Studio ayarlari. Gizli degerler sadece sunucu ortam degiskenlerinden okunur.
export const SESSION_COOKIE = "studio_session";
export const SESSION_TTL_SECONDS = 12 * 60 * 60; // giris 12 saat gecerli
export const NONCE_TTL_SECONDS = 10 * 60; // imza istegi 10 dakika gecerli
export const MAX_PENDING_PER_CREATOR = 3; // bir cuzdanin ayni anda bekleyen en fazla basvuru sayisi
export const MAX_BODY_BYTES = 10_000;
// Fazli basvuru ve izin listesi istekleri (10.000 cuzdanlik listeler) icin
export const MAX_LIST_BODY_BYTES = 2_500_000;
export const ALLOWLISTS_PER_HOUR = 20;

// Kontrattaki sinirlarla ayni (CollectionFactory.MIN_SUPPLY / MAX_SUPPLY)
export const MIN_SUPPLY = 100;
export const MAX_SUPPLY = 10_000;

// Yonetici cuzdan adresi (STUDIO_ADMIN_ADDRESS). Tanimli degilse kimse yonetici degildir.
export function getAdminAddress(): string | null {
  const value = process.env.STUDIO_ADMIN_ADDRESS;
  return value && isAddress(value, { strict: false }) ? value.toLowerCase() : null;
}

export function getSessionSecret(): Uint8Array {
  const secret = process.env.STUDIO_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("STUDIO_SESSION_SECRET ayarlanmamis ya da cok kisa (en az 32 karakter).");
  }
  return new TextEncoder().encode(secret);
}
