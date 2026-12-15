"use client";

import { useMemo } from "react";
import { useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { BUILDER_SUFFIX } from "../config/builderCode";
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

const RECEIPT_TIMEOUT_MS = 3 * 60_000;

function isReceiptTimeout(error: Error): boolean {
  return /WaitForTransactionReceiptTimeout/i.test(error.name) || /timed out/i.test(errorText(error));
}

// Bir blockchain yazma isleminin tum yasam dongusunu tek yerde yonetir.
export function useTxFlow() {
  const base = useWriteContract();

  // Sitedeki her yazma isleminin sonuna Base Builder Code eklenir (ERC-8021). Tek yerde yapildigi icin
  // approve, list, buy, cancel, mint ve onay islemlerinin hepsini kapsar.
  const write = useMemo(
    () => ({
      ...base,
      mutate: ((variables: Parameters<typeof base.mutate>[0], options?: Parameters<typeof base.mutate>[1]) =>
        base.mutate({ dataSuffix: BUILDER_SUFFIX, ...variables }, options)) as typeof base.mutate,
      mutateAsync: ((variables: Parameters<typeof base.mutateAsync>[0], options?: Parameters<typeof base.mutateAsync>[1]) =>
        base.mutateAsync({ dataSuffix: BUILDER_SUFFIX, ...variables }, options)) as typeof base.mutateAsync,
    }),
    [base]
  );
  // Islem 3 dakika icinde zincirde gorunmezse beklemeyi birak (ornegin cuzdan islemi hic gondermediyse).
  const receipt = useWaitForTransactionReceipt({ hash: write.data, timeout: RECEIPT_TIMEOUT_MS });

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
      message = isReceiptTimeout(receipt.error)
        ? "Not confirmed after 3 minutes. The transaction may not have been sent. Check your wallet's activity, then try again."
        : errorText(receipt.error);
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