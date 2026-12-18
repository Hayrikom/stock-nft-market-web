import { createPublicClient, http, parseEventLogs, parseUnits } from "viem";
import type { Hash, TransactionReceipt } from "viem";
import { networkConfig } from "../../config/chains";
import {
  dropFactoryAbi,
  phasedCollectionAbi,
  phasedDropFactoryAbi,
  phasedEditionFactoryAbi,
  studioFactoryAbi,
} from "../../config/studioAbis";
import { phasesMatch, type ChainPhase } from "./phases";
import type { Application } from "./repo";

// Sunucu tarafi okumalar (onay islemini zincirden dogrulama). Tarayicidaki RPC anahtari sitenin alan adina
// kisitli oldugu icin sunucudan gelen istekleri reddeder; bu yuzden sunucunun kendi gizli RPC adresi
// (SERVER_RPC_URL) varsa o kullanilir. Yoksa sitenin genel RPC adresine dusulur.
export function getPublicClient() {
  const serverRpc = process.env.SERVER_RPC_URL?.trim();
  return createPublicClient({
    chain: networkConfig.chain,
    transport: http(serverRpc || networkConfig.rpcUrl),
  });
}

export type ReceiptReader = {
  getTransactionReceipt(args: { hash: Hash }): Promise<TransactionReceipt>;
};

export type DropReceiptReader = ReceiptReader & {
  getBlock(args: { blockNumber: bigint }): Promise<{ timestamp: bigint }>;
};

export type CreationCheck =
  | { ok: true; collection: string }
  | { ok: false; status: number; error: string };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function readReceipt(
  client: ReceiptReader,
  txHash: string,
  attempts: number,
  delayMs: number
): Promise<{ ok: true; receipt: TransactionReceipt } | { ok: false; status: number; error: string }> {
  let receipt: TransactionReceipt | null = null;
  for (let i = 0; i < attempts && !receipt; i++) {
    try {
      receipt = await client.getTransactionReceipt({ hash: txHash as Hash });
    } catch {
      if (i < attempts - 1) await sleep(delayMs);
    }
  }
  if (!receipt) {
    return { ok: false, status: 409, error: "Transaction not found yet. Wait a few seconds and try again." };
  }
  if (receipt.status !== "success") {
    return { ok: false, status: 400, error: "The transaction failed on-chain." };
  }
  return { ok: true, receipt };
}

// Yonetici bir koleksiyon olusturma islemi gonderdi. Sunucu bu islemi ZINCIRDEN okuyup dogrular:
// islem basarili mi, fabrikanin "CollectionCreated" olayini icerir mi ve olaydaki yaratici, token, fiyat,
// arz ve metadata adresi basvuruyla BIREBIR ayni mi? Tarayicinin soyledigine guvenilmez.
export async function verifyCreationTx(
  client: ReceiptReader,
  app: Application,
  txHash: string,
  factory: string,
  options: { attempts?: number; delayMs?: number } = {}
): Promise<CreationCheck> {
  const attempts = options.attempts ?? 4;
  const delayMs = options.delayMs ?? 1500;

  const got = await readReceipt(client, txHash, attempts, delayMs);
  if (!got.ok) return got;
  const receipt = got.receipt;

  const events = parseEventLogs({
    abi: studioFactoryAbi,
    eventName: "CollectionCreated",
    logs: receipt.logs,
  }).filter((log) => log.address.toLowerCase() === factory.toLowerCase());
  if (events.length !== 1) {
    return { ok: false, status: 400, error: "No collection creation by the factory was found in this transaction." };
  }
  const ev = events[0].args;

  const token = networkConfig.stockTokens.find((t) => t.address.toLowerCase() === app.paymentToken);
  if (!token) return { ok: false, status: 400, error: "Payment token is not supported." };

  const matches =
    ev.creator.toLowerCase() === app.creator &&
    ev.paymentToken.toLowerCase() === app.paymentToken &&
    ev.price === parseUnits(app.mintPrice, token.decimals) &&
    ev.maxSupply === BigInt(app.supply) &&
    (app.metadataUri !== null
      ? ev.metadataURI === app.metadataUri // IPFS'e sabitlenmis metadata: birebir ayni olmali
      : ev.metadataURI.endsWith(`/api/studio/metadata/${app.id}`)); // eski basvurular (gorselsiz)
  if (!matches) {
    return { ok: false, status: 400, error: "The created collection does not match this application." };
  }

  return { ok: true, collection: ev.collection.toLowerCase() };
}

// Mint bitis zamani, islemin blok zamani + basvurudaki gun sayisi olmali. Yonetici islemi imzalarken
// zamani tarayicidan hesaplar; cuzdan onayi gecikebilecegi icin 6 saat tolerans taninir.
const MINT_END_TOLERANCE_SECONDS = BigInt(6 * 60 * 60);

// Drop (her NFT'si farkli) koleksiyon olusturma islemini zincirden dogrular: DropFactory'nin "DropCreated"
// olayi; yaratici, token, fiyat, arz, klasor adresi, gizli metadata ve mint suresi basvuruyla ayni mi?
export async function verifyDropCreationTx(
  client: DropReceiptReader,
  app: Application,
  txHash: string,
  factory: string,
  options: { attempts?: number; delayMs?: number } = {}
): Promise<CreationCheck> {
  const got = await readReceipt(client, txHash, options.attempts ?? 4, options.delayMs ?? 1500);
  if (!got.ok) return got;
  const receipt = got.receipt;

  const events = parseEventLogs({
    abi: dropFactoryAbi,
    eventName: "DropCreated",
    logs: receipt.logs,
  }).filter((log) => log.address.toLowerCase() === factory.toLowerCase());
  if (events.length !== 1) {
    return { ok: false, status: 400, error: "No drop creation by the factory was found in this transaction." };
  }
  const ev = events[0].args;

  const token = networkConfig.stockTokens.find((t) => t.address.toLowerCase() === app.paymentToken);
  if (!token) return { ok: false, status: 400, error: "Payment token is not supported." };
  if (app.kind !== "drop" || !app.baseUri || !app.mintDays || !app.metadataUri) {
    return { ok: false, status: 400, error: "This application is not a complete drop application." };
  }

  const block = await client.getBlock({ blockNumber: receipt.blockNumber });
  const expectedEnd = block.timestamp + BigInt(app.mintDays * 24 * 60 * 60);
  const diff = ev.mintEnd > expectedEnd ? ev.mintEnd - expectedEnd : expectedEnd - ev.mintEnd;

  const matches =
    ev.creator.toLowerCase() === app.creator &&
    ev.paymentToken.toLowerCase() === app.paymentToken &&
    ev.price === parseUnits(app.mintPrice, token.decimals) &&
    ev.maxSupply === BigInt(app.supply) &&
    ev.baseURI === app.baseUri &&
    ev.hiddenURI === app.metadataUri &&
    diff <= MINT_END_TOLERANCE_SECONDS;
  if (!matches) {
    return { ok: false, status: 400, error: "The created drop does not match this application." };
  }

  return { ok: true, collection: ev.collection.toLowerCase() };
}

export type PhasedReceiptReader = ReceiptReader & {
  readContract(args: {
    address: `0x${string}`;
    abi: typeof phasedCollectionAbi;
    functionName: "allPhases";
    blockNumber?: bigint;
  }): Promise<readonly ChainPhase[]>;
};

// Fazli koleksiyon olusturma islemini zincirden dogrular: fabrikanin olayi (yaratici, token, arz, metadata /
// klasor adresi, faz sayisi) ve koleksiyonun fazlari (zaman, fiyat, limit, izin listesi koku) basvuruyla birebir ayni mi?
export async function verifyPhasedCreationTx(
  client: PhasedReceiptReader,
  app: Application,
  txHash: string,
  factory: string,
  options: { attempts?: number; delayMs?: number } = {}
): Promise<CreationCheck> {
  const got = await readReceipt(client, txHash, options.attempts ?? 4, options.delayMs ?? 1500);
  if (!got.ok) return got;
  const receipt = got.receipt;

  const token = networkConfig.stockTokens.find((t) => t.address.toLowerCase() === app.paymentToken);
  if (!token) return { ok: false, status: 400, error: "Payment token is not supported." };
  if (!app.phases || !app.metadataUri) {
    return { ok: false, status: 400, error: "This application is not a complete phased application." };
  }

  let collection: string;
  let common: { creator: string; paymentToken: string; maxSupply: bigint; phaseCount: bigint };
  if (app.kind === "drop") {
    const events = parseEventLogs({ abi: phasedDropFactoryAbi, eventName: "DropCreated", logs: receipt.logs }).filter(
      (log) => log.address.toLowerCase() === factory.toLowerCase()
    );
    if (events.length !== 1) {
      return { ok: false, status: 400, error: "No drop creation by the factory was found in this transaction." };
    }
    const ev = events[0].args;
    if (!app.baseUri || ev.baseURI !== app.baseUri || ev.hiddenURI !== app.metadataUri) {
      return { ok: false, status: 400, error: "The created drop does not match this application." };
    }
    collection = ev.collection;
    common = ev;
  } else {
    const events = parseEventLogs({
      abi: phasedEditionFactoryAbi,
      eventName: "CollectionCreated",
      logs: receipt.logs,
    }).filter((log) => log.address.toLowerCase() === factory.toLowerCase());
    if (events.length !== 1) {
      return { ok: false, status: 400, error: "No collection creation by the factory was found in this transaction." };
    }
    const ev = events[0].args;
    if (ev.metadataURI !== app.metadataUri) {
      return { ok: false, status: 400, error: "The created collection does not match this application." };
    }
    collection = ev.collection;
    common = ev;
  }

  const sameBasics =
    common.creator.toLowerCase() === app.creator &&
    common.paymentToken.toLowerCase() === app.paymentToken &&
    common.maxSupply === BigInt(app.supply) &&
    common.phaseCount === BigInt(app.phases.length);
  if (!sameBasics) {
    return { ok: false, status: 400, error: "The created collection does not match this application." };
  }

  // Fazlar, olusturma blokundaki haliyle okunur (sonradan yaratici degistirmis olsa bile).
  const onchain = await client.readContract({
    address: collection as `0x${string}`,
    abi: phasedCollectionAbi,
    functionName: "allPhases",
    blockNumber: receipt.blockNumber,
  });
  if (!phasesMatch(app.phases, onchain, token.decimals)) {
    return { ok: false, status: 400, error: "The mint phases of the created collection do not match this application." };
  }

  return { ok: true, collection: collection.toLowerCase() };
}
