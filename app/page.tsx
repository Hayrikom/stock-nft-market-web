import { MarketListings } from "../components/MarketListings";
import { StockTokensPanel } from "../components/home/StockTokensPanel";
import { Paper } from "../components/shell/Paper";

export default function Home() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 pt-2">
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="flex flex-col gap-3">
          <Paper pin="red" tape className="-rotate-1">
            <h1 className="font-mono text-2xl font-bold tracking-tight sm:text-3xl">
              NFTs, priced in tokenized stocks
            </h1>
            <p className="mt-2 text-sm text-zinc-700 sm:text-base">
              List an NFT for a supported stock token and trade peer to peer on
              Base. The marketplace never holds your NFT or your tokens: they
              move directly between buyer and seller.
            </p>
          </Paper>
          <p className="font-hand -rotate-2 text-3xl text-white/90 sm:ml-6">
            Collect. Trade.
          </p>
        </div>

        <StockTokensPanel />
      </div>

      <MarketListings />
    </div>
  );
}
