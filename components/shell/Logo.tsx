import Link from "next/link";

// Stoock logosu: panoya raptiyeyle tutturulmus, sola egik kare kagit (public/stoock-logo.svg).
export function Logo({ size = 80 }: { size?: number }) {
  return (
    <Link href="/" aria-label="Stoock home" className="block shrink-0" style={{ width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/stoock-logo.svg" alt="Stoock" width={size} height={size} className="h-full w-full" />
    </Link>
  );
}
