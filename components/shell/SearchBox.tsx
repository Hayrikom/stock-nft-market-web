"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { getAddress, isAddress } from "viem";
import { useStudioCollections, type StudioCollection } from "../../lib/studio/useStudioCollections";
import { CollectionImage } from "../studio/CollectionImage";

type Result = {
  key: string;
  href: string;
  title: string;
  subtitle: string;
  collection: StudioCollection | null;
};

const MAX_RESULTS = 6;

function shorten(address: string): string {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

// "STOOCK #12", "stoock 12", "#12" gibi yazimlardan koleksiyon metnini ve NFT numarasini ayirir.
function splitTokenQuery(query: string): { text: string; tokenId: number | null } {
  const match = query.match(/^(.*?)\s*#?\s*(\d{1,6})$/);
  if (!match) return { text: query, tokenId: null };
  return { text: match[1].trim(), tokenId: Number(match[2]) };
}

function buildResults(query: string, collections: StudioCollection[]): Result[] {
  const q = query.trim();
  if (q.length === 0) return [];
  const results: Result[] = [];

  // Kontrat adresi yapistirildiysa dogrudan koleksiyon sayfasi
  if (isAddress(q, { strict: false })) {
    const known = collections.find((c) => c.address.toLowerCase() === q.toLowerCase()) ?? null;
    results.push({
      key: `addr-${q}`,
      href: `/collection/${getAddress(q)}`,
      title: known ? known.name : "Open collection",
      subtitle: shorten(q),
      collection: known,
    });
    return results;
  }

  const lower = q.toLowerCase();
  const matches = (c: StudioCollection, text: string) =>
    text.length > 0 && (c.name.toLowerCase().includes(text) || c.symbol.toLowerCase().includes(text));

  // NFT: "koleksiyon #numara"
  const { text, tokenId } = splitTokenQuery(lower);
  if (tokenId !== null && tokenId > 0) {
    const pool = text.length > 0 ? collections.filter((c) => matches(c, text)) : [];
    for (const c of pool) {
      if (BigInt(tokenId) > c.totalSupply) continue; // henuz mint edilmemis
      results.push({
        key: `nft-${c.address}-${tokenId}`,
        href: `/nft/${c.address}/${tokenId}`,
        title: `${c.name} #${tokenId}`,
        subtitle: "NFT",
        collection: c,
      });
      if (results.length >= 3) break;
    }
  }

  // Koleksiyonlar: ad ya da sembol iceriyorsa (bastan eslesenler once)
  const found = collections
    .filter((c) => matches(c, lower))
    .sort((a, b) => Number(b.name.toLowerCase().startsWith(lower)) - Number(a.name.toLowerCase().startsWith(lower)));
  for (const c of found) {
    if (results.length >= MAX_RESULTS) break;
    results.push({
      key: `col-${c.address}`,
      href: `/collection/${c.address}`,
      title: c.name,
      subtitle: `${c.symbol} · ${c.totalSupply.toString()} / ${c.maxSupply.toString()} minted`,
      collection: c,
    });
  }
  return results;
}

// Ust cubuktaki arama: koleksiyon adi/sembolu, "koleksiyon #numara" ile NFT, ya da kontrat adresi.
export function SearchBox() {
  const router = useRouter();
  const collections = useStudioCollections(50);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => buildResults(query, collections.data ?? []), [query, collections.data]);

  // Kutunun disina tiklaninca sonuclari kapat
  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  function go(result: Result) {
    setOpen(false);
    setQuery("");
    router.push(result.href);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === "Enter") {
      const pick = results[active] ?? results[0];
      if (pick) {
        event.preventDefault();
        go(pick);
      }
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  const showPanel = open && query.trim().length > 0;

  return (
    <div ref={boxRef} className="relative w-full md:max-w-md">
      <input
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Search collections, NFTs or address"
        aria-label="Search collections and NFTs"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls="search-results"
        autoComplete="off"
        spellCheck={false}
        className="bar-search w-full rounded-full bg-white/10 px-4 py-2 text-base text-white md:py-2.5 md:text-sm placeholder:text-white/45 focus:bg-white/15 focus:outline-none focus:ring-2 focus:ring-white/30"
      />

      {showPanel && (
        <ul
          id="search-results"
          role="listbox"
          className="bar-panel absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-white/10 bg-[#16171a] py-1 shadow-xl"
        >
          {collections.isLoading && results.length === 0 ? (
            <li className="px-4 py-3 text-sm text-white/60">Loading collections...</li>
          ) : results.length === 0 ? (
            <li className="px-4 py-3 text-sm text-white/60">No collections found.</li>
          ) : (
            results.map((r, i) => (
              <li key={r.key} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(r)}
                  className={`flex w-full items-center gap-3 px-4 py-2 text-left ${i === active ? "bg-white/10" : ""}`}
                >
                  <span className="h-9 w-9 shrink-0 overflow-hidden rounded bg-white/10">
                    {r.collection && (
                      <CollectionImage
                        address={r.collection.address}
                        alt=""
                        className="h-full w-full object-cover"
                        fallback={null}
                      />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-mono text-sm font-bold text-white">{r.title}</span>
                    <span className="block truncate text-xs text-white/55">{r.subtitle}</span>
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
