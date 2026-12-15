// Mainnet hisse tokenlarinin resmi simgelerini Coinbase'in tokenize hisse API'sinden indirir
// ve public/tokens/<SEMBOL>.png olarak kaydeder. Islem gondermez, cuzdan/anahtar istemez.
// web klasorunde calistirin:  node scripts/fetch-token-icons.mjs
import { mkdir, writeFile } from "node:fs/promises";

const TOKENS = [
  { symbol: "NVDAc", address: "0xb20000000000000000000078ee7ce2fE4908108C" },
  { symbol: "AAPLc", address: "0xb200000000000000000000C2e324d24d7eEcd1fb" },
  { symbol: "MSFTc", address: "0xB200000000000000000000Ab99cFa739E253872B" },
  { symbol: "METAc", address: "0xb2000000000000000000008bC8786B856E61707C" },
  { symbol: "AMZNc", address: "0xb200000000000000000000d9192b6B456483C2E8" },
  { symbol: "GOOGLc", address: "0xb2000000000000000000002D0BA3164cc74f58B7" },
];

const API_URL = "https://api.coinbase.com/v1/tokenized-stocks";
const ICON_HOST = "metadata.coinbase.com";
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47];
const MAX_BYTES = 512 * 1024;

async function apiTokens() {
  const out = [];
  let pageToken;
  for (let page = 0; page < 20; page++) {
    const url = new URL(API_URL);
    if (pageToken) url.searchParams.set("page_token", pageToken);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`API status ${res.status}`);
    const data = await res.json();
    out.push(...(data.tokens ?? []));
    pageToken = data.next_page_token;
    if (!pageToken) break;
  }
  return out;
}

const api = await apiTokens();
console.log(`Resmi API: ${api.length} token listelendi.\n`);
await mkdir("public/tokens", { recursive: true });

let ok = 0;
for (const t of TOKENS) {
  const entry = api.find((a) => String(a.contract_address).toLowerCase() === t.address.toLowerCase());
  if (!entry) { console.log(`${t.symbol}: API'de bu adres YOK, atlandi`); continue; }
  if (entry.symbol !== t.symbol) { console.log(`${t.symbol}: API sembolu farkli (${entry.symbol}), atlandi`); continue; }
  let icon;
  try { icon = new URL(entry.icon_url); } catch { console.log(`${t.symbol}: icon_url yok, atlandi`); continue; }
  if (icon.protocol !== "https:" || icon.hostname !== ICON_HOST) {
    console.log(`${t.symbol}: beklenmeyen simge adresi (${icon.hostname}), atlandi`);
    continue;
  }
  const res = await fetch(icon);
  if (!res.ok) { console.log(`${t.symbol}: indirilemedi (status ${res.status})`); continue; }
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length > MAX_BYTES) { console.log(`${t.symbol}: dosya cok buyuk (${bytes.length} bayt), atlandi`); continue; }
  if (!PNG_MAGIC.every((b, i) => bytes[i] === b)) { console.log(`${t.symbol}: PNG degil, atlandi`); continue; }
  await writeFile(`public/tokens/${t.symbol}.png`, bytes);
  console.log(`${t.symbol}: TAMAM  public/tokens/${t.symbol}.png (${Math.round(bytes.length / 1024)} KB)`);
  ok++;
}
console.log(`\n${ok}/${TOKENS.length} simge kaydedildi.`);
