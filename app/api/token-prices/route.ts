import { NextResponse } from "next/server";

const API_URL = "https://api.coinbase.com/v1/tokenized-stocks";
const MAX_PAGES = 10;

type ApiToken = {
  contract_address: string;
  nav_price?: number;
  nav_price_updated_at?: string;
};
type ApiPage = { tokens?: ApiToken[]; next_page_token?: string };

export const revalidate = 60;

// Coinbase'in acik (anahtarsiz) tokenize hisse API'sinden fiyatlari ceker.
// Sadece nav_price ve guncelleme zamani olan tokenlar donulur; fiyat uydurulmaz.
export async function GET() {
  const prices: Record<string, { nav: number; updatedAt: string }> = {};

  try {
    let pageToken: string | undefined;
    for (let page = 0; page < MAX_PAGES; page++) {
      const url = new URL(API_URL);
      if (pageToken) url.searchParams.set("page_token", pageToken);

      const res = await fetch(url, { next: { revalidate: 60 } });
      if (!res.ok) throw new Error(`upstream status ${res.status}`);

      const data = (await res.json()) as ApiPage;
      for (const token of data.tokens ?? []) {
        if (typeof token.nav_price === "number" && token.nav_price_updated_at) {
          prices[token.contract_address.toLowerCase()] = {
            nav: token.nav_price,
            updatedAt: token.nav_price_updated_at,
          };
        }
      }

      pageToken = data.next_page_token;
      if (!pageToken) break;
    }
    return NextResponse.json({ generatedAt: new Date().toISOString(), prices });
  } catch {
    return NextResponse.json({ prices: {} }, { status: 502 });
  }
}