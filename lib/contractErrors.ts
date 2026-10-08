import { BaseError, ContractFunctionRevertedError, parseAbi } from "viem";

// Hata tanimlari: viem, geri donen hata verisini (selector + argumanlar) bunlarla cozer.
export const contractErrorsAbi = parseAbi([
  // B20 tokenlari
  "error ContractPaused(uint8 feature)",
  // Marketplace
  "error UnsupportedPaymentToken()",
  "error ListingNotActive()",
  "error SellerNoLongerOwner()",
  "error CannotBuyOwnListing()",
  // OpenZeppelin ERC-20 (mock tokenlar) ve SafeERC20
  "error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)",
  "error ERC20InsufficientAllowance(address spender, uint256 allowance, uint256 needed)",
  "error SafeERC20FailedOperation(address token)",
]);

// B20'deki duraklatilabilir ozelliklerin sirasi: TRANSFER=0, MINT=1, BURN=2
const PAUSABLE_FEATURES = ["transfers", "minting", "burning"];

const MESSAGES: Record<string, string> = {
  UnsupportedPaymentToken:
    "This payment token is no longer supported by the marketplace.",
  ListingNotActive: "This listing is no longer active.",
  SellerNoLongerOwner: "The seller no longer owns this NFT.",
  CannotBuyOwnListing: "You cannot buy your own listing.",
  ERC20InsufficientBalance: "Your token balance is too low for this purchase.",
  ERC20InsufficientAllowance:
    "The token spending allowance is too low. Approve the token first.",
  SafeERC20FailedOperation:
    "The payment token rejected the transfer. It may be paused or restrict this account.",
};

// Simulasyon hatasini kullaniciya gosterilecek okunur bir mesaja cevirir.
// Taninmayan hatalarda null doner (cagiran taraf genel bir mesaj gosterir).
export function explainContractError(error: unknown): string | null {
  if (!(error instanceof BaseError)) return null;

  const reverted = error.walk((e) => e instanceof ContractFunctionRevertedError);
  if (!(reverted instanceof ContractFunctionRevertedError)) return null;

  const name = reverted.data?.errorName;
  if (!name) return null;

  if (name === "ContractPaused") {
    const feature = Number(reverted.data?.args?.[0] ?? 0);
    return `The token issuer has paused ${
      PAUSABLE_FEATURES[feature] ?? "this action"
    }. Purchases are not possible right now.`;
  }

  return MESSAGES[name] ?? null;
}