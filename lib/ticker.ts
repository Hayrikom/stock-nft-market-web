import type { ApiStock } from "./tokenizedStocks";

// price null: API'de referans fiyati yok ya da cok eski; seritte sirket adi gosterilir.
export type TickerItem = { symbol: string; name: string; price: number | null };

const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000; // useTokenPrices ile ayni sinir
const PLAIN_PER_PRICED = 3;

// "NVIDIA Corporation" -> "NVIDIA", "Rocket Companies, Inc." -> "Rocket Companies"
function shortName(name: string): string {
  const cut = name.replace(/,?\s+(incorporated|inc|corporation|corp|company|co|plc|ltd|limited|n\.v|s\.a)\.?$/i, "").trim();
  return cut.length > 26 ? `${cut.slice(0, 25).trimEnd()}…` : cut;
}

// Fiyati olanlar serit boyunca aralara dagitilir (her 3 fiyatsiz tokenda bir), boylece ekranda
// hep fiyat gorunur. Her token en az bir kez gecer; fiyatlilar tur icinde tekrar edebilir.
export function buildTicker(stocks: ApiStock[], now: number): TickerItem[] {
  const priced: TickerItem[] = [];
  const plain: TickerItem[] = [];
  const seen = new Set<string>();
  for (const s of stocks) {
    if (!s.symbol || seen.has(s.symbol)) continue;
    seen.add(s.symbol);
    const age = s.nav_price_updated_at ? now - Date.parse(s.nav_price_updated_at) : NaN;
    const fresh = typeof s.nav_price === "number" && s.nav_price > 0 && Number.isFinite(age) && age <= MAX_AGE_MS;
    const item = { symbol: s.symbol, name: shortName(s.name ?? ""), price: fresh ? (s.nav_price as number) : null };
    (fresh ? priced : plain).push(item);
  }
  const bySymbol = (a: TickerItem, b: TickerItem) => a.symbol.localeCompare(b.symbol);
  priced.sort(bySymbol);
  plain.sort(bySymbol);
  if (priced.length === 0) return plain;

  const out: TickerItem[] = [];
  const slots = Math.max(priced.length, Math.ceil(plain.length / PLAIN_PER_PRICED));
  for (let i = 0; i < slots; i++) {
    out.push(priced[i % priced.length]);
    out.push(...plain.slice(i * PLAIN_PER_PRICED, (i + 1) * PLAIN_PER_PRICED));
  }
  return out;
}
