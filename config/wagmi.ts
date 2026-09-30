import { createConfig, http } from "wagmi";
import { base, baseSepolia } from "wagmi/chains";
import {
  baseAccount,
  injected,
  metaMask,
  walletConnect,
} from "wagmi/connectors";
import { APP_ENV, networkConfig } from "./chains";

// Sadece aktif ortamin Base agi tanimli. Baska ag YOK.
const activeChain = APP_ENV === "mainnet" ? base : baseSepolia;

// WalletConnect icin Project ID varsa eklenir (henuz almadik).
const walletConnectProjectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;

const connectors = [
  baseAccount({ appName: "Stock NFT Market" }),
  metaMask({ dapp: { name: "Stock NFT Market" } }),
  injected(),
  ...(walletConnectProjectId
    ? [walletConnect({ projectId: walletConnectProjectId })]
    : []),
];

export const wagmiConfig = createConfig({
  chains: [activeChain],
  connectors,
  ssr: true,
  transports: {
    [base.id]: http(APP_ENV === "mainnet" ? networkConfig.rpcUrl : undefined),
    [baseSepolia.id]: http(
      APP_ENV === "testnet" ? networkConfig.rpcUrl : undefined
    ),
  },
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}