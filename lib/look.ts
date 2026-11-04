// Polaroid kartlarin ortak gorunumu: renkli yer tutucu gorsel, hafif egim, raptiye rengi.
// Gercek gorseller (metadata) gelince GRADIENTS yerini gorsele birakacak.
export const GRADIENTS = [
  "from-rose-400 to-orange-300",
  "from-sky-400 to-indigo-400",
  "from-emerald-400 to-teal-300",
  "from-fuchsia-400 to-purple-400",
  "from-amber-300 to-lime-300",
  "from-cyan-400 to-blue-400",
];

export const TILTS = ["-rotate-2", "rotate-1", "-rotate-1", "rotate-2"];
export const PINS = ["pin-red", "pin-yellow", "pin-green", "pin-blue"];

export function gradientFor(tokenId: bigint): string {
  return GRADIENTS[Number(tokenId % BigInt(GRADIENTS.length))];
}

export function lookFor(id: bigint): { tilt: string; pin: string } {
  const index = Number(id % BigInt(TILTS.length));
  return { tilt: TILTS[index], pin: PINS[index] };
}
