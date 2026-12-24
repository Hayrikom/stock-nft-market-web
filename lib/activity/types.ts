export type ActivityItem = {
  id: string;
  kind: "mint" | "sale";
  collection: string;
  collectionName: string | null;
  tokenId: string; // mint'te ilk numara
  quantity: number;
  price: string; // odenen toplam, tokenin en kucuk birimiyle
  paymentToken: string | null;
  from: string | null; // satista satici
  to: string; // alici ya da mint eden
  txHash: string;
  at: string; // ISO zaman
};

// Bir cuzdanin islemleri (profil sayfasi). Tur, cuzdanin acisindandir.
export type WalletKind = "mint" | "bought" | "sold" | "listed" | "sent" | "received";
export type WalletFilter = "all" | "mints" | "sales" | "listings" | "sends";
export const WALLET_FILTERS: Record<WalletFilter, WalletKind[]> = {
  all: ["mint", "bought", "sold", "listed", "sent", "received"],
  mints: ["mint"],
  sales: ["bought", "sold"],
  listings: ["listed"],
  sends: ["sent", "received"],
};

export type WalletItem = {
  id: string;
  kind: WalletKind;
  collection: string;
  collectionName: string | null;
  tokenId: string;
  quantity: number;
  amount: string | null; // odenen (mint, bought), ele gecen (sold) ya da istenen (listed); sent/received'da null
  paymentToken: string | null;
  other: string | null; // karsi taraf
  txHash: string;
  at: string;
};

export type WalletResponse = { items: WalletItem[]; more: boolean };

export type SalesTotal = { paymentToken: string; sales: number; volume: string };

export type ActivityResponse = { items: ActivityItem[]; totals: SalesTotal[]; status: string };
