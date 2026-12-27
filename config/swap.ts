import type { Address } from "viem";
import { networkConfig, type StockTokenConfig } from "./chains";

// Site ici takas (KyberSwap aggregator). Sadece mainnet; varsayilan olarak KAPALI.
// Acma/kapama sunucu ayariyla yapilir (Vercel > Environment Variables):
//   SWAP_MODE            off (varsayilan) | preview (sadece asagidaki cuzdanlar gorur) | on
//   SWAP_PREVIEW_WALLETS preview icin cuzdan adresleri, virgulle ayrilmis

export const NATIVE: Address = "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE"; // KyberSwap'in ETH icin kullandigi adres

// KyberSwap MetaAggregationRouterV2 (Base). Izin SADECE bu adrese verilir, islem SADECE bu adrese gonderilir.
export const KYBER_ROUTER: Address = "0x6131B5fae19EA4f9D964eAc0408E4408b66337b5";

export const SWAP_TOKENS: StockTokenConfig[] = [
  { symbol: "ETH", name: "Ethereum", address: NATIVE, decimals: 18 },
  { symbol: "USDC", name: "USD Coin", address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6 },
  ...networkConfig.stockTokens,
];

export function findSwapToken(address: string): StockTokenConfig | undefined {
  return SWAP_TOKENS.find((t) => t.address.toLowerCase() === address.toLowerCase());
}

export const isNative = (address: string) => address.toLowerCase() === NATIVE.toLowerCase();

export const SLIPPAGE_OPTIONS = [50, 100, 200] as const; // on binde: %0.5, %1, %2
export const MAX_SLIPPAGE_BPS = 200;

// Tokenize hisseler ABD'de ve kisitli ulkelerde sunulamaz; ihracci tam liste yayinlamiyor.
// Bu liste asgari tutulmustur: ABD ve topraklari + kapsamli yaptirim ulkeleri + FATF yuksek riskli ulkeler.
// Acmadan once hukuki gorus alinip guncellenmeli (Turkiye dahil).
export const BLOCKED_COUNTRIES = new Set([
  "US", "PR", "GU", "VI", "AS", "MP", "UM", // ABD
  "CU", "IR", "KP", "SY", "MM",
]);
// Ulke-bolge (ISO 3166-2): Kirim, Sivastopol, Donetsk, Luhansk
export const BLOCKED_REGIONS = new Set(["UA-43", "UA-40", "UA-14", "UA-09"]);
