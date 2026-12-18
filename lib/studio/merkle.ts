// Mint fazlarinin izin listeleri (OG / WL) icin Merkle agaci.
// Kontrat (PhasedMint) yapragi soyle hesaplar: keccak256(bytes.concat(keccak256(abi.encode(cuzdan))))
// ve OpenZeppelin MerkleProof ile sirali cift hash kullanarak dogrular. Burada ayni agac kurulur.
// Hem tarayicida hem sunucuda calisir.

import { concat, encodeAbiParameters, getAddress, isAddress, keccak256, type Hex } from "viem";

export const MAX_ALLOWLIST_SIZE = 10_000;

export function allowlistLeaf(address: string): Hex {
  return keccak256(concat([keccak256(encodeAbiParameters([{ type: "address" }], [getAddress(address)]))]));
}

function hashPair(a: Hex, b: Hex): Hex {
  return BigInt(a) < BigInt(b) ? keccak256(concat([a, b])) : keccak256(concat([b, a]));
}

// Yapraklar siralanir (ayni liste her zaman ayni kokun cikmasi icin).
function sortedLeaves(addresses: readonly string[]): Hex[] {
  return addresses.map(allowlistLeaf).sort((x, y) => (BigInt(x) < BigInt(y) ? -1 : BigInt(x) > BigInt(y) ? 1 : 0));
}

function nextLayer(layer: Hex[]): Hex[] {
  const next: Hex[] = [];
  for (let i = 0; i < layer.length; i += 2) {
    next.push(i + 1 < layer.length ? hashPair(layer[i], layer[i + 1]) : layer[i]);
  }
  return next;
}

// Listenin koku. Liste bos olmamali ve tekrarsiz olmali (normalizeAllowlist ile hazirlayin).
export function allowlistRoot(addresses: readonly string[]): Hex {
  if (addresses.length === 0) throw new Error("Empty allowlist");
  let layer = sortedLeaves(addresses);
  while (layer.length > 1) layer = nextLayer(layer);
  return layer[0];
}

// Cuzdanin listede oldugunu gosteren kanit. Listede yoksa null.
export function allowlistProof(addresses: readonly string[], address: string): Hex[] | null {
  if (!isAddress(address, { strict: false })) return null;
  const target = allowlistLeaf(address);
  let layer = sortedLeaves(addresses);
  let index = layer.indexOf(target);
  if (index < 0) return null;
  const proof: Hex[] = [];
  while (layer.length > 1) {
    const sibling = index ^ 1;
    if (sibling < layer.length) proof.push(layer[sibling]);
    layer = nextLayer(layer);
    index = Math.floor(index / 2);
  }
  return proof;
}

export type ParsedAllowlist = { addresses: string[]; invalid: string[]; duplicates: number };

// Yapistirilan metni (her satira bir adres; virgul, bosluk ve noktali virgul de ayirici sayilir)
// kucuk harfli, tekrarsiz adres listesine cevirir. Gecersiz satirlar ayrica doner.
export function parseAllowlistText(text: string): ParsedAllowlist {
  const seen = new Set<string>();
  const invalid: string[] = [];
  let duplicates = 0;
  for (const raw of text.split(/[\s,;]+/)) {
    const value = raw.trim();
    if (!value) continue;
    if (!isAddress(value, { strict: false })) {
      if (invalid.length < 20) invalid.push(value.slice(0, 60));
      continue;
    }
    const lower = value.toLowerCase();
    if (seen.has(lower)) duplicates++;
    else seen.add(lower);
  }
  return { addresses: [...seen], invalid, duplicates };
}
