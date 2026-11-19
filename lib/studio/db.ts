import { neon } from "@neondatabase/serverless";

// Etiketli sablon (tagged template) olarak calisan basit sorgu fonksiyonu.
// Degerler SQL metnine yapistirilmaz, parametre olarak gonderilir (SQL enjeksiyonuna karsi).
export type Sql = (
  strings: TemplateStringsArray,
  ...values: unknown[]
) => Promise<Record<string, unknown>[]>;

export function getSql(): Sql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL ayarlanmamis.");
  return neon(url) as unknown as Sql;
}
