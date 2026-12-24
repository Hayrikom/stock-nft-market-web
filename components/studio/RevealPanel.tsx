"use client";

import { useEffect, useState } from "react";
import type { Address } from "viem";
import { useBlockNumber, useChains, useConnection, useReadContract } from "wagmi";
import { isExpectedChain, networkConfig } from "../../config/chains";
import { dropCollectionAbi, dropFactoryAbi } from "../../config/studioAbis";
import { usePhasedCollection } from "../../lib/studio/usePhasedCollection";
import { useTxFlow } from "../../lib/useTxFlow";
import { StatusLine, isBusy } from "../ListNftForm";
import { Paper } from "../shell/Paper";

const buttonClass =
  "rounded-lg bg-zinc-900 px-5 py-3 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-40";

function formatDate(seconds: bigint): string {
  return new Date(Number(seconds) * 1000).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function useNowSeconds(): number {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 15_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

// Drop koleksiyonunun acilis (reveal) paneli. Sadece DropFactory'den acilmis koleksiyonlarda gorunur.
// Adimlar: 1) yaratici "Reveal" ile istek yapar (7 gun sonra platform sahibi de yapabilir),
// 2) birkac blok sonra herkes "Finalize reveal" ile acilisi tamamlar.
export function RevealPanel({ contract }: { contract: Address }) {
  const connection = useConnection();
  const [targetChain] = useChains();
  const oldFactory = networkConfig.dropFactory;
  const now = useNowSeconds();

  const isOldDrop = useReadContract({
    address: oldFactory ?? undefined,
    abi: dropFactoryAbi,
    functionName: "isCollection",
    args: [contract],
    query: { enabled: oldFactory !== null },
  });
  // Fazli drop'larin acilisi ayni sekilde calisir (ayni fonksiyonlar); sadece fabrika farkli.
  const phased = usePhasedCollection(contract);
  const isPhasedDrop = phased.kind === "drop";
  const factory = isPhasedDrop ? networkConfig.phasedDropFactory : oldFactory;
  const enabled = isOldDrop.data === true || isPhasedDrop;

  const read = { address: contract, abi: dropCollectionAbi, query: { enabled, refetchInterval: 10_000 } } as const;
  const revealed = useReadContract({ ...read, functionName: "revealed" });
  const readyAt = useReadContract({ ...read, functionName: "revealReadyAt" });
  const target = useReadContract({ ...read, functionName: "revealTargetBlock" });
  const creator = useReadContract({ ...read, functionName: "creator" });
  const grace = useReadContract({ ...read, functionName: "REVEAL_GRACE" });
  const windowBlocks = useReadContract({ ...read, functionName: "BLOCKHASH_WINDOW" });
  const platformOwner = useReadContract({
    address: factory ?? undefined,
    abi: dropFactoryAbi,
    functionName: "owner",
    query: { enabled },
  });
  const block = useBlockNumber({ watch: enabled, query: { enabled } });

  const requestTx = useTxFlow();
  const finalizeTx = useTxFlow();

  const { refetch: refetchTarget } = target;
  const { refetch: refetchRevealed } = revealed;
  useEffect(() => {
    if (requestTx.status === "confirmed") void refetchTarget();
  }, [requestTx.status, refetchTarget]);
  useEffect(() => {
    if (finalizeTx.status === "confirmed") {
      void refetchRevealed();
      void refetchTarget();
    }
  }, [finalizeTx.status, refetchRevealed, refetchTarget]);

  if (!enabled) return null;
  if (revealed.data === undefined || readyAt.data === undefined || target.data === undefined) {
    return (
      <Paper pin="green" className="-rotate-1">
        <p className="text-sm text-zinc-700">Loading reveal status...</p>
      </Paper>
    );
  }

  if (revealed.data) {
    return (
      <Paper pin="green" className="-rotate-1">
        <h2 className="font-mono text-lg font-bold">Revealed</h2>
        <p className="mt-1 text-sm text-zinc-700">Every NFT in this collection now shows its own image.</p>
      </Paper>
    );
  }

  const ready = BigInt(now) >= readyAt.data;
  const me = connection.address?.toLowerCase();
  const isCreator = me !== undefined && creator.data?.toLowerCase() === me;
  const isPlatform = me !== undefined && platformOwner.data?.toLowerCase() === me;
  const fallbackAt = grace.data !== undefined ? readyAt.data + grace.data : undefined;
  const platformMayReveal = isPlatform && fallbackAt !== undefined && BigInt(now) >= fallbackAt;
  const canRequest = ready && (isCreator || platformMayReveal);
  const onChain = isExpectedChain(connection.chainId);

  const targetBlock = target.data;
  const current = block.data;
  const requested = targetBlock > BigInt(0);
  const expired =
    requested && current !== undefined && windowBlocks.data !== undefined && current > targetBlock + windowBlocks.data;
  const finalizable = requested && current !== undefined && current > targetBlock && !expired;

  function handleRequest() {
    requestTx.write.mutate({ address: contract, abi: dropCollectionAbi, functionName: "requestReveal", chainId: targetChain.id });
  }
  function handleFinalize() {
    finalizeTx.write.mutate({ address: contract, abi: dropCollectionAbi, functionName: "finalizeReveal", chainId: targetChain.id });
  }

  return (
    <Paper pin="green" className="-rotate-1">
      <h2 className="font-mono text-lg font-bold">Reveal</h2>

      {!ready ? (
        <p className="mt-3 text-sm">
          Reveal opens when the collection sells out or on <b>{formatDate(readyAt.data)}</b>, whichever comes first.
        </p>
      ) : requested && !expired ? (
        <div className="mt-3 flex flex-col gap-2">
          <p className="text-sm">
            Reveal requested. {finalizable ? "It can be finalized now." : "Waiting a few blocks (a second or two)..."}
          </p>
          <button
            className={`${buttonClass} self-start`}
            disabled={!finalizable || !connection.isConnected || !onChain || isBusy(finalizeTx.status)}
            onClick={handleFinalize}
          >
            Finalize reveal
          </button>
          <p className="text-xs text-zinc-600">Finalize within about 45 seconds, or the request expires and has to be sent again. Anyone can finalize.</p>
          <StatusLine status={finalizeTx.status} message={finalizeTx.message} explorerUrl={finalizeTx.explorerUrl} />
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          <p className="text-sm">
            {expired
              ? "The previous reveal request expired before it was finalized. Request it again."
              : "The collection is ready to be revealed."}{" "}
            {!isCreator && !platformMayReveal && "Only the creator can start the reveal."}
          </p>
          {fallbackAt !== undefined && (
            <p className="text-xs text-zinc-600">
              If the creator does not reveal by {formatDate(fallbackAt)}, the platform can start it.
            </p>
          )}
          {(isCreator || platformMayReveal) && (
            <>
              <button
                className={`${buttonClass} self-start`}
                disabled={!canRequest || !onChain || isBusy(requestTx.status)}
                onClick={handleRequest}
              >
                Reveal
              </button>
              <StatusLine status={requestTx.status} message={requestTx.message} explorerUrl={requestTx.explorerUrl} />
            </>
          )}
        </div>
      )}
    </Paper>
  );
}
