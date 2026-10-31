import { APP_ENV, networkConfig } from "../../config/chains";

export function NetworkBadge() {
  const testnet = APP_ENV !== "mainnet";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
        testnet
          ? "border-amber-400/50 text-amber-300"
          : "border-emerald-400/50 text-emerald-300"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          testnet ? "bg-amber-300" : "bg-emerald-300"
        }`}
      />
      {testnet ? (
        <>
          <span className="sm:hidden">Testnet</span>
          <span className="hidden sm:inline">
            Testnet · {networkConfig.chain.name}
          </span>
        </>
      ) : (
        networkConfig.chain.name
      )}
    </span>
  );
}