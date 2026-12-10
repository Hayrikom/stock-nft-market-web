import { ConnectWallet } from "../ConnectWallet";
import { Logo } from "./Logo";
import { NetworkBadge } from "./NetworkBadge";

// Not: bilerek "sticky" degil. Cuzdan pencereleri bu cubugun icinde acildigi icin,
// sticky olsaydi pencere sayfa ogelerinin arkasinda kalabilirdi.
export function TopBar() {
  return (
    <header className="flex items-start gap-3 bg-[#0c0d0f] px-4 py-3 sm:px-8">
      <div className="md:hidden">
        <Logo size={48} />
      </div>

      <div className="hidden min-w-0 flex-1 md:block">
        <input
          type="search"
          disabled
          placeholder="Search collections, NFTs... (coming soon)"
          aria-label="Search (coming soon)"
          className="w-full max-w-md cursor-not-allowed rounded-full bg-white/10 px-4 py-2.5 text-sm text-white placeholder:text-white/45"
        />
      </div>

      <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
        <NetworkBadge />
        <div className="topbar-wallet">
          <ConnectWallet />
        </div>
      </div>
    </header>
  );
}