// IPFS ile ilgili kucuk, hem tarayicida hem sunucuda kullanilabilen yardimcilar.

export const IMAGE_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
export const UPLOADS_PER_HOUR = 10;

// ipfs://<cid>. CIDv1 (base32, "b" ile baslar) ve eski CIDv0 ("Qm...") kabul edilir.
const IPFS_URI = /^ipfs:\/\/(b[a-z2-7]{50,120}|Qm[1-9A-HJ-NP-Za-km-z]{44})$/;

export function isIpfsUri(value: unknown): value is string {
  return typeof value === "string" && IPFS_URI.test(value);
}

export function cidOf(uri: string): string {
  return uri.replace(/^ipfs:\/\//, "");
}

export type ImageType = "image/png" | "image/jpeg" | "image/gif";

// Dosyanin turunu adindan ya da istemcinin soyledigi turden degil, ilk baytlarindan anlar.
export function detectImageType(bytes: Uint8Array): ImageType | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61
  ) {
    return "image/gif";
  }
  return null;
}

// Tarayicida gostermek icin ipfs:// adresini bir ag gecidi (gateway) adresine cevirir.
export function ipfsToHttp(uri: string | null | undefined): string | null {
  if (!uri || !isIpfsUri(uri)) return null;
  const configured = process.env.NEXT_PUBLIC_IPFS_GATEWAY?.trim().replace(/\/+$/, "");
  const base = configured && /^https:\/\/[a-z0-9.-]+$/i.test(configured) ? configured : "https://ipfs.io";
  return `${base}/ipfs/${cidOf(uri)}`;
}

// ---------- Drop klasorleri (yaraticinin kendi IPFS klasoru) ----------

const CID = "(?:b[a-z2-7]{50,120}|Qm[1-9A-HJ-NP-Za-km-z]{44})";
// ipfs://<cid>/ ya da ipfs://<cid>/alt/klasor/  ("/" ile biter)
const IPFS_FOLDER = new RegExp(`^ipfs://${CID}(?:/[A-Za-z0-9._-]+)*/$`);
// ipfs://<cid>/yol/dosya.json gibi, klasor icindeki bir dosya
const IPFS_PATH = new RegExp(`^ipfs://${CID}(?:/[A-Za-z0-9._%-]+)*$`);

// "." ve ".." gibi yol parcalari kabul edilmez.
const DOT_SEGMENT = /\/\.{1,2}(?:\/|$)/;

export function isIpfsFolderUri(value: unknown): value is string {
  return typeof value === "string" && value.length <= 300 && IPFS_FOLDER.test(value) && !DOT_SEGMENT.test(value);
}

// Yaraticinin klasoru bizim (Pinata) gecidimizde olmayabilir; bu yuzden herkese acik bir gecit kullanilir.
function publicGateway(): string {
  const configured = process.env.NEXT_PUBLIC_PUBLIC_IPFS_GATEWAY?.trim().replace(/\/+$/, "");
  return configured && /^https:\/\/[a-z0-9.-]+$/i.test(configured) ? configured : "https://ipfs.io";
}

// Metadata ya da gorsel adresini tarayicida acilabilir bir https adresine cevirir.
// ipfs://<cid>/yol ve https:// adresleri kabul edilir; digerleri (data:, http:, javascript: ...) reddedilir.
export function anyUriToHttp(uri: string | null | undefined): string | null {
  if (!uri || uri.length > 500) return null;
  if (IPFS_PATH.test(uri) && !DOT_SEGMENT.test(uri)) return `${publicGateway()}/ipfs/${uri.slice("ipfs://".length)}`;
  if (/^https:\/\/[^\s"'<>]+$/i.test(uri)) return uri;
  return null;
}
