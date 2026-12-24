import Link from "next/link";
import { APP_ENV, networkConfig } from "../../config/chains";
import { MAINNET_SITE_URL, X_URL } from "../../config/links";
import { Chalk, P } from "../home/Doodles";

// Uygunluk bildiriminin son kontrol tarihi. Resmi kaynaklar (Base stocks sayfasi ve
// token prospektusleri) yeniden kontrol edildiginde bu tarihi guncelleyin.
const ELIGIBILITY_CHECKED = "7 November 2026";

// Not: Bu metin sadece Coinbase Tokenized Stocks icin yazildi. Baska bir ihracci
// (ornegin baska bir stok token) eklenirse metin ve kaynak baglantisi gozden gecirilmeli.
// Gorunum: kagit not degil, ince bir cizgiyle ayrilmis kucuk bir alt bilgi.
export function SiteNotes() {
  const marketplace = networkConfig.marketplace;
  const explorer = networkConfig.chain.blockExplorers?.default.url;

  return (
    <footer className="mx-auto mt-16 flex max-w-5xl items-end gap-6 border-t border-black/25 pt-4 text-[11px] leading-snug text-slate-900">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 md:max-w-3xl">
        {APP_ENV !== "mainnet" && (
          <p>
            <b>Testnet.</b> Tokens and NFTs on this network have no real value.
            The live marketplace runs on Base mainnet at{" "}
            <a href={MAINNET_SITE_URL} className="underline hover:text-black">
              {new URL(MAINNET_SITE_URL).host}
            </a>
            .
          </p>
        )}
        <p>
          <b>Eligibility and risk notice.</b> Coinbase Tokenized Stocks are
          issued by Coinbase and offered under Regulation S. They are not
          available to U.S. persons or to persons in other restricted
          jurisdictions. Whether you may hold or trade them depends on the
          prospectus published by the issuer and on the laws where you live.
          This marketplace does not check or guarantee your eligibility. The
          token contracts can block or freeze transfers, so some trades may
          fail.
        </p>
        <p>
          USD values are reference values from the token issuer, not live market
          prices. Nothing on this site is investment advice. This site is not
          affiliated with Coinbase, Base or the companies shown.
        </p>
        <p>
          Source:{" "}
          <a
            href="https://www.base.org/stocks"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-black"
          >
            base.org/stocks
          </a>{" "}
          (prospectus for each token). Last checked {ELIGIBILITY_CHECKED}.
        </p>
        {marketplace && (
          <p className="break-all">
            Marketplace contract:{" "}
            {explorer ? (
              <a
                href={`${explorer}/address/${marketplace}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono underline hover:text-black"
              >
                {marketplace}
              </a>
            ) : (
              <span className="font-mono">{marketplace}</span>
            )}
          </p>
        )}
      </div>

      {/* Sag alt kose: tebesirle yazilmis FAQ ve X logosu */}
      <div className="ml-auto flex shrink-0 flex-col items-center gap-3 sm:flex-row sm:gap-5">
        <Link
          href="/faq"
          className="-rotate-3 font-hand text-3xl leading-none text-white/85 transition hover:scale-110 hover:text-white"
        >
          FAQ
          <Chalk box="0 0 60 10" className="-mt-0.5 h-2 w-full">
            <P d="M3 6C14 2 24 8 34 4S50 3 57 6" />
          </Chalk>
        </Link>
        <a
          href={X_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Stoock on X"
          title="Stoock on X"
          className="rotate-3 transition-transform hover:scale-110"
        >
          <Chalk box="0 0 80 80" className="h-9 w-9">
            <g strokeWidth={4.6}>
              <P d="M8 9C14 7 20 8 27 8L72 71C66 73 59 72 53 72Z" />
              <P d="M69 8C61 18 53 26 45 34" />
              <P d="M35 45C27 54 18 63 10 72" />
            </g>
          </Chalk>
        </a>
      </div>
    </footer>
  );
}
