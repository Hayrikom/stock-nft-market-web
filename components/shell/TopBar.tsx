import { ConnectWallet } from "../ConnectWallet";
import { Logo } from "./Logo";
import { NetworkBadge } from "./NetworkBadge";
import { SearchBox } from "./SearchBox";

// Not: bilerek "sticky" degil. Cuzdan pencereleri bu cubugun icinde acildigi icin,
// sticky olsaydi pencere sayfa ogelerinin arkasinda kalabilirdi.
export function TopBar() {
  return (
    <header className="bar flex flex-wrap items-start gap-3 md:flex-nowrap bg-[#0c0d0f] px-4 py-3 sm:px-8">
      <div className="md:hidden">
        <Logo size={48} />
      </div>

      {/* Telefonda ikinci satirda tam genislikte, masaustunde solda */}
      <div className="order-last min-w-0 basis-full md:order-none md:flex-1 md:basis-0">
        <SearchBox />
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