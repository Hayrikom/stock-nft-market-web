import { NextResponse } from "next/server";
import { buildTicker } from "../../../lib/ticker";
import { fetchTokenizedStocks } from "../../../lib/tokenizedStocks";

export const revalidate = 60;

// Borsa seridi: Base'deki tum resmi stok tokenlari. Referans fiyati olmayan tokenlar fiyatsiz doner.
export async function GET() {
  try {
    return NextResponse.json({ items: buildTicker(await fetchTokenizedStocks(), Date.now()) });
  } catch {
    return NextResponse.json({ items: [] }, { status: 502 });
  }
}
