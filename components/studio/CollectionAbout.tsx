"use client";

import { useState } from "react";
import type { Address } from "viem";
import { useCollectionInfo } from "../../lib/studio/useCollectionInfo";

const LONG = 220;

// Yaraticinin Studio basvurusunda yazdigi aciklama. Yoksa hicbir sey gostermez; uzunsa kisaltir.
export function CollectionAbout({ contract, className = "" }: { contract: Address; className?: string }) {
  const [open, setOpen] = useState(false);
  const text = useCollectionInfo(contract).data?.description.trim();
  if (!text) return null;

  const long = text.length > LONG || text.split("\n").length > 3;
  return (
    <div className={`text-sm text-zinc-800 ${className}`}>
      <p className={`whitespace-pre-line break-words ${long && !open ? "line-clamp-3" : ""}`}>{text}</p>
      {long && (
        <button
          type="button"
          className="mt-1 text-xs font-medium underline"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}
