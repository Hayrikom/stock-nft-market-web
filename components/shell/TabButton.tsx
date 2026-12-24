import type { ReactNode } from "react";

// Pano sekmesi: acik olan sari not, digerleri tebesir cerceve.
export function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`rounded-lg px-5 py-2.5 font-mono text-base font-bold transition-colors ${
        active
          ? "-rotate-1 bg-[#ffe27a] text-[#2b2510] shadow-[0_6px_12px_rgba(15,35,65,0.3)]"
          : "border-2 border-dashed border-white/60 text-white hover:border-white"
      }`}
    >
      {children}
    </button>
  );
}
