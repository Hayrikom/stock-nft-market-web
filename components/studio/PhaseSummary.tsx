import { formatPhaseTime, type StoredPhase } from "../../lib/studio/phases";

// Basvurudaki mint fazlarinin kisa ozeti (yonetici ve yaratici ekranlari).
export function PhaseSummary({ phases, tokenSymbol }: { phases: StoredPhase[]; tokenSymbol: string }) {
  return (
    <ol className="flex flex-col gap-1 rounded bg-black/5 p-2 text-xs">
      {phases.map((p, i) => (
        <li key={i} className="flex flex-wrap gap-x-2">
          <span className="font-mono font-bold">{p.name}</span>
          <span>
            {formatPhaseTime(p.start)} → {p.end === null ? "until sold out" : formatPhaseTime(p.end)}
          </span>
          <span>· {Number(p.price) === 0 ? "free" : `${p.price} ${tokenSymbol}`}</span>
          <span>· {p.maxPerWallet === 0 ? "no wallet limit" : `${p.maxPerWallet} per wallet`}</span>
          <span>
            · {p.allowlistRoot ? `allowlist (${p.allowlistSize.toLocaleString("en-US")} wallets)` : "public"}
          </span>
        </li>
      ))}
    </ol>
  );
}
