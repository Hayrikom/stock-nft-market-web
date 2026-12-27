import { SwapGuide } from "../../components/SwapGuide";

export const metadata = {
  title: "Swap | Stoock",
};

// /swap?buy=AAPLc : alinacak token secili gelir
export default async function SwapPage({ searchParams }: { searchParams: Promise<{ buy?: string | string[] }> }) {
  const { buy } = await searchParams;
  return <SwapGuide initialBuy={typeof buy === "string" ? buy : undefined} />;
}
