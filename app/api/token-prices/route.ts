import { NextResponse } from "next/server";
import { fetchTokenizedStocks } from "../../../lib/tokenizedStocks";

export const revalidate = 60;

// Coinbase'in acik (anahtarsiz) tokenize hisse API'sinden fiyatlari ceker.
// Sadece nav_price ve guncelleme zamani olan tokenlar donulur; fiyat uydurulmaz.
export async function GET() {
  const prices: Record<string, { nav: number; updatedAt: string }> = {};

  try {
    for (const token of await fetchTokenizedStocks()) {
      if (typeof token.nav_price === "number" && token.nav_price_updated_at) {
        prices[token.contract_address.toLowerCase()] = {
          nav: token.nav_price,
          updatedAt: token.nav_price_updated_at,
        };
      }
    }
    return NextResponse.json({ generatedAt: new Date().toISOString(), prices });
  } catch {
    return NextResponse.json({ prices: {} }, { status: 502 });
  }
}
