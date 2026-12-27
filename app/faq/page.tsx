import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { FaqMargins, FaqNoteDoodle } from "../../components/shell/PageDoodles";
import { Paper } from "../../components/shell/Paper";
import { networkConfig } from "../../config/chains";
import { X_URL } from "../../config/links";

export const metadata: Metadata = {
  title: "FAQ | Stoock",
  description: "How Stoock works: stock tokens, minting, buying, selling, fees and risks.",
};

// Kurallar kontratlardan alinmistir. Platform ucreti degisirse (setFeeBps) "fees" cevabi da guncellenmeli.

type Question = { q: string; a: ReactNode; open?: boolean };
type Group = { id: string; title: string; pin: "red" | "blue" | "green" | "yellow"; tilt: string; items: Question[] };

const link = "font-medium underline hover:text-black";

function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={link}>
      {children}
    </a>
  );
}

const symbols = networkConfig.stockTokens.map((t) => t.symbol);
const tokenList = `${symbols.slice(0, -1).join(", ")} and ${symbols[symbols.length - 1]}`;

const GROUPS: Group[] = [
  {
    id: "start",
    title: "Getting started",
    pin: "red",
    tilt: "-rotate-[0.4deg]",
    items: [
      {
        q: "What is Stoock?",
        open: true,
        a: <p>An NFT marketplace on Base where everything is priced in tokenized stocks. You mint, buy and sell NFTs with tokens like NVDAc and AAPLc.</p>,
      },
      {
        q: "How do I start?",
        a: (
          <ol className="flex list-decimal flex-col gap-1.5 pl-5">
            <li>Connect a wallet with a little ETH on Base for network fees.</li>
            <li>
              Get stock tokens on the{" "}
              <Link href="/swap" className={link}>
                Swap page
              </Link>
              .
            </li>
            <li>Open a collection. Mint gets you a new NFT, For sale shows NFTs listed by other holders.</li>
            <li>
              To sell, go to{" "}
              <Link href="/profile" className={link}>
                Profile
              </Link>
              , pick an NFT and set your price.
            </li>
          </ol>
        ),
      },
      {
        q: "Which wallets can I use?",
        a: <p>Base Account, MetaMask and other browser wallets. Most mobile wallets work through WalletConnect.</p>,
      },
      {
        q: "Do I need ETH?",
        a: <p>Yes, a small amount on Base. It pays the network fee for each transaction. NFTs themselves are paid for in stock tokens.</p>,
      },
    ],
  },
  {
    id: "tokens",
    title: "Stock tokens",
    pin: "blue",
    tilt: "rotate-[0.3deg]",
    items: [
      {
        q: "What are stock tokens?",
        a: (
          <p>
            Tokens on Base issued by Coinbase. According to{" "}
            <Out href="https://www.base.org/stocks">base.org/stocks</Out>, each one is backed 1:1 by a real share held in
            custody. NVDAc follows NVIDIA, AAPLc follows Apple. You don&apos;t need a whole one: prices can be a small
            fraction, like 0.01 NVDAc.
          </p>
        ),
      },
      {
        q: "Which tokens does Stoock accept?",
        a: <p>{tokenList}. Each collection or listing asks for one of them.</p>,
      },
      {
        q: "Who can use them?",
        a: (
          <p>
            They are not available to U.S. persons or to persons in other restricted jurisdictions. Whether you may hold
            or trade them depends on the issuer&apos;s prospectus and on your local laws. Stoock does not check this for you.
          </p>
        ),
      },
      {
        q: "Does owning an NFT mean I own the stock?",
        a: <p>No. The stock token is only what you pay with. An NFT gives you no share, dividend or claim on a company.</p>,
      },
    ],
  },
  {
    id: "minting",
    title: "Minting and buying",
    pin: "green",
    tilt: "-rotate-[0.3deg]",
    items: [
      {
        q: "What are mint phases?",
        a: (
          <p>
            Some collections open in steps, for example OG, then WL (allowlist), then Public. Each phase has its own time,
            price and limit per wallet. The collection page shows which phase is open and whether your wallet is on the list.
          </p>
        ),
      },
      {
        q: "Why do all NFTs in a collection look the same?",
        a: (
          <p>
            Some collections share one image on purpose. Others are hidden until the reveal: once the mint ends or sells
            out, images are assigned at random. Nobody can pick or know in advance which one they get.
          </p>
        ),
      },
      {
        q: "Why do I confirm twice?",
        a: <p>First you allow the exact amount for this purchase, never more. Then you mint or buy the NFT.</p>,
      },
      {
        q: "Why did my transaction fail?",
        a: (
          <p>
            Usually there are not enough stock tokens or ETH in the wallet, someone else bought the NFT first, or the mint
            phase just ended. Stock tokens can also block transfers for some wallets.
          </p>
        ),
      },
    ],
  },
  {
    id: "selling",
    title: "Selling and fees",
    pin: "yellow",
    tilt: "rotate-[0.4deg]",
    items: [
      {
        q: "Does my NFT leave my wallet when I list it?",
        a: <p>No. It stays in your wallet until someone buys it, and you can cancel the listing at any time.</p>,
      },
      {
        q: "When do I get paid?",
        a: <p>Right away. When someone buys, the stock tokens go straight to your wallet in the same transaction.</p>,
      },
      {
        q: "What are the fees?",
        a: (
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li>
              <b>Marketplace: 0% right now.</b> If this changes, the new rate applies only to new listings. You see the rate
              before you buy.
            </li>
            <li>
              <b>Mint: 0% right now.</b> The rate is fixed for each collection when it is created.
            </li>
            <li>
              <b>Swap: 0% from Stoock.</b> Prices come from KyberSwap and already include the fees of the exchanges it uses.
            </li>
            <li>
              <b>Network:</b> a small amount of ETH for each transaction. It does not go to Stoock.
            </li>
          </ul>
        ),
      },
    ],
  },
  {
    id: "safety",
    title: "Safety and creators",
    pin: "red",
    tilt: "-rotate-[0.3deg]",
    items: [
      {
        q: "Can I lose money?",
        a: <p>Yes. NFTs and stock tokens can both lose value, and an NFT may never find a buyer. Transactions can&apos;t be undone.</p>,
      },
      {
        q: "Are the contracts audited?",
        a: <p>Not by an independent auditor yet. The code is verified on Basescan, so anyone can read it.</p>,
      },
      {
        q: "Does Stoock hold my NFTs or tokens?",
        a: <p>No. They move directly between buyer and seller. Stoock will never ask for your seed phrase or private key.</p>,
      },
      {
        q: "Can I launch my own collection?",
        a: (
          <p>
            Yes, with 100 to 10,000 NFTs. Apply in{" "}
            <Link href="/studio" className={link}>
              Studio
            </Link>
            . Every application is reviewed by hand.
          </p>
        ),
      },
      {
        q: "Is Stoock part of Coinbase or Base?",
        a: <p>No. Stoock is independent and is not affiliated with Coinbase, Base or the companies shown.</p>,
      },
    ],
  },
];

export default function FaqPage() {
  return (
    <div className="relative mx-auto grid w-full max-w-5xl grid-cols-[minmax(0,1fr)] gap-8 pt-2 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start">
      <FaqMargins />
      <div className="flex flex-col gap-8 lg:sticky lg:top-8">
        <Paper pin="yellow" tape className="-rotate-1">
          <h1 className="font-mono text-2xl font-bold tracking-tight">FAQ</h1>
          <p className="mt-1 text-sm text-zinc-700">How Stoock works, in short answers.</p>
          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm lg:flex-col">
            {GROUPS.map((g) => (
              <li key={g.id}>
                <a href={`#${g.id}`} className={link}>
                  {g.title}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-zinc-500/30 pt-3 text-xs text-zinc-700">
            Still have a question? Ask <Out href={X_URL}>@stoocknft on X</Out>.
          </p>
        </Paper>
        <FaqNoteDoodle />
      </div>

      <div className="flex flex-col gap-8">
        {GROUPS.map((g) => (
          <section key={g.id} id={g.id} aria-labelledby={`${g.id}-title`} className="scroll-mt-6">
            <Paper pin={g.pin} className={g.tilt}>
              <h2 id={`${g.id}-title`} className="font-mono text-lg font-bold">
                {g.title}
              </h2>
              <div className="mt-2 divide-y divide-zinc-500/30">
                {g.items.map((item) => (
                  <details key={item.q} open={item.open} className="group">
                    <summary className="flex cursor-pointer list-none items-center gap-3 py-3 font-mono text-sm font-bold hover:text-black sm:text-base [&::-webkit-details-marker]:hidden">
                      <span
                        aria-hidden
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[#ffe27a] text-lg leading-none text-[#2b2510] shadow-sm transition-transform group-open:rotate-45 motion-reduce:transition-none"
                      >
                        +
                      </span>
                      {item.q}
                    </summary>
                    <div className="pb-4 pl-9 text-sm leading-relaxed text-zinc-800">{item.a}</div>
                  </details>
                ))}
              </div>
            </Paper>
          </section>
        ))}
      </div>
    </div>
  );
}
