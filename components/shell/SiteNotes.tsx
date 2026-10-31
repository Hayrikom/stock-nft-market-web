import { APP_ENV, networkConfig } from "../../config/chains";
import { Paper } from "./Paper";

export function SiteNotes() {
  const marketplace = networkConfig.marketplace;
  const explorer = networkConfig.chain.blockExplorers?.default.url;

  return (
    <Paper tape className="mx-auto mt-10 max-w-3xl rotate-[0.4deg]">
      <div className="flex flex-col gap-2 text-xs text-zinc-700">
        {APP_ENV !== "mainnet" && (
          <p>
            <b className="text-amber-700">Testnet.</b> Tokens and NFTs on this
            network have no real value.
          </p>
        )}
        <p>
          Tokenized stocks are issued by third parties and are not available in
          every country. Check that you are eligible before you trade.{" "}
          <a
            href="https://www.base.org/stocks"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-black"
          >
            Issuer information
          </a>
        </p>
        <p>
          USD values are reference values from the token issuer, not live market
          prices. Nothing on this site is investment advice.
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
    </Paper>
  );
}