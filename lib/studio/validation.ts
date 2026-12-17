import { isAddress, parseUnits } from "viem";
import { networkConfig } from "../../config/chains";
import { MAX_SUPPLY, MIN_SUPPLY } from "./config";
import { isIpfsFolderUri, isIpfsUri } from "./ipfs";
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
  mintDays: number | null; // sadece drop: mint suresi (1 - 365 gun)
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

// Basvuru formundan gelen veriyi dogrular. Sunucu, istemciye guvenmez: tum kurallar burada tekrar kontrol edilir.
export function validateApplicationInput(raw: unknown): ValidationResult {
  const errors: string[] = [];
  const body = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;

  const name = asString(body.name);
  if (name.length < 1 || name.length > 60) errors.push("Name must be 1 to 60 characters.");
  if (BAD_CHARS.test(name)) errors.push("Name contains invalid characters.");

  const symbol = asString(body.symbol).toUpperCase();
  if (!/^[A-Z0-9]{2,10}$/.test(symbol)) {
    errors.push("Symbol must be 2 to 10 letters or digits.");
  }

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
    if (typeof days !== "number" || !Number.isInteger(days) || days < MIN_MINT_DAYS || days > MAX_MINT_DAYS) {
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

  // Mint fiyati: sadece sayi, tokenin ondalik basamak sayisini asmayan ve sifirdan buyuk
  const mintPrice = asString(body.mintPrice);
  if (token) {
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
      symbol,
      description,
      supply: supply as number,
      mintPrice,
      paymentToken: tokenRaw,
      imageUrl,
      kind,
      baseUri,
      mintDays,
    },
  };
}
