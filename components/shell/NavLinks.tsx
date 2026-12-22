"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LIVELY_BOARD } from "../../config/effects";
import { GridIcon, PencilIcon, SwapIcon, UserIcon } from "./icons";

const items = [
  { href: "/profile", label: "Profile", Icon: UserIcon },
  { href: "/", label: "Marketplace", Icon: GridIcon },
  { href: "/studio", label: "Studio", Icon: PencilIcon },
  { href: "/swap", label: "Swap", Icon: SwapIcon },
] as const;

// Acik sayfanin etrafina tebesirle cizilen daire (iki tur atan, tam kapanmayan bir cizgi)
function ChalkRing() {
  return (
    <svg
      viewBox="0 0 100 80"
      preserveAspectRatio="none"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      className="chalk pointer-events-none absolute -inset-y-1 inset-x-0 h-[calc(100%+0.5rem)] w-full text-white"
    >
      <path
        pathLength={1}
        vectorEffect="non-scaling-stroke"
        d="M62 4C28 1 6 4 4 34C2 66 10 76 50 76C88 76 98 68 97 38C96 8 82 3 40 5C26 6 15 9 10 17"
      />
    </svg>
  );
}

export function NavLinks({ variant }: { variant: "sidebar" | "bottom" }) {
  const pathname = usePathname();
  const listClass =
    variant === "sidebar" ? "flex flex-col gap-2" : "flex justify-around py-1";

  return (
    <ul className={listClass}>
      {items.map(({ href, label, Icon }) => {
        const active =
          href !== null &&
          (href === "/" ? pathname === "/" : pathname.startsWith(href));
        const base =
          "bar-link relative flex flex-col items-center gap-1 rounded-xl px-3 py-2 font-mono text-[11px]";
        const inner = (
          <>
            {LIVELY_BOARD && active && <ChalkRing />}
            <Icon />
            <span>{label}</span>
          </>
        );

        return (
          <li key={label}>
            {href === null ? (
              <span
                className={`${base} cursor-not-allowed text-white/35`}
                title="Coming soon"
              >
                {inner}
                <span className="text-[9px] uppercase tracking-wide">Soon</span>
              </span>
            ) : (
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`${base} ${
                  active
                    ? "bg-white/10 text-[#6f98ff]"
                    : "text-white/70 hover:text-white"
                }`}
              >
                {inner}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}