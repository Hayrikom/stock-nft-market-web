import { base, baseSepolia } from "viem/chains";
import type { Address, Chain } from "viem";

export type AppEnv = "testnet" | "mainnet";

export type StockTokenConfig = {
  symbol: string;
  name: string;
  address: Address;
  decimals: number;
  // Sadece test tokenlari icin: dolar karsiligini hesaplarken fiyatina bakilacak gercek token
  priceReference?: { address: Address; symbol: string };
  // Kare simge (public/ altinda). Mainnet'te ihracci Coinbase'in resmi simgesi:
  // scripts/fetch-token-icons.mjs ile indirilir.
  icon?: string;
};

export type NetworkConfig = {
  env: AppEnv;
  chain: Chain;
  rpcUrl: string;
  marketplace: Address | null;
  stockTokens: StockTokenConfig[];
  demoNft: Address | null; // sadece testnet: MockNFT
  studioFactory: Address | null; // Studio koleksiyon fabrikasi (tek gorselli koleksiyonlar)
  dropFactory: Address | null; // Studio drop fabrikasi (her NFT'si farkli, acilisli koleksiyonlar)
  // Mint fazli (OG / WL / Public) fabrikalar. Ikisi de ayarliysa YENI basvurular fazli olur;
  // eski fabrikalardaki koleksiyonlar okunmaya ve calismaya devam eder.
  phasedEditionFactory: Address | null;
  phasedDropFactory: Address | null;
};

// ---------- Testnet: Base Sepolia (84532) ----------
const testnet: NetworkConfig = {
  env: "testnet",
  chain: baseSepolia,
  rpcUrl:
    process.env.NEXT_PUBLIC_BASE_SEPOLIA_RPC_URL ??
    baseSepolia.rpcUrls.default.http[0],
  marketplace: "0x4E4328Cb5588cb04c994aad6E612dF8542611f47",
    stockTokens: [
    {
      symbol: "MockNVDA",
      name: "Mock NVIDIA",
      address: "0xf78b8c9A9Ba7cCa045A92bDcE22dBf5B78798dbd",
      decimals: 18,
    },
    {
      symbol: "MockAAPL",
      name: "Mock Apple",
      address: "0x31c9d8902671792362b1430FdaE0f39ebBD409f7",
      decimals: 18,
    },
    {
      symbol: "MockGOOGL",
      name: "Mock Google",
      address: "0xE720c1a586f8983c3B44D33a9E9c8Bf9158de566",
      decimals: 18,
    },
    {
      symbol: "MockTSLA",
      name: "Mock Tesla",
      address: "0xFC1C31ae3BD7F436DFDC109904796B68015daFe7",
      decimals: 18,
    },
            {
      symbol: "TestNVDAc",
      name: "Test NVIDIA B20",
      address: "0xB2000000000000000000009474eeB6397e9F6D0C",
      decimals: 8,
      priceReference: {
        address: "0xb20000000000000000000078ee7ce2fE4908108C",
        symbol: "NVDAc",
      },
    },
  ],
  demoNft: "0x833E0e1eA6861EE38f44D985cb18683c4E3fe94E",
  studioFactory: "0xa571F2832D2f0e0864F36dCC386c07160f3B4ce0",
  // DropFactory, 17 Aralik 2026; VerifyDropFactory.s.sol "All checks passed."
  dropFactory: "0x5A87561acae3a429D47B5008DDC60C518Fd87738",
  // Fazli fabrikalar, 18 Aralik 2026; VerifyPhasedFactories.s.sol "All checks passed."
  phasedEditionFactory: "0x2d42dD912b7D3F523b2Ad04481128E3584d64889",
  phasedDropFactory: "0x15E741D59542A7506A68D1c94e60542febdd31c4",
};

// ---------- Mainnet: Base (8453) ----------
// Token adresleri resmi kaynaklardan dogrulandi (base.org/assets, Coinbase tokenized-stocks API ve zincir;
// scripts/verify-mainnet-tokens.mjs, 9 Aralik 2026). Marketplace ve fabrika 11-12 Aralik 2026'da deploy edildi;
// VerifyDeployment.s.sol "All checks passed." verdi.
const mainnet: NetworkConfig = {
  env: "mainnet",
  chain: base,
  rpcUrl: process.env.NEXT_PUBLIC_BASE_RPC_URL ?? base.rpcUrls.default.http[0],
  marketplace: "0x3a452CaBe9bb2D4dC7e27865C5AAe9Fa92631171",
  stockTokens: [
    { symbol: "NVDAc", name: "NVIDIA", address: "0xb20000000000000000000078ee7ce2fE4908108C", decimals: 8, icon: "/tokens/NVDAc.png" },
    { symbol: "AAPLc", name: "Apple", address: "0xb200000000000000000000C2e324d24d7eEcd1fb", decimals: 8, icon: "/tokens/AAPLc.png" },
    { symbol: "MSFTc", name: "Microsoft", address: "0xB200000000000000000000Ab99cFa739E253872B", decimals: 8, icon: "/tokens/MSFTc.png" },
    { symbol: "METAc", name: "Meta", address: "0xb2000000000000000000008bC8786B856E61707C", decimals: 8, icon: "/tokens/METAc.png" },
    { symbol: "AMZNc", name: "Amazon", address: "0xb200000000000000000000d9192b6B456483C2E8", decimals: 8, icon: "/tokens/AMZNc.png" },
    { symbol: "GOOGLc", name: "Alphabet", address: "0xb2000000000000000000002D0BA3164cc74f58B7", decimals: 8, icon: "/tokens/GOOGLc.png" },
  ],
  demoNft: null,
  studioFactory: "0x370B1347D5c22A19aBEf6d1000991c37886E0921",
  // DropFactory, 17 Aralik 2026; VerifyDropFactory.s.sol "All checks passed."
  dropFactory: "0x2cCc46A2569763D7bE3cE70D586AEF26816882Da",
  // Fazli fabrikalar, 19 Aralik 2026; VerifyPhasedFactories.s.sol "All checks passed."
  phasedEditionFactory: "0x532767D0c8BfAe4a60adf2D26746ECa6708175A2",
  phasedDropFactory: "0x426Bee525FD824AF4a485d9d05eCdBD6A5472661",
};

const EXPECTED_CHAIN_ID: Record<AppEnv, number> = {
  testnet: 84532,
  mainnet: 8453,
};

function resolveEnv(): AppEnv {
  const value = process.env.NEXT_PUBLIC_APP_ENV;
  if (value === undefined || value === "testnet") return "testnet";
  if (value === "mainnet") return "mainnet";
  throw new Error(`Gecersiz NEXT_PUBLIC_APP_ENV degeri: ${value}`);
}

export const APP_ENV: AppEnv = resolveEnv();
export const networkConfig: NetworkConfig =
  APP_ENV === "mainnet" ? mainnet : testnet;
export const EXPECTED_CHAIN: Chain = networkConfig.chain;

// ---------- Guvenlik kontrolleri (uygulama acilirken calisir) ----------

// 1) Secilen ortamin chain ID'si beklenenle ayni mi?
if (networkConfig.chain.id !== EXPECTED_CHAIN_ID[APP_ENV]) {
  throw new Error(
    `Ag ayari hatali: ${APP_ENV} icin chain ${EXPECTED_CHAIN_ID[APP_ENV]} bekleniyor, ${networkConfig.chain.id} bulundu.`
  );
}

// 2) Mainnet ayarinda hicbir test adresi bulunmamali.
function collectAddresses(cfg: NetworkConfig): string[] {
  return [
    cfg.marketplace,
    cfg.demoNft,
    cfg.studioFactory,
    cfg.dropFactory,
    cfg.phasedEditionFactory,
    cfg.phasedDropFactory,
    ...cfg.stockTokens.map((t) => t.address),
  ]
    .filter((a): a is Address => a !== null)
    .map((a) => a.toLowerCase());
}

const testAddresses = new Set(collectAddresses(testnet));
for (const address of collectAddresses(mainnet)) {
  if (testAddresses.has(address)) {
    throw new Error(`Mainnet ayarinda test adresi bulundu: ${address}`);
  }
}

// ---------- Yardimcilar ----------

export function isExpectedChain(chainId: number | undefined): boolean {
  return chainId === networkConfig.chain.id;
}

export function findStockToken(address: string): StockTokenConfig | undefined {
  return networkConfig.stockTokens.find(
    (t) => t.address.toLowerCase() === address.toLowerCase()
  );
}
// Fazli fabrikalar acik mi? (Yeni Studio basvurulari fazli olur.)
export function phasesEnabled(): boolean {
  return networkConfig.phasedEditionFactory !== null && networkConfig.phasedDropFactory !== null;
}
