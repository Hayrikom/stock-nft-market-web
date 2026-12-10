import { createPublicClient, http, parseEventLogs, parseUnits } from "viem";
import type { Hash, TransactionReceipt } from "viem";
import { networkConfig } from "../../config/chains";
import { studioFactoryAbi } from "../../config/studioAbis";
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

export type CreationCheck =
  | { ok: true; collection: string }
  | { ok: false; status: number; error: string };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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
