// Coinbase'in acik (anahtarsiz) tokenize hisse API'si: Base'deki TUM resmi stok tokenlari.
// Sadece sunucuda (route'larda) kullanilir.
const API_URL = "https://api.coinbase.com/v1/tokenized-stocks";
const MAX_PAGES = 30;

export type ApiStock = {
  contract_address: string;
  symbol?: string;
  name?: string;
  nav_price?: number;
  nav_price_updated_at?: string;
};
type ApiPage = { tokens?: ApiStock[]; next_page_token?: string };

export async function fetchTokenizedStocks(): Promise<ApiStock[]> {
  const all: ApiStock[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const url = new URL(API_URL);
    if (pageToken) url.searchParams.set("page_token", pageToken);

    const res = await fetch(url, { next: { revalidate: 60 } });
    if (!res.ok) throw new Error(`upstream status ${res.status}`);

    const data = (await res.json()) as ApiPage;
    all.push(...(data.tokens ?? []));

    pageToken = data.next_page_token;
    if (!pageToken) break;
  }
  return all;
}
