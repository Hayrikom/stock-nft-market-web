"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GridIcon, PencilIcon, SwapIcon, UserIcon } from "./icons";

const items = [
  { href: "/profile", label: "Profile", Icon: UserIcon },
  { href: "/", label: "Marketplace", Icon: GridIcon },
  { href: "/studio", label: "Studio", Icon: PencilIcon },
  { href: "/swap", label: "Swap", Icon: SwapIcon },
] as const;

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
          "flex flex-col items-center gap-1 rounded-xl px-3 py-2 font-mono text-[11px]";
        const inner = (
          <>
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