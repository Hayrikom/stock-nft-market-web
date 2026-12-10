# Stoock: an NFT marketplace priced in tokenized stocks

Stoock is a curated NFT marketplace on [Base](https://base.org) where every price is set in a **Coinbase tokenized stock** (NVDAc, AAPLc, MSFTc, METAc, AMZNc, GOOGLc) instead of ETH or a stablecoin. Creators launch collections in the Studio, each collection is reviewed and approved on-chain, collectors mint and trade NFTs with stock tokens, and creators are paid directly in stock.

- **Live (Base Sepolia testnet):** https://stock-nft-market-web.vercel.app
- **Smart contracts:** [Hayrikom/stock-nft-market-contracts](https://github.com/Hayrikom/stock-nft-market-contracts)
- **Status:** pre-launch. Everything runs on Base Sepolia with test tokens; the mainnet token list is verified and the deployment has been rehearsed, but mainnet is not deployed yet.
- Built for **Base Stocks Maxxing**, Programmable Stock Markets track. Base Builder Code: `bc_xryieee0`.

## Why

Tokenized stocks on Base can be held, swapped or lent, but they cannot yet be spent on culture. Stoock gives them a new use: a stock token becomes the currency of a creator economy. A creator who sells 1,000 editions for 0.05 NVDAc ends up holding NVIDIA exposure, not a volatile token.

## How it works

1. **Apply (Studio).** A creator connects a wallet, signs in with a signature, uploads an image (stored on IPFS) and submits a collection: name, symbol, supply (100 to 10,000), mint price and the stock token to be paid in.
2. **Review.** The platform owner reviews the application in the admin screen. On approval the NFT metadata is pinned to IPFS and, in one flow, the collection contract is created on-chain and approved for the marketplace. The server verifies the creation transaction on-chain before marking the application approved.
3. **Mint.** Anyone mints from the collection page: approve the stock token, then mint (up to 20 per transaction). The payment goes straight to the creator.
4. **Trade.** Owners list their NFTs for a price in any allowed stock token. Buyers approve and buy; the contract pays the seller in the same token. Listings are non-custodial: the NFT stays in the seller's wallet until it sells.

## Tokenized stock integration

- **Only currency.** Mint prices and listing prices are denominated in a stock token. The contracts keep an on-chain whitelist of allowed payment tokens.
- **B20 aware.** Coinbase tokenized stocks are B20 assets with 8 decimals, issuer pause and transfer policies. We tested against a real B20 test asset on Base Sepolia (`0xB2000000000000000000009474eeB6397e9F6D0C`): issuer pause, sender blocklist and executor allowlist all surface as readable messages in the app, and every purchase is simulated before it is sent.
- **Reference value.** Prices show a dated reference USD value from Coinbase's tokenized-stocks API (NAV), labelled as a reference, not a live market price.
- **Verified mainnet list.** `scripts/verify-mainnet-tokens.mjs` checks each mainnet address against the official Coinbase API and on-chain (symbol, decimals) before it is used.

## Architecture

| Part | What it does |
| --- | --- |
| `app/` | Next.js App Router pages: home, collection, NFT detail, profile, Studio, Studio admin |
| `app/api/studio/` | Studio backend: nonce + signature login (HttpOnly session), applications, image upload to IPFS, admin approve/reject, metadata pinning, on-chain verification |
| `app/api/token-prices/` | Cached proxy for Coinbase tokenized-stock reference prices |
| `components/` | Marketplace UI (listings, list/buy/cancel), Studio and mint panel, wallet modal |
| `lib/useTxFlow.ts` | One place for every write transaction (status, errors) and the Base Builder Code (ERC-8021) suffix |
| `config/chains.ts` | Network config: Base Sepolia (test tokens) and Base mainnet (verified tokenized stocks); refuses to start if a test address appears in the mainnet config |
| `db/studio-schema.sql` | Postgres schema for applications, uploads and login nonces |
| `scripts/` | Read-only helpers: mainnet token verification, testnet metrics |

Stack: Next.js 16, TypeScript, Tailwind, wagmi 3 / viem, TanStack Query, Neon Postgres, Pinata (IPFS), Vercel.

## Contracts (Base Sepolia)

| Contract | Address |
| --- | --- |
| StockNFTMarketplace (v3) | `0x4E4328Cb5588cb04c994aad6E612dF8542611f47` |
| CollectionFactory (Studio) | `0xa571F2832D2f0e0864F36dCC386c07160f3B4ce0` |

Source, tests (67), audit brief and deployment scripts are in the [contracts repo](https://github.com/Hayrikom/stock-nft-market-contracts).

## Run locally

```bash
npm install
# create .env.local with the variables below
npm run dev
```

Environment variables (names only; never commit values):

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_APP_ENV` | `testnet` or `mainnet` |
| `NEXT_PUBLIC_BASE_SEPOLIA_RPC_URL`, `NEXT_PUBLIC_BASE_RPC_URL` | RPC endpoints (optional, public defaults are used otherwise) |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | WalletConnect |
| `NEXT_PUBLIC_IPFS_GATEWAY` | Gateway used to show IPFS images |
| `DATABASE_URL` | Postgres for the Studio (server only) |
| `STUDIO_SESSION_SECRET` | Session signing key (server only) |
| `STUDIO_ADMIN_ADDRESS` | Wallet allowed to open the admin screen |
| `PINATA_JWT` | IPFS uploads (server only) |

## Security notes

- Contracts are owned by a single wallet with two-step ownership transfer; renouncing ownership is disabled. The owner can pause trading (cancel always works), approve collections and tokens, and set a fee (currently 0%, capped in the contract).
- The contracts have been tested and statically analyzed but **have not had an independent audit yet**; see `AUDIT.md` in the contracts repo.
- Coinbase tokenized stocks are not available to US persons. The app shows an eligibility and risk notice and is not intended for US users.

## License

No license has been chosen for the app code yet. The smart contracts are MIT licensed.
