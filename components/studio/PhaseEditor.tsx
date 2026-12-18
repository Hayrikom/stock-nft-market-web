"use client";

import { useMemo } from "react";
import { parseAllowlistText, MAX_ALLOWLIST_SIZE } from "../../lib/studio/merkle";
import { MAX_PHASES, MAX_PHASE_NAME, formatUtcTime } from "../../lib/studio/phases";

const inputClass =
  "w-full rounded-lg border border-zinc-400 bg-white/60 px-3 py-2 text-sm placeholder:text-zinc-500";
const smallButton =
  "rounded-lg border border-zinc-400 px-3 py-1.5 text-xs font-medium hover:bg-black/5 disabled:opacity-40";

// Formdaki bir fazin taslagi (yazilar; gonderirken sayiya cevrilir).
export type PhaseDraft = {
  key: number;
  name: string;
  start: string; // datetime-local (yerel saat)
  end: string;
  noEnd: boolean; // sadece son faz, sadece tek gorselli koleksiyon
  price: string;
  maxPerWallet: string; // bos ya da 0: limit yok
  useAllowlist: boolean;
  allowlist: string; // her satira bir cuzdan
};

let nextKey = 1;

// Unix saniyesini datetime-local girdisinin bekledigi yerel "YYYY-MM-DDTHH:MM" bicimine cevirir.
export function toLocalInput(seconds: number): string {
  const d = new Date(seconds * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(value: string): number | null {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

function nextHour(offsetHours: number): number {
  const now = new Date();
  now.setMinutes(0, 0, 0);
  return Math.floor(now.getTime() / 1000) + offsetHours * 3600;
}

export function newDraft(fields: Partial<PhaseDraft> = {}): PhaseDraft {
  const start = nextHour(25);
  return {
    key: nextKey++,
    name: "Public",
    start: toLocalInput(start),
    end: toLocalInput(start + 7 * 24 * 3600),
    noEnd: false,
    price: "",
    maxPerWallet: "",
    useAllowlist: false,
    allowlist: "",
    ...fields,
  };
}

// Hazir sablon: OG (ucretsiz, liste) -> WL (liste) -> Public. Yaratici zamanlari ve fiyatlari duzenler.
export function presetOgWlPublic(): PhaseDraft[] {
  const t = nextHour(25);
  const h = 3600;
  return [
    newDraft({ name: "OG", start: toLocalInput(t), end: toLocalInput(t + 2 * h), price: "0", maxPerWallet: "1", useAllowlist: true }),
    newDraft({ name: "WL", start: toLocalInput(t + 2 * h), end: toLocalInput(t + 6 * h), maxPerWallet: "2", useAllowlist: true }),
    newDraft({ name: "Public", start: toLocalInput(t + 6 * h), end: toLocalInput(t + 6 * h + 7 * 24 * h) }),
  ];
}

// Sunucuya gonderilecek bicim (sunucu her seyi yeniden dogrular).
export function draftsToPayload(drafts: PhaseDraft[]) {
  return drafts.map((d, i) => {
    const isLast = i === drafts.length - 1;
    return {
      name: d.name.trim(),
      start: fromLocalInput(d.start),
      end: isLast && d.noEnd ? null : fromLocalInput(d.end),
      price: d.price.trim(),
      maxPerWallet: d.maxPerWallet.trim() === "" ? 0 : Number(d.maxPerWallet),
      allowlist: d.useAllowlist ? d.allowlist : null,
    };
  });
}

// Secilen yerel saatin UTC karsiligi (girdinin altinda)
function UtcHint({ value }: { value: string }) {
  const seconds = fromLocalInput(value);
  return seconds === null ? null : <span className="text-zinc-600">= {formatUtcTime(seconds)}</span>;
}

function AllowlistField({ draft, onChange }: { draft: PhaseDraft; onChange: (patch: Partial<PhaseDraft>) => void }) {
  const parsed = useMemo(() => parseAllowlistText(draft.allowlist), [draft.allowlist]);
  const tooMany = parsed.addresses.length > MAX_ALLOWLIST_SIZE;
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span className="font-medium">Allowlist wallets (one address per line)</span>
      <textarea
        className={`${inputClass} font-mono text-xs`}
        rows={5}
        spellCheck={false}
        value={draft.allowlist}
        onChange={(e) => onChange({ allowlist: e.target.value })}
        placeholder={"0x1234...abcd\n0x5678...ef01"}
      />
      <span className={parsed.invalid.length > 0 || tooMany ? "text-red-700" : "text-zinc-600"}>
        {parsed.addresses.length.toLocaleString("en-US")} wallet{parsed.addresses.length === 1 ? "" : "s"}
        {parsed.duplicates > 0 ? ` (${parsed.duplicates} duplicates removed)` : ""}
        {parsed.invalid.length > 0 ? ` · not valid: ${parsed.invalid.slice(0, 3).join(", ")}` : ""}
        {tooMany ? ` · at most ${MAX_ALLOWLIST_SIZE.toLocaleString("en-US")}` : ""}
      </span>
    </label>
  );
}

// Tek bir fazin alanlari. Hem basvuru formunda hem de "fazi duzenle" ekraninda kullanilir.
export function PhaseFields({
  draft,
  onChange,
  isLast,
  allowNoEnd,
  tokenSymbol,
  hideName = false,
}: {
  draft: PhaseDraft;
  onChange: (patch: Partial<PhaseDraft>) => void;
  isLast: boolean;
  allowNoEnd: boolean;
  tokenSymbol: string;
  hideName?: boolean; // zincirdeki fazi duzenlerken ad degistirilemez (ad sadece basvuruda)
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className={`grid gap-3 ${hideName ? "sm:grid-cols-2" : "sm:grid-cols-[10rem_1fr_1fr]"}`}>
        {!hideName && (
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium">Phase name</span>
            <input
              className={inputClass}
              value={draft.name}
              maxLength={MAX_PHASE_NAME}
              onChange={(e) => onChange({ name: e.target.value })}
              placeholder="WL"
            />
          </label>
        )}
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-medium">Starts</span>
          <input type="datetime-local" className={inputClass} value={draft.start} onChange={(e) => onChange({ start: e.target.value })} />
          <UtcHint value={draft.start} />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-medium">Ends</span>
          <input
            type="datetime-local"
            className={inputClass}
            value={draft.end}
            disabled={isLast && allowNoEnd && draft.noEnd}
            onChange={(e) => onChange({ end: e.target.value })}
          />
          {!(isLast && allowNoEnd && draft.noEnd) && <UtcHint value={draft.end} />}
          {isLast && allowNoEnd && (
            <span className="flex items-center gap-1 text-zinc-700">
              <input type="checkbox" checked={draft.noEnd} onChange={(e) => onChange({ noEnd: e.target.checked })} />
              No end (open until sold out)
            </span>
          )}
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-medium">Price per NFT ({tokenSymbol}, 0 = free mint)</span>
          <input
            className={inputClass}
            inputMode="decimal"
            value={draft.price}
            onChange={(e) => onChange({ price: e.target.value.trim() })}
            placeholder="0.05"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-medium">Max per wallet (empty = no limit)</span>
          <input
            className={inputClass}
            inputMode="numeric"
            value={draft.maxPerWallet}
            onChange={(e) => onChange({ maxPerWallet: e.target.value.replace(/[^0-9]/g, "") })}
            placeholder="No limit"
          />
        </label>
      </div>

      <fieldset className="flex flex-wrap gap-4 text-xs">
        <label className="flex items-center gap-1">
          <input type="radio" checked={!draft.useAllowlist} onChange={() => onChange({ useAllowlist: false })} />
          Public (anyone can mint)
        </label>
        <label className="flex items-center gap-1">
          <input type="radio" checked={draft.useAllowlist} onChange={() => onChange({ useAllowlist: true })} />
          Allowlist only (OG / WL)
        </label>
      </fieldset>
      {draft.useAllowlist && <AllowlistField draft={draft} onChange={onChange} />}
    </div>
  );
}

// Basvuru formundaki faz listesi: ekle, sil, sirala.
export function PhaseEditor({
  drafts,
  onChange,
  allowNoEnd,
  tokenSymbol,
}: {
  drafts: PhaseDraft[];
  onChange: (drafts: PhaseDraft[]) => void;
  allowNoEnd: boolean;
  tokenSymbol: string;
}) {
  function patch(key: number, value: Partial<PhaseDraft>) {
    onChange(drafts.map((d) => (d.key === key ? { ...d, ...value } : d)));
  }

  function addPhase() {
    if (drafts.length >= MAX_PHASES) return;
    const last = drafts[drafts.length - 1];
    const lastEnd = last ? fromLocalInput(last.end) : null;
    const start = lastEnd ?? nextHour(25);
    onChange([
      ...drafts.map((d) => ({ ...d, noEnd: false })),
      newDraft({ name: "Public", start: toLocalInput(start), end: toLocalInput(start + 7 * 24 * 3600) }),
    ]);
  }

  function removePhase(key: number) {
    if (drafts.length <= 1) return;
    onChange(drafts.filter((d) => d.key !== key));
  }

  function move(index: number, dir: -1 | 1) {
    const j = index + dir;
    if (j < 0 || j >= drafts.length) return;
    const copy = [...drafts];
    [copy[index], copy[j]] = [copy[j], copy[index]];
    onChange(copy.map((d, i) => (i === copy.length - 1 ? d : { ...d, noEnd: false })));
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">Mint phases</p>
        <button type="button" className={smallButton} onClick={() => onChange(presetOgWlPublic())}>
          Use OG → WL → Public template
        </button>
      </div>
      <p className="text-xs text-zinc-600">
        Phases run in order and cannot overlap. Enter times in your local time; the UTC time is shown below each one.
      </p>

      <ol className="flex flex-col gap-3">
        {drafts.map((d, i) => (
          <li key={d.key} className="rounded-lg border border-zinc-400 bg-white/40 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold">Phase {i + 1}</span>
              <span className="flex gap-1">
                <button type="button" className={smallButton} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                  ↑
                </button>
                <button
                  type="button"
                  className={smallButton}
                  disabled={i === drafts.length - 1}
                  onClick={() => move(i, 1)}
                  aria-label="Move down"
                >
                  ↓
                </button>
                <button type="button" className={smallButton} disabled={drafts.length <= 1} onClick={() => removePhase(d.key)}>
                  Remove
                </button>
              </span>
            </div>
            <PhaseFields
              draft={d}
              onChange={(value) => patch(d.key, value)}
              isLast={i === drafts.length - 1}
              allowNoEnd={allowNoEnd}
              tokenSymbol={tokenSymbol}
            />
          </li>
        ))}
      </ol>

      <button type="button" className={`${smallButton} self-start`} disabled={drafts.length >= MAX_PHASES} onClick={addPhase}>
        Add phase ({drafts.length}/{MAX_PHASES})
      </button>
    </div>
  );
}
