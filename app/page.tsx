import Link from "next/link";
import { MarketListings, MarketplaceNote } from "../components/MarketListings";
import { ArrowToCards, MarginDoodles, Motto } from "../components/home/Doodles";
import { LaunchesNote } from "../components/home/LaunchesNote";
import { StockTokensPanel } from "../components/home/StockTokensPanel";
import { TopCollections } from "../components/home/TopCollections";
import { Paper } from "../components/shell/Paper";

// Masaustunde: sol sutunda hero + Marketplace notu, sag sutunda Stock Tokens;
// altta polaroid ilanlar, sonra Launches (Studio koleksiyonlari) ve en altta Top Collections.
// Telefonda hepsi alt alta: hero, Stock Tokens, Marketplace, polaroidler, Launches, Top Collections.
export default function Home() {
  return (
    <div className="relative mx-auto grid w-full max-w-5xl gap-8 pt-2 lg:grid-cols-[1fr_20rem] lg:items-start">
      <MarginDoodles />
      <div className="flex flex-col gap-3 lg:col-start-1 lg:row-start-1">
        <Paper pin="red" tape className="-rotate-1">
          <h1 className="font-mono text-2xl font-bold tracking-tight sm:text-3xl">
            NFTs, priced in tokenized stocks
          </h1>
          <p className="mt-2 text-sm text-zinc-700 sm:text-base">
            List an NFT for a supported stock token and trade peer to peer on
            Base. The marketplace never holds your NFT or your tokens: they
            move directly between buyer and seller.
          </p>
          <p className="mt-3 text-sm">
            New here?{" "}
            <Link href="/faq" className="font-medium underline">
              See how it works
            </Link>
          </p>
        </Paper>
        <Motto />
      </div>

      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <StockTokensPanel />
      </div>

      <div className="relative lg:col-start-1 lg:row-start-2">
        <MarketplaceNote />
        <ArrowToCards />
      </div>

      <div className="lg:col-span-2 lg:row-start-3">
        <MarketListings />
      </div>

      <div className="empty:hidden lg:col-span-2 lg:row-start-4">
        <LaunchesNote />
      </div>

      <div className="lg:col-span-2 lg:row-start-5">
        <TopCollections />
      </div>
    </div>
  );
}
