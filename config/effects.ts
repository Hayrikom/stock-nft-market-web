import { APP_ENV } from "./chains";

// Pano hareketleri: borsa seridi, sallanan kartlar, tebesir cizimleri, SOLD damgasi.
// Once sadece testnet'te acik. Mainnet'te de acmak icin: export const LIVELY_BOARD = true;
export const LIVELY_BOARD: boolean = APP_ENV !== "mainnet";
