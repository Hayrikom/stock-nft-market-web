import { isAddress, parseUnits } from "viem";
import { networkConfig } from "../../config/chains";
import { MAX_SUPPLY, MIN_SUPPLY } from "./config";
import { isIpfsFolderUri, isIpfsUri } from "./ipfs";
import { validatePhasesInput, type AllowlistToSave, type StoredPhase } from "./phases";
import type { CollectionKind } from "./repo";

export type ApplicationInput = {
  name: string;
  symbol: string;
  description: string;
  supply: number;
  mintPrice: string; // ondalik yazi (ornek "0.05"), odeme tokeninin birimiyle
  paymentToken: string; // kucuk harfli adres
  imageUrl: string; // ipfs://<cid> (Studio yuklemesinden). Drop'ta: acilisa kadar gosterilen gizli gorsel
  kind: CollectionKind;
  baseUri: string | null; // sadece drop: yaraticinin IPFS klasoru (ipfs://<cid>/)
  mintDays: number | null; // sadece drop (fazsiz): mint suresi (1 - 365 gun)
  phases: StoredPhase[] | null; // fazli basvuru: mint fazlari (fiyatlar ve zamanlar burada)
  allowlists: AllowlistToSave[]; // fazlardaki izin listeleri (kaydedilecek)
};

export const MIN_MINT_DAYS = 1;
export const MAX_MINT_DAYS = 365;

export type ValidationResult =
  | { ok: true; value: ApplicationInput }
  | { ok: false; errors: string[] };

// Kontrol karakterleri (satir sonu haric) ve gorunmez yonlendirme karakterleri kabul edilmez.
const BAD_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/;

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

// Kontrat (ERC-721) bir sembol ister ama sitede kullanilmaz: koleksiyon adindan uretilir.
// "Element" -> "ELEMENT", "Meow Machines" -> "MM" (birlesik hali 10 harfi gecerse bas harfler).
export function symbolFor(name: string): string {
  const words = name
    .replace(/\u0131/g, "i") // noktasiz i
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'\u2019]/g, "")
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
  const joined = words.join("");
  if (joined.length < 2) return "NFT";
  if (joined.length <= 10 || words.length < 2) return joined.slice(0, 10);
  return words.map((w) => w[0]).join("").slice(0, 10);
}

// Basvuru formundan gelen veriyi dogrular. Sunucu, istemciye guvenmez: tum kurallar burada tekrar kontrol edilir.
// phased: yeni (fazli) basvuru mu? O zaman fiyat ve mint suresi fazlardan gelir.
export function validateApplicationInput(
  raw: unknown,
  opts: { phased: boolean; nowSec?: number } = { phased: false }
): ValidationResult {
  const errors: string[] = [];
  const body = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;

  const name = asString(body.name);
  if (name.length < 1 || name.length > 60) errors.push("Name must be 1 to 60 characters.");
  if (BAD_CHARS.test(name)) errors.push("Name contains invalid characters.");

  const description = asString(body.description);
  if (description.length < 1 || description.length > 1000) {
    errors.push("Description must be 1 to 1000 characters.");
  }
  if (BAD_CHARS.test(description)) errors.push("Description contains invalid characters.");

  const supply = body.supply;
  if (
    typeof supply !== "number" ||
    !Number.isInteger(supply) ||
    supply < MIN_SUPPLY ||
    supply > MAX_SUPPLY
  ) {
    errors.push(`Supply must be a whole number between ${MIN_SUPPLY} and ${MAX_SUPPLY}.`);
  }

  // Gorsel: Studio'nun kendi yukleme noktasindan gelen ipfs:// adresi olmali (sahiplik sunucuda ayrica kontrol edilir)
  const imageUrl = asString(body.imageUrl);
  if (!isIpfsUri(imageUrl)) errors.push("Upload an image for the collection.");

  // Yaratici beyani: icerik uzerinde hakki oldugunu ve yasa disi icerik olmadigini onaylamali.
  // (Onay zamani veritabaninda saklanir.)
  if (body.acceptedTerms !== true) {
    errors.push("You must confirm that you have the rights to this content and that it is legal.");
  }

  // Koleksiyon turu. Drop'ta klasor adresi, mint suresi ve klasoru kalici tutma beyani gerekir.
  const kind: CollectionKind = body.kind === "drop" ? "drop" : "edition";
  let baseUri: string | null = null;
  let mintDays: number | null = null;
  if (body.kind !== undefined && body.kind !== "edition" && body.kind !== "drop") {
    errors.push("Unknown collection type.");
  }
  if (kind === "drop") {
    const folder = asString(body.baseUri);
    if (!isIpfsFolderUri(folder)) {
      errors.push("Folder address must look like ipfs://<CID>/ and end with a slash.");
    } else {
      baseUri = folder;
    }
    const days = body.mintDays;
    if (opts.phased) {
      // fazli drop'ta mint bitisi son fazin bitisidir
    } else if (typeof days !== "number" || !Number.isInteger(days) || days < MIN_MINT_DAYS || days > MAX_MINT_DAYS) {
      errors.push(`Mint duration must be a whole number of days between ${MIN_MINT_DAYS} and ${MAX_MINT_DAYS}.`);
    } else {
      mintDays = days;
    }
    if (body.acceptedHosting !== true) {
      errors.push("You must confirm that you will keep the folder pinned on IPFS permanently.");
    }
  }

  // Odeme tokeni: sitenin destekledigi stok tokenlarindan biri olmali
  const tokenRaw = asString(body.paymentToken).toLowerCase();
  const token = isAddress(tokenRaw, { strict: false })
    ? networkConfig.stockTokens.find((t) => t.address.toLowerCase() === tokenRaw)
    : undefined;
  if (!token) errors.push("Payment token is not supported.");

  // Fazli basvuru: fiyatlar, limitler, zamanlar ve izin listeleri fazlardan gelir.
  let phases: StoredPhase[] | null = null;
  let allowlists: AllowlistToSave[] = [];
  let mintPrice = asString(body.mintPrice);
  if (opts.phased && token) {
    const result = validatePhasesInput(body.phases, {
      kind,
      decimals: token.decimals,
      nowSec: opts.nowSec ?? Math.floor(Date.now() / 1000),
    });
    if (!result.ok) {
      errors.push(...result.errors);
    } else {
      phases = result.phases;
      allowlists = result.lists;
      mintPrice = result.phases[result.phases.length - 1].price; // eski sutun icin: son fazin fiyati
    }
  }

  // Mint fiyati (fazsiz basvuru): sadece sayi, tokenin ondalik basamak sayisini asmayan ve sifirdan buyuk
  if (token && !opts.phased) {
    const fraction = (mintPrice.split(".")[1] ?? "").length;
    let valid =
      /^\d+(\.\d+)?$/.test(mintPrice) && mintPrice.length <= 30 && fraction <= token.decimals;
    if (valid) {
      try {
        valid = parseUnits(mintPrice, token.decimals) > BigInt(0);
      } catch {
        valid = false;
      }
    }
    if (!valid) {
      errors.push(
        `Mint price must be a number greater than 0 with at most ${token.decimals} decimals.`
      );
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      name,
      symbol: symbolFor(name),
      description,
      supply: supply as number,
      mintPrice,
      paymentToken: tokenRaw,
      imageUrl,
      kind,
      baseUri,
      mintDays: opts.phased ? null : mintDays,
      phases,
      allowlists,
    },
  };
}
