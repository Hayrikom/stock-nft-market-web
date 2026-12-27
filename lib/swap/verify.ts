import { decodeFunctionData, parseAbi } from "viem";
import type { Address, Hex } from "viem";

// KyberSwap yonlendiricisinin takas fonksiyonlari. Cuzdana gondermeden once islemin icine bakip
// alici, tokenlar, tutar ve en az alinacak miktarin ekrandakiyle ayni oldugunu dogrulariz.
export const routerAbi = parseAbi([
  "struct Desc { address srcToken; address dstToken; address[] srcReceivers; uint256[] srcAmounts; address[] feeReceivers; uint256[] feeAmounts; address dstReceiver; uint256 amount; uint256 minReturnAmount; uint256 flags; bytes permit; }",
  "struct Execution { address callTarget; address approveTarget; bytes targetData; Desc desc; bytes clientData; }",
  "function swap(Execution execution) payable returns (uint256, uint256)",
  "function swapGeneric(Execution execution) payable returns (uint256, uint256)",
  "function swapSimpleMode(address caller, Desc desc, bytes executorData, bytes clientData) returns (uint256, uint256)",
]);

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function verifySwap(
  tx: { data: Hex; value: bigint },
  want: { sell: Address; buy: Address; amount: bigint; minOut: bigint; taker: Address; native: boolean }
): boolean {
  try {
    const call = decodeFunctionData({ abi: routerAbi, data: tx.data });
    const desc = call.functionName === "swapSimpleMode" ? call.args[1] : call.args[0].desc;
    return (
      same(desc.srcToken, want.sell) &&
      same(desc.dstToken, want.buy) &&
      same(desc.dstReceiver, want.taker) &&
      desc.amount === want.amount &&
      // yuvarlama payi: milyonda bir
      desc.minReturnAmount * BigInt(1_000_000) >= want.minOut * BigInt(999_999) &&
      tx.value === (want.native ? want.amount : BigInt(0))
    );
  } catch {
    return false; // taninmayan islem gonderilmez
  }
}
