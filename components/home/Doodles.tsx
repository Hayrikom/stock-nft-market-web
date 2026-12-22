import type { ReactNode } from "react";
import { LIVELY_BOARD } from "../../config/effects";

// Panodaki bosluklari dolduran tebesir cizimleri. Sayfa acilinca kendi kendine cizilir (globals.css: .chalk).
export function Chalk({
  box,
  className,
  delay = 0,
  children,
}: {
  box: string;
  className: string;
  delay?: number;
  children: ReactNode;
}) {
  return (
    <svg
      viewBox={box}
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`chalk pointer-events-none text-white/75 ${className}`}
      style={{ "--chalk-delay": `${delay}s` } as React.CSSProperties}
    >
      {children}
    </svg>
  );
}

export const P = ({ d }: { d: string }) => <path pathLength={1} d={d} />;

// "Collect. Trade." yazisi: elle yazilir gibi belirir, altina cizgi cekilir; sagda yukselen grafik.
export function Motto() {
  return (
    <div className="flex items-end justify-between gap-6 sm:ml-6 sm:pr-6">
      <div className="-rotate-2">
        <p className="motto font-hand text-3xl text-white/90">Collect. Trade.</p>
        {LIVELY_BOARD && (
          <Chalk box="0 0 170 14" className="-mt-0.5 h-3.5 w-[10.5rem]" delay={1.3}>
            <P d="M4 8C34 3 58 11 88 6S142 4 166 8" />
          </Chalk>
        )}
      </div>
      {LIVELY_BOARD && (
        <Chalk box="0 0 200 84" className="hidden h-20 w-48 translate-y-6 sm:block" delay={0.5}>
          <P d="M10 6C9 30 11 54 10 76C60 74 130 77 188 75" />
          <P d="M22 62L48 46L68 54L96 30L118 40L164 10" />
          <P d="M148 9L166 8L163 26" />
        </Chalk>
      )}
    </div>
  );
}

// Marketplace notundan kartlara inen ok
export function ArrowToCards() {
  if (!LIVELY_BOARD) return null;
  return (
    <div className="pointer-events-none absolute left-[29.5rem] top-0 hidden lg:block">
      <p className="motto font-hand rotate-3 text-2xl leading-none text-white/85">pick your favorite</p>
      <Chalk box="0 0 110 80" className="ml-6 mt-1 h-20 w-28" delay={1}>
        <P d="M84 6C104 34 74 56 52 40C38 28 60 16 68 32C76 52 46 66 14 68" />
        <P d="M28 56L13 68L29 77" />
      </Chalk>
    </div>
  );
}

// Genis ekranlarda icerigin iki yanindaki bos kenarlar
export function MarginDoodles() {
  if (!LIVELY_BOARD) return null;
  const side = "absolute hidden min-[1400px]:block";
  return (
    <>
      <Chalk box="0 0 90 90" className={`${side} -left-32 top-16 w-20 -rotate-12`} delay={0.4}>
        <P d="M45 8C67 7 83 24 82 46C81 68 65 82 44 82C23 82 8 66 8 45C8 24 23 9 45 8Z" />
        <P d="M57 32C54 26 38 24 35 33C32 44 58 43 57 56C55 66 37 65 32 57" />
        <P d="M45 19V71" />
      </Chalk>
      <Chalk box="0 0 100 110" className={`${side} -left-32 top-[22rem] w-24 rotate-3`} delay={0.8}>
        <P d="M20 14V96" /><P d="M11 34H29V74H11Z" />
        <P d="M50 6V80" /><P d="M41 22H59V58H41Z" />
        <P d="M80 20V104" /><P d="M71 30H89V84H71Z" />
      </Chalk>
      <Chalk box="0 0 80 80" className={`${side} -left-28 top-[40rem] w-16 rotate-6`} delay={1.2}>
        <P d="M40 6L49 30L74 31L54 46L62 71L40 57L18 71L26 46L6 31L31 30Z" />
      </Chalk>
      <Chalk box="0 0 80 80" className={`${side} -right-28 top-10 w-16 rotate-12`} delay={0.6}>
        <P d="M40 6L49 30L74 31L54 46L62 71L40 57L18 71L26 46L6 31L31 30Z" />
      </Chalk>
      <Chalk box="0 0 100 120" className={`${side} -right-32 top-[17rem] w-24 rotate-6`} delay={1}>
        <P d="M12 10H88V110H12Z" /><P d="M22 20H78V78H22Z" />
        <P d="M24 72L42 48L54 62L64 52L77 70" /><P d="M60 32C68 28 72 40 64 41C57 42 55 34 60 32" />
        <P d="M28 94H66" />
      </Chalk>
      <Chalk box="0 0 90 90" className={`${side} -right-32 top-[36rem] w-20 -rotate-6`} delay={1.4}>
        <P d="M46 46C50 40 58 46 54 54C48 64 32 58 33 44C35 26 60 24 68 40C78 62 56 80 36 74C14 66 10 40 24 22" />
      </Chalk>
    </>
  );
}
