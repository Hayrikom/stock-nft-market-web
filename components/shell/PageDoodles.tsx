import type { ReactNode } from "react";
import { LIVELY_BOARD } from "../../config/effects";
import { Chalk, P } from "../home/Doodles";

// Profile, Studio ve Swap sayfalarinin tebesir cizimleri. Her sayfanin cizimleri kendi konusuyla ilgili.
// Kenar cizimleri sadece genis ekranda (1400px+) gorunur; kapsayici "relative" olmali.

type Shape = { box: string; art: ReactNode };

const star: Shape = { box: "0 0 80 80", art: <P d="M40 6L49 30L74 31L54 46L62 71L40 57L18 71L26 46L6 31L31 30Z" /> };
const spiral: Shape = {
  box: "0 0 90 90",
  art: <P d="M46 46C50 40 58 46 54 54C48 64 32 58 33 44C35 26 60 24 68 40C78 62 56 80 36 74C14 66 10 40 24 22" />,
};
const heart: Shape = {
  box: "0 0 90 84",
  art: <P d="M45 76C22 58 8 44 9 27C10 10 34 4 45 24C55 4 80 9 81 27C82 44 67 58 45 76Z" />,
};
const wallet: Shape = {
  box: "0 0 110 90",
  art: (
    <>
      <P d="M10 26C10 18 14 16 20 15L82 7V24" />
      <P d="M10 26C10 24 12 24 16 24H92C97 24 99 26 99 31V74C99 79 97 81 92 81H18C12 81 10 78 10 73Z" />
      <P d="M99 43H76C66 43 66 62 76 62H99" />
      <P d="M79 51C82 51 82 55 79 55C76 55 76 51 79 51" />
    </>
  ),
};
const photos: Shape = {
  box: "0 0 120 116",
  art: (
    <>
      <P d="M28 30L90 14L110 90L48 106Z" />
      <P d="M20 24L12 27L24 92" />
      <P d="M38 35L87 22L99 68L50 81Z" />
      <P d="M52 74L62 52L74 62L80 50L93 67" />
    </>
  ),
};
const pencil: Shape = {
  box: "0 0 110 110",
  art: (
    <>
      <P d="M14 96L22 70L76 16C82 10 98 26 92 32L38 86Z" />
      <P d="M22 70C30 70 38 78 38 86" />
      <P d="M66 26L82 42" />
      <P d="M50 100C64 94 78 104 98 97" />
    </>
  ),
};
const palette: Shape = {
  box: "0 0 110 96",
  art: (
    <>
      <P d="M56 8C26 8 8 26 8 48C8 72 30 88 52 88C66 88 60 76 62 70C66 60 80 68 92 62C112 50 96 8 56 8Z" />
      <P d="M28 40C34 40 34 49 28 49C22 49 22 40 28 40" />
      <P d="M46 24C52 24 52 33 46 33C40 33 40 24 46 24" />
      <P d="M72 28C78 28 78 37 72 37C66 37 66 28 72 28" />
      <P d="M32 62C38 62 38 71 32 71C26 71 26 62 32 62" />
    </>
  ),
};
const bulb: Shape = {
  box: "0 0 110 120",
  art: (
    <>
      <P d="M44 84C44 70 30 64 30 46C30 30 41 20 55 20C69 20 80 30 80 46C80 64 66 70 66 84Z" />
      <P d="M44 93H66" />
      <P d="M48 101H62" />
      <P d="M55 4V11" />
      <P d="M20 14L26 20" />
      <P d="M90 14L84 20" />
      <P d="M8 46H18" />
      <P d="M92 46H102" />
    </>
  ),
};
const rocket: Shape = {
  box: "0 0 90 126",
  art: (
    <>
      <P d="M45 6C64 24 66 56 60 84H30C24 56 26 24 45 6Z" />
      <P d="M45 36C54 36 54 50 45 50C36 50 36 36 45 36" />
      <P d="M28 60L12 82L30 84" />
      <P d="M62 60L78 82L60 84" />
      <P d="M36 92L32 112" />
      <P d="M45 92V120" />
      <P d="M54 92L58 112" />
    </>
  ),
};
const swapArrows: Shape = {
  box: "0 0 110 100",
  art: (
    <>
      <P d="M16 44C22 14 66 4 90 32" />
      <P d="M92 12L91 33L70 31" />
      <P d="M94 56C88 86 44 96 20 68" />
      <P d="M18 88L19 67L40 69" />
    </>
  ),
};
const coins: Shape = {
  box: "0 0 110 100",
  art: (
    <>
      <P d="M12 28C12 14 66 14 66 28C66 42 12 42 12 28Z" />
      <P d="M12 28V46C12 60 66 60 66 46V28" />
      <P d="M12 46V64C12 78 66 78 66 64V46" />
      <P d="M76 52C94 52 102 62 102 73C102 85 92 94 78 94C64 94 56 85 57 78" />
      <P d="M79 62V84" />
    </>
  ),
};
const candles: Shape = {
  box: "0 0 100 110",
  art: (
    <>
      <P d="M20 14V96" />
      <P d="M11 34H29V74H11Z" />
      <P d="M50 6V80" />
      <P d="M41 22H59V58H41Z" />
      <P d="M80 20V104" />
      <P d="M71 30H89V84H71Z" />
    </>
  ),
};

type Spot = { shape: Shape; at: string };

function Margins({ spots }: { spots: Spot[] }) {
  if (!LIVELY_BOARD) return null;
  return (
    <>
      {spots.map((s, i) => (
        <Chalk
          key={i}
          box={s.shape.box}
          className={`absolute hidden min-[1400px]:block ${s.at}`}
          delay={0.3 + i * 0.25}
        >
          {s.shape.art}
        </Chalk>
      ))}
    </>
  );
}

const hand = "motto font-hand leading-none text-white/85";

// ---------- Profile ----------

export function ProfileMargins() {
  return (
    <Margins
      spots={[
        { shape: wallet, at: "-left-32 top-12 w-24 -rotate-6" },
        { shape: heart, at: "-right-28 top-10 w-16 rotate-12" },
        { shape: spiral, at: "-left-32 top-[19rem] w-20" },
        { shape: coins, at: "-right-32 top-[16rem] w-24" },
        { shape: star, at: "-left-28 top-[33rem] w-16 rotate-6" },
        { shape: star, at: "-right-28 top-[32rem] w-14 -rotate-12" },
      ]}
    />
  );
}

// "My NFTs" notunun sagi
export function ProfileNoteDoodle() {
  if (!LIVELY_BOARD) return null;
  return (
    <div className="pointer-events-none absolute left-[30rem] top-3 hidden items-center gap-3 lg:flex">
      <p className={`${hand} -rotate-3 text-3xl`}>all yours</p>
      <Chalk box={heart.box} className="w-11 rotate-6" delay={1}>
        {heart.art}
      </Chalk>
    </div>
  );
}

// Cuzdan bagli degilken bos kalan sag taraf: ok, sag ustteki cuzdan dugmesini gosterir
export function ProfileEmptyDoodle() {
  if (!LIVELY_BOARD) return null;
  return (
    <div className="pointer-events-none flex flex-col items-center gap-6 pt-2 lg:items-end lg:pr-6">
      <div className="flex items-end gap-4">
        <p className={`${hand} max-w-64 -rotate-3 text-center text-3xl`}>connect your wallet to see your NFTs</p>
        <Chalk box="0 0 90 100" className="hidden w-20 lg:block" delay={1}>
          <P d="M8 88C40 92 70 70 72 14" />
          <P d="M56 28L73 11L85 31" />
        </Chalk>
      </div>
      <Chalk box={photos.box} className="w-40 lg:mr-40" delay={1.4}>
        {photos.art}
      </Chalk>
    </div>
  );
}

// ---------- Studio ----------

// long: basvuru formu aciksa sayfa uzundur, kenarlara asagida da cizim konur
export function StudioMargins({ long }: { long: boolean }) {
  return (
    <Margins
      spots={[
        { shape: pencil, at: "-left-32 top-10 w-24" },
        { shape: star, at: "-right-28 top-10 w-16 rotate-12" },
        { shape: palette, at: "-left-32 top-[20rem] w-24 rotate-6" },
        { shape: rocket, at: "-right-32 top-[17rem] w-20 rotate-[14deg]" },
        ...(long
          ? [
              { shape: spiral, at: "-left-32 top-[35rem] w-20" },
              { shape: photos, at: "-right-32 top-[34rem] w-24" },
              { shape: heart, at: "-left-28 top-[49rem] w-16 -rotate-12" },
              { shape: pencil, at: "-right-32 top-[50rem] w-20 rotate-12" },
              { shape: star, at: "-left-28 top-[62rem] w-16" },
            ]
          : []),
      ]}
    />
  );
}

// Sag sutunun bos yeri
export function StudioIdeaDoodle() {
  if (!LIVELY_BOARD) return null;
  return (
    <div className="pointer-events-none hidden flex-col items-center gap-4 pt-6 lg:flex">
      <Chalk box={bulb.box} className="w-32 rotate-6" delay={0.6}>
        {bulb.art}
      </Chalk>
      <p className={`${hand} -rotate-3 text-4xl`}>got an idea?</p>
      <Chalk box="0 0 170 14" className="-mt-3 w-40 -rotate-3" delay={1.6}>
        <P d="M4 8C34 3 58 11 88 6S142 4 166 8" />
      </Chalk>
    </div>
  );
}

// ---------- Swap ----------

export function SwapMargins() {
  return (
    <Margins
      spots={[
        { shape: coins, at: "-left-32 top-10 w-24 -rotate-6" },
        { shape: star, at: "-right-28 top-8 w-16 rotate-12" },
        { shape: candles, at: "-left-32 top-[20rem] w-24 rotate-3" },
        { shape: swapArrows, at: "-right-32 top-[17rem] w-24 rotate-6" },
      ]}
    />
  );
}

// "Swap" notunun sagi: kartlara inen ok
export function SwapNoteDoodle() {
  if (!LIVELY_BOARD) return null;
  return (
    <div className="pointer-events-none absolute left-[30rem] top-0 hidden items-start gap-5 lg:flex">
      <div>
        <p className={`${hand} -rotate-2 text-3xl`}>get your stocks here,</p>
        <p className={`${hand} -rotate-2 text-3xl`}>then start collecting</p>
      </div>
      <Chalk box="0 0 100 90" className="mt-2 w-24" delay={1}>
        <P d="M8 14C52 6 84 24 78 76" />
        <P d="M62 62L77 79L91 60" />
      </Chalk>
    </div>
  );
}

// ---------- FAQ ----------

const question: Shape = {
  box: "0 0 90 120",
  art: (
    <>
      <P d="M16 36C14 14 34 6 48 8C68 10 78 26 70 42C62 56 46 56 45 78" />
      <P d="M45 98C51 98 51 107 45 107C39 107 39 98 45 98" />
    </>
  ),
};

export function FaqMargins() {
  return (
    <Margins
      spots={[
        { shape: question, at: "-left-32 top-10 w-20 -rotate-12" },
        { shape: star, at: "-right-28 top-12 w-16 rotate-12" },
        { shape: bulb, at: "-right-32 top-[20rem] w-24 rotate-6" },
        { shape: spiral, at: "-left-32 top-[24rem] w-20" },
        { shape: coins, at: "-right-32 top-[38rem] w-24" },
        { shape: heart, at: "-left-28 top-[42rem] w-16 -rotate-12" },
      ]}
    />
  );
}

// Soldaki notun alti: sorulari gosteren ok
export function FaqNoteDoodle() {
  if (!LIVELY_BOARD) return null;
  return (
    <div className="pointer-events-none hidden items-end gap-3 pl-6 lg:flex">
      <p className={`${hand} -rotate-3 text-3xl`}>pick a question</p>
      <Chalk box="0 0 100 70" className="mb-1 w-16" delay={1}>
        <P d="M6 56C30 62 66 54 88 22" />
        <P d="M68 22L89 20L92 42" />
      </Chalk>
    </div>
  );
}
