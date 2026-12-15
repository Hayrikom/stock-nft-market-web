import { APP_ENV } from "../../config/chains";
import { MAINNET_SITE_URL } from "../../config/links";

// Sadece testnet sitesinde gorunur: ziyaretciyi gercek (mainnet) pazar yerine yonlendirir.
export function MainnetBanner() {
  if (APP_ENV !== "testnet") return null;

  const host = new URL(MAINNET_SITE_URL).host;

  return (
    <div className="border-b border-emerald-400/25 bg-emerald-950 px-4 py-2 text-[13px] text-emerald-50 sm:px-8">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-2 font-medium">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-300" />
          Stoock is now live on Base mainnet.
        </span>
        <span className="text-emerald-100/70">
          This is the testnet version, for testing only.
        </span>
        <a
          href={MAINNET_SITE_URL}
          className="ml-auto inline-flex items-center gap-1 rounded-full bg-emerald-300 px-3 py-1 text-[12px] font-semibold text-emerald-950 hover:bg-emerald-200"
        >
          Go to {host} <span aria-hidden="true">→</span>
        </a>
      </div>
    </div>
  );
}
