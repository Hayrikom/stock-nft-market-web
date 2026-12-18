// Mint fazlari (OG / WL / Public): basvuruda saklanan bicim, dogrulama ve kontrat bicimine cevirme.
// Kurallar kontrattaki (PhasedMint) kurallarla ayni tutulur; kontrat yine de son sozu soyler.
// Hem tarayicida hem sunucuda calisir.

import { parseUnits, zeroHash, type Hex } from "viem";
import { MAX_ALLOWLIST_SIZE, allowlistRoot, parseAllowlistText } from "./merkle";

export const MAX_PHASES = 5;
export const MAX_PHASE_NAME = 24;
export const MAX_PER_WALLET = 1_000_000;
export const MAX_SCHEDULE_AHEAD_SECONDS = 365 * 24 * 60 * 60;
export const MIN_LAST_PHASE_SECONDS = 60 * 60;
const UINT128_MAX = (BigInt(1) << BigInt(128)) - BigInt(1);

export type StoredPhase = {
  name: string;
  start: number; // unix zaman damgasi (saniye)
  end: number | null; // null: bitis yok (sadece son faz, sadece tek gorselli koleksiyon)
  price: string; // NFT basina fiyat, odeme tokeninin birimiyle ondalik yazi ("0" = ucretsiz)
  maxPerWallet: number; // 0: limit yok
  allowlistRoot: Hex | null; // null: herkese acik
  allowlistSize: number; // listedeki cuzdan sayisi (herkese acikta 0)
};

// Zincirdeki faz (PhasedMint.Phase)
export type ChainPhase = {
  start: bigint;
  end: bigint;
  price: bigint;
  maxPerWallet: number;
  merkleRoot: Hex;
};

export type AllowlistToSave = { root: Hex; addresses: string[] };

export type PhasesResult =
  | { ok: true; phases: StoredPhase[]; lists: AllowlistToSave[] }
  | { ok: false; errors: string[] };

// Kontrol karakterleri ve gorunmez yonlendirme karakterleri kabul edilmez.
const BAD_CHARS = /[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/;

function isWhole(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value);
}

export function isValidPrice(price: string, decimals: number): boolean {
  if (!/^\d+(\.\d+)?$/.test(price) || price.length > 40) return false;
  if ((price.split(".")[1] ?? "").length > decimals) return false;
  try {
    const value = parseUnits(price, decimals);
    return value >= BigInt(0) && value <= UINT128_MAX;
  } catch {
    return false;
  }
}

// Formdan gelen faz listesini dogrular. Izin listeleri metin olarak gelir ("allowlist"); burada
// cozumlenir, koku SUNUCUDA hesaplanir (istemcinin soyledigi koke guvenilmez).
export function validatePhasesInput(
  raw: unknown,
  opts: { kind: "edition" | "drop"; decimals: number; nowSec: number }
): PhasesResult {
  const errors: string[] = [];
  if (!Array.isArray(raw) || raw.length === 0) return { ok: false, errors: ["Add at least one mint phase."] };
  if (raw.length > MAX_PHASES) return { ok: false, errors: [`At most ${MAX_PHASES} mint phases.`] };

  const latest = opts.nowSec + MAX_SCHEDULE_AHEAD_SECONDS;
  const phases: StoredPhase[] = [];
  const lists: AllowlistToSave[] = [];

  raw.forEach((item, i) => {
    const label = `Phase ${i + 1}`;
    const isLast = i === raw.length - 1;
    const p = (typeof item === "object" && item !== null ? item : {}) as Record<string, unknown>;

    const name = typeof p.name === "string" ? p.name.trim() : "";
    if (name.length < 1 || name.length > MAX_PHASE_NAME || BAD_CHARS.test(name)) {
      errors.push(`${label}: name must be 1 to ${MAX_PHASE_NAME} characters.`);
    }

    const start = p.start;
    const end = p.end === null || p.end === undefined ? null : p.end;
    if (!isWhole(start) || start < 0 || start > latest) {
      errors.push(`${label}: start time is not valid (at most one year ahead).`);
    }
    if (end === null) {
      if (!isLast) errors.push(`${label}: only the last phase can have no end time.`);
      else if (opts.kind === "drop") errors.push(`${label}: the last phase needs an end time (the reveal happens after it).`);
    } else if (!isWhole(end) || !isWhole(start) || end <= start) {
      errors.push(`${label}: end time must be after the start time.`);
    } else if (end <= opts.nowSec) {
      errors.push(`${label}: end time is already in the past.`);
    } else if (end > latest) {
      errors.push(`${label}: end time can be at most one year ahead.`);
    } else if (isLast && end < opts.nowSec + MIN_LAST_PHASE_SECONDS) {
      errors.push(`${label}: the last phase must end at least 1 hour from now.`);
    }
    const prev = phases[i - 1];
    if (prev && isWhole(start) && prev.end !== null && start < prev.end) {
      errors.push(`${label}: it must start after ${prev.name || `phase ${i}`} ends.`);
    }

    const price = typeof p.price === "string" ? p.price.trim() : "";
    if (!isValidPrice(price, opts.decimals)) {
      errors.push(`${label}: price must be a number (0 for a free mint) with at most ${opts.decimals} decimals.`);
    }

    const maxPerWallet = p.maxPerWallet;
    if (!isWhole(maxPerWallet) || maxPerWallet < 0 || maxPerWallet > MAX_PER_WALLET) {
      errors.push(`${label}: per-wallet limit must be a whole number (0 for no limit).`);
    }

    let allowlistRootValue: Hex | null = null;
    let allowlistSize = 0;
    if (typeof p.allowlist === "string" && p.allowlist.trim() !== "") {
      const parsed = parseAllowlistText(p.allowlist);
      if (parsed.invalid.length > 0) {
        errors.push(`${label}: these are not wallet addresses: ${parsed.invalid.slice(0, 3).join(", ")}`);
      } else if (parsed.addresses.length === 0) {
        errors.push(`${label}: the allowlist is empty.`);
      } else if (parsed.addresses.length > MAX_ALLOWLIST_SIZE) {
        errors.push(`${label}: at most ${MAX_ALLOWLIST_SIZE.toLocaleString("en-US")} wallets per list.`);
      } else {
        allowlistRootValue = allowlistRoot(parsed.addresses);
        allowlistSize = parsed.addresses.length;
        if (!lists.some((l) => l.root === allowlistRootValue)) {
          lists.push({ root: allowlistRootValue, addresses: parsed.addresses });
        }
      }
    } else if (p.allowlist !== null && p.allowlist !== undefined && typeof p.allowlist !== "string") {
      errors.push(`${label}: allowlist is not valid.`);
    }

    phases.push({
      name,
      start: isWhole(start) ? start : 0,
      end: isWhole(end) ? end : null,
      price,
      maxPerWallet: isWhole(maxPerWallet) ? maxPerWallet : 0,
      allowlistRoot: allowlistRootValue,
      allowlistSize,
    });
  });

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, phases, lists };
}

// Veritabanindan okunan JSON'u guvenli sekilde StoredPhase listesine cevirir.
export function readStoredPhases(value: unknown): StoredPhase[] | null {
  const arr = typeof value === "string" ? safeJson(value) : value;
  if (!Array.isArray(arr) || arr.length === 0) return null;
  return arr.map((item) => {
    const p = (item ?? {}) as Record<string, unknown>;
    const root = typeof p.allowlistRoot === "string" && /^0x[0-9a-f]{64}$/i.test(p.allowlistRoot) ? (p.allowlistRoot as Hex) : null;
    return {
      name: String(p.name ?? ""),
      start: Number(p.start ?? 0),
      end: p.end === null || p.end === undefined ? null : Number(p.end),
      price: String(p.price ?? "0"),
      maxPerWallet: Number(p.maxPerWallet ?? 0),
      allowlistRoot: root,
      allowlistSize: Number(p.allowlistSize ?? 0),
    };
  });
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// Kontrata gonderilecek bicim
export function toChainPhase(p: StoredPhase, decimals: number): ChainPhase {
  return {
    start: BigInt(p.start),
    end: BigInt(p.end ?? 0),
    price: parseUnits(p.price, decimals),
    maxPerWallet: p.maxPerWallet,
    merkleRoot: p.allowlistRoot ?? zeroHash,
  };
}

// Zincirdeki fazlar basvurudakilerle birebir ayni mi?
export function phasesMatch(stored: StoredPhase[], onchain: readonly ChainPhase[], decimals: number): boolean {
  if (stored.length !== onchain.length) return false;
  return stored.every((p, i) => {
    const want = toChainPhase(p, decimals);
    const got = onchain[i];
    return (
      got.start === want.start &&
      got.end === want.end &&
      got.price === want.price &&
      Number(got.maxPerWallet) === want.maxPerWallet &&
      got.merkleRoot.toLowerCase() === want.merkleRoot.toLowerCase()
    );
  });
}

export type PhaseState = "upcoming" | "live" | "ended";

export function phaseState(p: { start: bigint; end: bigint }, nowSec: number): PhaseState {
  const now = BigInt(nowSec);
  if (now < p.start) return "upcoming";
  if (p.end !== BigInt(0) && now >= p.end) return "ended";
  return "live";
}

// UTC karsiligi, ornek "Dec 19, 13:00 UTC" (duyurularda herkes ayni saati gorsun diye)
export function formatUtcTime(seconds: number | bigint): string {
  return (
    new Date(Number(seconds) * 1000).toLocaleString("en-US", {
      timeZone: "UTC",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }) + " UTC"
  );
}

// Ziyaretcinin kendi saati + UTC karsiligi, ornek "Dec 19, 2026, 16:00 (13:00 UTC)"
export function formatPhaseTime(seconds: number | bigint): string {
  const date = new Date(Number(seconds) * 1000);
  const local = date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const utc = date.toLocaleString("en-US", { timeZone: "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return `${local} (${utc} UTC)`;
}
