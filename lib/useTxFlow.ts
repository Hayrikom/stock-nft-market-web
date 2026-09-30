"use client";

import { useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { networkConfig } from "../config/chains";

export type TxStatus =
  | "idle"
  | "waiting-wallet"
  | "submitted"
  | "confirmed"
  | "rejected"
  | "failed";

function errorText(error: Error): string {
  return "shortMessage" in error && typeof error.shortMessage === "string"
    ? error.shortMessage
    : error.message;
}

function isRejection(error: Error): boolean {
  return /reject|denied|cancel/i.test(errorText(error)) || /UserRejected/i.test(error.name);
}

// Bir blockchain yazma isleminin tum yasam dongusunu tek yerde yonetir.
export function useTxFlow() {
  const write = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: write.data });

  let status: TxStatus = "idle";
  let message = "";

  if (write.isPending) {
    status = "waiting-wallet";
    message = "Waiting for wallet confirmation...";
  } else if (write.error) {
    if (isRejection(write.error)) {
      status = "rejected";
      message = "Rejected in wallet. Nothing was sent.";
    } else {
      status = "failed";
      message = errorText(write.error);
    }
  } else if (write.data) {
    if (receipt.isSuccess) {
      if (receipt.data.status === "success") {
        status = "confirmed";
        message = "Confirmed.";
      } else {
        status = "failed";
        message = "Transaction was reverted on-chain.";
      }
    } else if (receipt.error) {
      status = "failed";
      message = errorText(receipt.error);
    } else {
      status = "submitted";
      message = "Transaction submitted. Waiting for confirmation...";
    }
  }

  const explorer = networkConfig.chain.blockExplorers?.default.url;
  const explorerUrl =
    write.data && explorer ? `${explorer}/tx/${write.data}` : undefined;

  return { write, status, message, explorerUrl };
}