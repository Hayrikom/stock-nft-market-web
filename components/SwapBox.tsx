"use client";

import { useEffect, useState } from "react";
import { erc20Abi, formatUnits, parseUnits, zeroAddress } from "viem";
import { useBalance, useChains, useConfig, useConnection, useReadContract } from "wagmi";
import { call } from "wagmi/actions";
import { EXPECTED_CHAIN, isExpectedChain, type StockTokenConfig } from "../config/chains";
import { isNative, KYBER_ROUTER, SLIPPAGE_OPTIONS, SWAP_TOKENS } from "../config/swap";
import { formatAmount } from "../lib/format";
import { requestBuild, useSwapQuote } from "../lib/swap/client";
import { verifySwap } from "../lib/swap/verify";
import { useSendFlow, useTxFlow } from "../lib/useTxFlow";
import { isBusy, StatusLine } from "./ListNftForm";
import { Paper } from "./shell/Paper";
import { TokenIcon } from "./TokenIcon";

const buttonClass =
  "w-full rounded-lg bg-zinc-900 px-5 py-3 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-40";

const ETH_RESERVE = parseUnits("0.0002", 18); // "Max" secilince ag ucreti icin birakilan ETH
const WARN_LOSS = 0.03; // deger kaybi %3'u gecerse uyar ve onay iste
const BLOCK_LOSS = 0.15; // %15'i gecerse takas yaptirma

const tokenBy = (symbol: string | undefined) => SWAP_TOKENS.find((t) => t.symbol.toLowerCase() === symbol?.toLowerCase());

function parseAmount(text: string, decimals: number): bigint | null {
  if (!/^\d*\.?\d*$/.test(text) || !/\d/.test(text) || (text.split(".")[1]?.length ?? 0) > decimals) return null;
  const value = parseUnits(text, decimals);
  return value > BigInt(0) ? value : null;
}

const usdText = (v: number) => `≈ ${v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: v < 1 ? 4 : 2 })}`;

function useTokenBalance(token: StockTokenConfig, owner: `0x${string}` | undefined) {
  const native = isNative(token.address);
  const eth = useBalance({ address: owner, query: { enabled: owner !== undefined && native, refetchInterval: 20_000 } });
  const erc20 = useReadContract({
    address: token.address,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [owner ?? zeroAddress],
    query: { enabled: owner !== undefined && !native, refetchInterval: 20_000 },
  });
  return native ? { value: eth.data?.value, refetch: eth.refetch } : { value: erc20.data, refetch: erc20.refetch };
}

function TokenSelect({ value, onChange, label }: { value: StockTokenConfig; onChange: (t: StockTokenConfig) => void; label: string }) {
  return (
    <span className="flex shrink-0 items-center gap-2">
      <TokenIcon key={value.address} token={value} />
      <select
        aria-label={label}
        value={value.symbol}
        onChange={(e) => onChange(tokenBy(e.target.value)!)}
        className="rounded-lg border border-zinc-400 bg-white/70 px-2 py-2 font-mono text-sm font-bold"
      >
        {SWAP_TOKENS.map((t) => (
          <option key={t.symbol} value={t.symbol}>
            {t.symbol}
          </option>
        ))}
      </select>
    </span>
  );
}

// Site ici takas: rota ve fiyat KyberSwap'tan gelir, islem dogrudan kullanicinin cuzdanindan yapilir.
export function SwapBox({ initialBuy }: { initialBuy?: string }) {
  const config = useConfig();
  const connection = useConnection();
  const [chain] = useChains();
  const owner = connection.address;

  const [sell, setSell] = useState(() => tokenBy("USDC")!);
  const [buy, setBuy] = useState(() => {
    const t = tokenBy(initialBuy);
    return t && t.symbol !== "USDC" ? t : tokenBy("NVDAc") ?? SWAP_TOKENS[2];
  });
  const [text, setText] = useState("");
  const [typed, setTyped] = useState(""); // yazma durunca (500 ms) fiyat sorulur
  const [slippage, setSlippage] = useState<number>(SLIPPAGE_OPTIONS[0]);
  const [eligible, setEligible] = useState(false);
  const [acceptedLoss, setAcceptedLoss] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const approveTx = useTxFlow();
  const swapTx = useSendFlow();

  useEffect(() => {
    const timer = setTimeout(() => setTyped(text), 500);
    return () => clearTimeout(timer);
  }, [text]);

  const amount = parseAmount(text, sell.decimals);
  const busy = preparing || isBusy(swapTx.status) || isBusy(approveTx.status);
  const quoteAmount = typed === text ? amount : null;
  const quote = useSwapQuote(sell.address, buy.address, quoteAmount, owner, preparing || isBusy(swapTx.status));
  const fresh = quoteAmount !== null && quote.data !== undefined && !quote.isPlaceholderData && !quote.isError ? quote.data : null;
  const out = fresh ? BigInt(fresh.amountOut) : null;
  const minOut = out !== null ? (out * BigInt(10_000 - slippage)) / BigInt(10_000) : null;
  const loss = fresh && fresh.inUsd && fresh.outUsd ? (fresh.inUsd - fresh.outUsd) / fresh.inUsd : null;
  const needsLossOk = fresh !== null && (loss === null || loss > WARN_LOSS);

  const sellBalance = useTokenBalance(sell, owner);
  const buyBalance = useTokenBalance(buy, owner);
  const native = isNative(sell.address);
  const allowance = useReadContract({
    address: sell.address,
    abi: erc20Abi,
    functionName: "allowance",
    args: [owner ?? zeroAddress, KYBER_ROUTER],
    query: { enabled: owner !== undefined && !native },
  });
  const allowed = native || (amount !== null && allowance.data !== undefined && allowance.data >= amount);

  const { refetch: refetchAllowance } = allowance;
  const { refetch: refetchSell } = sellBalance;
  const { refetch: refetchBuy } = buyBalance;
  useEffect(() => {
    if (approveTx.status === "confirmed") refetchAllowance();
  }, [approveTx.status, refetchAllowance]);
  useEffect(() => {
    if (swapTx.status !== "confirmed") return;
    refetchSell();
    refetchBuy();
    refetchAllowance();
  }, [swapTx.status, refetchSell, refetchBuy, refetchAllowance]);

  function change(next: { sell?: StockTokenConfig; buy?: StockTokenConfig; text?: string }) {
    let s = next.sell ?? sell;
    let b = next.buy ?? buy;
    if (s.symbol === b.symbol) {
      // ayni token iki tarafta olamaz: digerini yer degistir
      if (next.sell) b = sell;
      else s = buy;
    }
    setSell(s);
    setBuy(b);
    if (next.text !== undefined) setText(next.text);
    setAcceptedLoss(false);
    setError(null);
    approveTx.write.reset();
    swapTx.reset();
  }

  const blocker =
    !connection.isConnected || !owner
      ? "Connect your wallet to continue."
      : !isExpectedChain(connection.chainId)
        ? `Wrong network. Switch to ${EXPECTED_CHAIN.name} first.`
        : text !== "" && amount === null
          ? "Enter a valid amount."
          : amount === null
            ? "Enter an amount."
            : sellBalance.value !== undefined && sellBalance.value < amount
              ? `Insufficient ${sell.symbol} balance.`
              : loss !== null && loss > BLOCK_LOSS
                ? "This swap would lose too much value. Try a smaller amount."
                : null;
  const canAct = blocker === null && fresh !== null && eligible && (!needsLossOk || acceptedLoss) && !busy;

  function approve() {
    if (!canAct || amount === null) return;
    approveTx.write.mutate({
      address: sell.address,
      abi: erc20Abi,
      functionName: "approve",
      args: [KYBER_ROUTER, amount], // sadece bu takasin tutari kadar izin
      chainId: chain.id,
    });
  }

  async function swap() {
    if (!canAct || !allowed || amount === null || minOut === null || !owner) return;
    setError(null);
    setPreparing(true);
    try {
      const built = await requestBuild({
        sell: sell.address,
        buy: buy.address,
        amount: amount.toString(),
        minOut: minOut.toString(),
        slippageBps: slippage,
        wallet: owner,
      });
      const tx = { data: built.data, value: BigInt(built.value) };
      // Sunucudan gelen isleme guvenme: alici, tutar ve en az miktar ekrandakiyle ayni mi?
      if (!verifySwap(tx, { sell: sell.address, buy: buy.address, amount, minOut, taker: owner, native })) {
        setError("This swap did not pass our safety check, so it was not sent.");
        return;
      }
      // Once dene: basarisiz olacaksa cuzdana gonderme
      try {
        await call(config, { account: owner, to: KYBER_ROUTER, data: tx.data, value: tx.value, chainId: chain.id });
      } catch {
        setError("This swap would fail right now. Try again, a smaller amount or a higher price tolerance.");
        return;
      }
      swapTx.send({ to: KYBER_ROUTER, ...tx, chainId: chain.id });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      void quote.refetch();
    } finally {
      setPreparing(false);
    }
  }

  function setMax() {
    const balance = sellBalance.value;
    if (balance === undefined) return;
    const max = native ? (balance > ETH_RESERVE ? balance - ETH_RESERVE : BigInt(0)) : balance;
    change({ text: formatUnits(max, sell.decimals) });
  }

  const field = "flex items-center gap-3 rounded-lg border border-zinc-400 bg-white/50 p-3";
  const done = swapTx.status === "confirmed";

  return (
    <Paper pin="green" className="w-full max-w-md rotate-[0.4deg]">
      <h2 className="font-mono text-lg font-bold">Get stock tokens</h2>

      <div className="mt-4 flex flex-col gap-2">
        <div>
          <div className="mb-1 flex justify-between text-xs text-zinc-700">
            <span>You pay</span>
            {owner && sellBalance.value !== undefined && (
              <button type="button" className="underline" onClick={setMax} disabled={busy}>
                Balance {formatAmount(sellBalance.value, sell.decimals)} (max)
              </button>
            )}
          </div>
          <div className={field}>
            <input
              aria-label="Amount to pay"
              inputMode="decimal"
              placeholder="0"
              value={text}
              disabled={busy}
              onChange={(e) => change({ text: e.target.value.replace(",", ".").trim() })}
              className="w-full min-w-0 bg-transparent font-mono text-xl font-bold outline-none placeholder:text-zinc-400"
            />
            <TokenSelect label="Token to pay" value={sell} onChange={(t) => change({ sell: t })} />
          </div>
        </div>

        <button
          type="button"
          aria-label="Switch direction"
          disabled={busy}
          onClick={() => change({ sell: buy, buy: sell, text: "" })}
          className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-[#ffe27a] text-lg font-bold text-[#2b2510] shadow hover:rotate-180 motion-safe:transition-transform"
        >
          ⇅
        </button>

        <div>
          <div className="mb-1 flex justify-between text-xs text-zinc-700">
            <span>You get (estimate)</span>
            {owner && buyBalance.value !== undefined && <span>Balance {formatAmount(buyBalance.value, buy.decimals)}</span>}
          </div>
          <div className={field}>
            <p className="w-full min-w-0 truncate font-mono text-xl font-bold" aria-live="polite">
              {out !== null ? formatAmount(out, buy.decimals) : amount !== null && !quote.isError ? "..." : "0"}
            </p>
            <TokenSelect label="Token to get" value={buy} onChange={(t) => change({ buy: t })} />
          </div>
        </div>
      </div>

      {quote.isError && quoteAmount !== null && (
        <p role="alert" className="mt-3 text-xs text-red-700">
          {quote.error.message}
        </p>
      )}

      {fresh && minOut !== null && (
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs [&>dd]:text-right [&>dd]:font-mono">
          <dt>You get at least</dt>
          <dd className="font-bold">
            {formatAmount(minOut, buy.decimals)} {buy.symbol}
          </dd>
          {fresh.inUsd !== null && fresh.outUsd !== null && (
            <>
              <dt>Value</dt>
              <dd>
                {usdText(fresh.inUsd)} → {usdText(fresh.outUsd)}
              </dd>
            </>
          )}
          {fresh.gasUsd !== null && (
            <>
              <dt>Network fee</dt>
              <dd>{usdText(fresh.gasUsd)}</dd>
            </>
          )}
          <dt>Stoock fee</dt>
          <dd>0%</dd>
          <dt className="self-center">Price tolerance</dt>
          <dd className="flex justify-end gap-1">
            {SLIPPAGE_OPTIONS.map((bps) => (
              <button
                key={bps}
                type="button"
                aria-pressed={slippage === bps}
                disabled={busy}
                onClick={() => setSlippage(bps)}
                className={`rounded-full border px-2 py-0.5 ${slippage === bps ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-400"}`}
              >
                {bps / 100}%
              </button>
            ))}
          </dd>
        </dl>
      )}

      {needsLossOk && (loss === null || loss <= BLOCK_LOSS) && (
        <label className="mt-4 flex items-start gap-2 rounded-lg bg-amber-100 p-2.5 text-xs text-amber-900">
          <input type="checkbox" className="mt-0.5" checked={acceptedLoss} onChange={(e) => setAcceptedLoss(e.target.checked)} />
          <span>
            {loss === null
              ? "We could not compare this price with the market. Check it yourself before you continue."
              : `You would get about ${(loss * 100).toFixed(1)}% less value than you pay. I understand.`}
          </span>
        </label>
      )}

      <label className="mt-4 flex items-start gap-2 text-xs text-zinc-700">
        <input type="checkbox" className="mt-0.5" checked={eligible} onChange={(e) => setEligible(e.target.checked)} />
        <span>I am not a U.S. person, and I am allowed to hold tokenized stocks where I live.</span>
      </label>

      <div className="mt-4 flex flex-col gap-2">
        {blocker && <p className="text-xs text-amber-700">{blocker}</p>}
        {!allowed && amount !== null && !done && (
          <button type="button" className={buttonClass} disabled={!canAct} onClick={approve}>
            Step 1: Allow {formatAmount(amount, sell.decimals)} {sell.symbol}
          </button>
        )}
        {approveTx.status !== "confirmed" && (
          <StatusLine status={approveTx.status} message={approveTx.message} explorerUrl={approveTx.explorerUrl} />
        )}
        {!done && (
          <button type="button" className={buttonClass} disabled={!canAct || !allowed} onClick={() => void swap()}>
            {preparing ? "Checking..." : native ? "Swap" : "Step 2: Swap"}
          </button>
        )}
        {error && (
          <p role="alert" className="text-xs text-red-700">
            {error}
          </p>
        )}
        <StatusLine status={swapTx.status} message={done ? "Swapped." : swapTx.message} explorerUrl={swapTx.explorerUrl} />
        {done && (
          <button type="button" className={buttonClass} onClick={() => change({ text: "" })}>
            Swap again
          </button>
        )}
      </div>

      <p className="mt-4 text-[11px] leading-snug text-zinc-600">
        Prices and routes come from KyberSwap, a third-party exchange aggregator. Tokens move directly in your wallet, Stoock never
        holds them.
      </p>
    </Paper>
  );
}
