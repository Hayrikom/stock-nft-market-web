import Link from "next/link";

export function Logo() {
  return (
    <Link
      href="/"
      aria-label="Stock NFT Market home"
      className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1f5fff] font-mono text-lg font-bold text-white"
    >
      S
    </Link>
  );
}