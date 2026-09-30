import { ConnectWallet } from "../components/ConnectWallet";
import { MarketListings } from "../components/MarketListings";
import { MyNfts } from "../components/MyNfts";
import { WalletPanel } from "../components/WalletPanel";
import { APP_ENV, networkConfig } from "../config/chains";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 p-4 sm:p-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold sm:text-2xl">Stock NFT Market</h1>
          <p className="text-sm text-zinc-500">
            Buy and sell NFTs with tokenized stocks on Base
          </p>
        </div>
        <ConnectWallet />
      </header>

      <section className="rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
        <p>
          Environment: <b>{APP_ENV}</b>
        </p>
        <p>
          Network: {networkConfig.chain.name} (chain ID {networkConfig.chain.id})
        </p>
        <p className="break-all">
          Marketplace: {networkConfig.marketplace ?? "not deployed yet"}
        </p>
      </section>

      <MarketListings />
      <WalletPanel />
      <MyNfts />
    </main>
  );
}