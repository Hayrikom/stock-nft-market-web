import Link from "next/link";

// Bakiye yetmediginde: tokenin alinabilecegi Swap sayfasina goturur (token secili gelir).
export function GetTokenLink({ symbol }: { symbol: string }) {
  return (
    <Link href={`/swap?buy=${encodeURIComponent(symbol)}`} className="text-xs font-medium underline">
      Get {symbol}
    </Link>
  );
}
