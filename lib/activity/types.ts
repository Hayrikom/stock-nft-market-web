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

export type SalesTotal = { paymentToken: string; sales: number; volume: string };

export type ActivityResponse = { items: ActivityItem[]; totals: SalesTotal[]; status: string };
