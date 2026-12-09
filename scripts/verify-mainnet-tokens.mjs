// Mainnet token adreslerini dogrular. SADECE OKUR: islem gondermez, cuzdan/anahtar istemez.
// web klasorunde calistirin:  node scripts/verify-mainnet-tokens.mjs
//
// Her aday adres icin iki bagimsiz kaynak karsilastirilir:
//   1) Coinbase'in resmi tokenize hisse API'si (api.coinbase.com/v1/tokenized-stocks)
//   2) Base mainnet zinciri (symbol, name, decimals)
import { createPublicClient, getAddress, http, parseAbi } from "viem";
import { base } from "viem/chains";

// Adaylar: base.org/assets ve docs.base.org'dan (MSFTc tam adresi ucuncu taraf kaynaktan; bu betik teyit eder).
const CANDIDATES = [
  { symbol: "NVDAc", address: "0xb20000000000000000000078ee7ce2fE4908108C" },
  { symbol: "AAPLc", address: "0xb200000000000000000000C2e324d24d7eEcd1fb" },
  { symbol: "MSFTc", address: "0xB200000000000000000000AB99CFA739E253872B" },
  { symbol: "METAc", address: "0xb2000000000000000000008bC8786B856E61707C" },
  { symbol: "AMZNc", address: "0xb200000000000000000000d9192b6B456483C2E8" },
  { symbol: "GOOGLc", address: "0xb2000000000000000000002D0BA3164cc74f58B7" },
];

const API_URL = "https://api.coinbase.com/v1/tokenized-stocks";
const erc20 = parseAbi([
  "function symbol() view returns (string)",
  "function name() view returns (string)",
  "function decimals() view returns (uint8)",
]);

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

const client = createPublicClient({ chain: base, transport: http(process.env.BASE_RPC_URL ?? "https://mainnet.base.org") });

let api;
try {
  api = await apiTokens();
  console.log(`Resmi API: ${api.length} token listelendi.\n`);
} catch (e) {
  console.log(`HATA: Resmi API okunamadi (${e.message}). Internet baglantisini kontrol edip tekrar deneyin.`);
  process.exit(1);
}

let allOk = true;
const confirmed = [];
for (const c of CANDIDATES) {
  const problems = [];
  const fromApi = api.find((t) => String(t.contract_address).toLowerCase() === c.address.toLowerCase());
  if (!fromApi) problems.push("resmi API listesinde bu adres YOK");
  else if (fromApi.symbol !== c.symbol) problems.push(`API sembolu farkli: ${fromApi.symbol}`);
  const sameSymbol = api.filter((t) => t.symbol === c.symbol);
  if (sameSymbol.length === 1 && sameSymbol[0].contract_address.toLowerCase() !== c.address.toLowerCase()) {
    problems.push(`API'de ${c.symbol} baska adreste: ${sameSymbol[0].contract_address}`);
  }

  let chain = {};
  try {
    const [symbol, name, decimals] = await Promise.all(
      ["symbol", "name", "decimals"].map((fn) => client.readContract({ address: getAddress(c.address), abi: erc20, functionName: fn }))
    );
    chain = { symbol, name, decimals: Number(decimals) };
    if (symbol !== c.symbol) problems.push(`zincirdeki sembol farkli: ${symbol}`);
    if (fromApi && fromApi.decimals !== undefined && Number(fromApi.decimals) !== chain.decimals) {
      problems.push(`decimals uyusmuyor: API ${fromApi.decimals}, zincir ${chain.decimals}`);
    }
  } catch (e) {
    problems.push(`zincirden okunamadi (${e.shortMessage ?? e.message})`);
  }

  if (problems.length === 0) {
    console.log(`TAMAM  ${c.symbol.padEnd(7)} ${getAddress(c.address)}  "${chain.name}"  decimals ${chain.decimals}`);
    confirmed.push({ symbol: c.symbol, name: chain.name, address: getAddress(c.address), decimals: chain.decimals });
  } else {
    allOk = false;
    console.log(`SORUN  ${c.symbol.padEnd(7)} ${c.address}\n       - ${problems.join("\n       - ")}`);
  }
}

console.log("");
if (allOk) {
  console.log("Altisi da iki kaynakta dogrulandi. Bu ciktiyi Claude'a gonderin.");
  console.log("JSON: " + JSON.stringify(confirmed));
} else {
  console.log("En az bir tokende sorun var. Bu adresler kullanilmayacak; ciktiyi Claude'a gonderin.");
  process.exit(2);
}
