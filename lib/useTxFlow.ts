"use client";

import { useMemo, useState } from "react";
import { encodeFunctionData } from "viem";
import type { Abi, Address, Hex } from "viem";
import {
  useCapabilities,
  useConnection,
  useSendCalls,
  useWaitForCallsStatus,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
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

// Akilli hesap yolu bir ozellik bayragiyla acilir (Vercel ortam degiskeni). Kapaliyken site
// eskisi gibi calisir: her islem dogrudan gonderilir, Builder Code verinin sonuna eklenir.
export const SMART_WALLET_CALLS = process.env.NEXT_PUBLIC_SMART_WALLET_CALLS === "1";

type Capabilities = Record<string, unknown> | undefined;

function capStatus(caps: Capabilities, key: string): unknown {
  const value = caps?.[key];
  return value && typeof value === "object" ? (value as Record<string, unknown>) : undefined;
}

// wallet_sendCalls yalnizca su cuzdanlarda kullanilir:
//  - hesabi ZATEN akilli hesap olan cuzdanlar (atomic: "supported"), ya da
//  - dataSuffix ozelligini acikca destekleyen cuzdanlar.
// Standart hesaplarda (atomic: "ready" ya da hic yok) eski yol kullanilir; boylece cuzdan
// "akilli hesaba gec" onerisi gostermez. Owner hesabi bu kurala dayanarak standart kalir.
export function shouldUseSendCalls(caps: Capabilities): boolean {
  const atomic = capStatus(caps, "atomic") as { status?: unknown } | undefined;
  const dataSuffix = capStatus(caps, "dataSuffix") as { supported?: unknown } | undefined;
  return atomic?.status === "supported" || dataSuffix?.supported === true;
}

type WriteVariables = {
  address: Address;
  abi: Abi | readonly unknown[];
  functionName: string;
  args?: readonly unknown[];
  chainId?: number;
  value?: bigint;
};

// Bir blockchain yazma isleminin tum yasam dongusunu tek yerde yonetir.
export function useTxFlow() {
  const base = useWriteContract();
  const calls = useSendCalls();
  const { address } = useConnection();
  const chainId = networkConfig.chain.id;

  const caps = useCapabilities({
    account: address,
    chainId,
    query: { enabled: SMART_WALLET_CALLS && !!address, retry: false, staleTime: 60_000 },
  });

  const [mode, setMode] = useState<"tx" | "calls">("tx");

  const callsId = mode === "calls" ? calls.data?.id : undefined;
  const callsStatus = useWaitForCallsStatus({
    id: callsId,
    timeout: 5 * 60_000,
    query: { enabled: !!callsId },
  });

  // Sitedeki her yazma islemi buradan gecer (approve, list, buy, cancel, mint, koleksiyon onayi).
  // Builder Code (ERC-8021) her iki yolda da eklenir:
  //  - dogrudan islem: verinin sonuna (dataSuffix)
  //  - wallet_sendCalls: cuzdana "dataSuffix" ozelligi olarak (optional: true; desteklemeyen
  //    cuzdan islemi yine gonderir, sadece kodu eklemez)
  const write = useMemo(() => {
    const capsData = caps.data as Capabilities;
    const useCalls = SMART_WALLET_CALLS && shouldUseSendCalls(capsData);

    const mutate = ((variables: Parameters<typeof base.mutate>[0]) => {
      if (useCalls) {
        const v = variables as unknown as WriteVariables;
        const data = encodeFunctionData({
          abi: v.abi as Abi,
          functionName: v.functionName,
          args: v.args,
        } as Parameters<typeof encodeFunctionData>[0]) as Hex;
        base.reset();
        setMode("calls");
        calls.mutate({
          chainId: v.chainId ?? chainId,
          calls: [{ to: v.address, data, ...(v.value !== undefined ? { value: v.value } : {}) }],
          capabilities: { dataSuffix: { value: BUILDER_SUFFIX, optional: true } },
        } as Parameters<typeof calls.mutate>[0]);
        return;
      }
      calls.reset();
      setMode("tx");
      base.mutate({ dataSuffix: BUILDER_SUFFIX, ...variables });
    }) as typeof base.mutate;

    return {
      ...base,
      mutate,
      // Islem numarasi: dogrudan yolda hemen, sendCalls yolunda islem zincire girince bilinir.
      data:
        mode === "calls"
          ? (callsStatus.data?.receipts?.[0]?.transactionHash as Hex | undefined)
          : base.data,
    };
  }, [base, calls, caps.data, callsStatus.data, chainId, mode]);

  const receipt = useWaitForTransactionReceipt({ hash: mode === "tx" ? base.data : undefined });

  let status: TxStatus = "idle";
  let message = "";

  if (mode === "calls") {
    const cs = callsStatus.data;
    if (calls.isPending) {
      status = "waiting-wallet";
      message = "Waiting for wallet confirmation...";
    } else if (calls.error) {
      if (isRejection(calls.error)) {
        status = "rejected";
        message = "Rejected in wallet. Nothing was sent.";
      } else {
        status = "failed";
        message = errorText(calls.error);
      }
    } else if (calls.data) {
      if (cs?.status === "success") {
        const reverted = cs.receipts?.some((r) => r.status !== "success");
        if (reverted || !cs.receipts?.length) {
          status = "failed";
          message = "Transaction was reverted on-chain.";
        } else {
          status = "confirmed";
          message = "Confirmed.";
        }
      } else if (cs?.status === "failure") {
        status = "failed";
        message = "Transaction failed.";
      } else if (callsStatus.error) {
        status = "failed";
        message = errorText(callsStatus.error);
      } else {
        status = "submitted";
        message = "Transaction submitted. Waiting for confirmation...";
      }
    }
  } else if (base.isPending) {
    status = "waiting-wallet";
    message = "Waiting for wallet confirmation...";
  } else if (base.error) {
    if (isRejection(base.error)) {
      status = "rejected";
      message = "Rejected in wallet. Nothing was sent.";
    } else {
      status = "failed";
      message = errorText(base.error);
    }
  } else if (base.data) {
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
