import {
  BaseError,
  ContractFunctionRevertedError,
  keccak256,
  parseAbi,
  stringToHex,
} from "viem";

// Hata tanimlari: viem, geri donen hata verisini (selector + argumanlar) bunlarla cozer.
export const contractErrorsAbi = parseAbi([
  // B20 tokenlari
  "error ContractPaused(uint8 feature)",
  "error PolicyForbids(bytes32 policyScope, uint64 policyId)",
  "error InsufficientBalance(address sender, uint256 balance, uint256 needed)",
  "error InsufficientAllowance(address spender, uint256 allowance, uint256 needed)",
  "error InvalidSender(address sender)",
  "error InvalidReceiver(address receiver)",
  "error InvalidAmount()",
  // Marketplace
  "error UnsupportedPaymentToken()",
  "error ListingNotActive()",
  "error SellerNoLongerOwner()",
  "error CannotBuyOwnListing()",
    "error EnforcedPause()",
  // OpenZeppelin ERC-20 (mock tokenlar) ve SafeERC20
  "error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)",
  "error ERC20InsufficientAllowance(address spender, uint256 allowance, uint256 needed)",
  "error SafeERC20FailedOperation(address token)",
]);

// B20'deki duraklatilabilir ozelliklerin sirasi: TRANSFER=0, MINT=1, BURN=2
const PAUSABLE_FEATURES = ["transfers", "minting", "burning"];

// Politika kapsamlari: token'daki sabitler, isimlerinin keccak256 ozetine esittir.
const SCOPE_SENDER = keccak256(stringToHex("TRANSFER_SENDER_POLICY"));
const SCOPE_RECEIVER = keccak256(stringToHex("TRANSFER_RECEIVER_POLICY"));
const SCOPE_EXECUTOR = keccak256(stringToHex("TRANSFER_EXECUTOR_POLICY"));

const MESSAGES: Record<string, string> = {
  UnsupportedPaymentToken:
    "This payment token is no longer supported by the marketplace.",
  ListingNotActive: "This listing is no longer active.",
  SellerNoLongerOwner: "The seller no longer owns this NFT.",
  CannotBuyOwnListing: "You cannot buy your own listing.",
    EnforcedPause:
    "The marketplace is temporarily paused by its operator. Please try again later.",
  ERC20InsufficientBalance: "Your token balance is too low for this purchase.",
  InsufficientBalance: "Your token balance is too low for this purchase.",
  ERC20InsufficientAllowance:
    "The token spending allowance is too low. Approve the token first.",
  InsufficientAllowance:
    "The token spending allowance is too low. Approve the token first.",
  InvalidSender: "This account is not allowed to send this token.",
  InvalidReceiver: "The seller's account cannot receive this token.",
  InvalidAmount: "The payment amount is not valid.",
  SafeERC20FailedOperation:
    "The payment token rejected the transfer. It may be paused or restrict this account.",
};

function explainPolicyForbids(scope: string): string {
  const s = scope.toLowerCase();
  if (s === SCOPE_SENDER) {
    return "Your account is restricted by this token's issuer and cannot send it, so the purchase is blocked.";
  }
  if (s === SCOPE_RECEIVER) {
    return "The seller's account is restricted by this token's issuer and cannot receive it, so the purchase is blocked.";
  }
  if (s === SCOPE_EXECUTOR) {
    return "This marketplace is not yet authorized by the token's issuer to move this token, so purchases are blocked.";
  }
  return "The token's transfer rules, set by its issuer, do not allow this purchase.";
}

// Simulasyon hatasini kullaniciya gosterilecek okunur bir mesaja cevirir.
// Hata verisi hic cozulemezse null doner (cagiran taraf genel bir mesaj gosterir).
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

  if (name === "PolicyForbids") {
    return explainPolicyForbids(String(reverted.data?.args?.[0] ?? ""));
  }

  // Taninmayan ama adi cozulen hatalarda teknik ipucu goster
  return MESSAGES[name] ?? `The purchase was rejected by the contract (${name}).`;
}