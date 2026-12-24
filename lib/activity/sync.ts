import { parseAbi, parseEventLogs } from "viem";
import type { Address, Hash, TransactionReceipt } from "viem";
import { marketplaceAbi } from "../../config/abis";
import type { Sql } from "../studio/db";
import { syncListings } from "./listings";
import {
  claimSync,
  finishSync,
  insertEvent,
  knownCollections,
  knownHashes,
  salesWithoutFee,
  setSaleFee,
  type EventRow,
} from "./store";

// Satis ve mint'leri zincirden toplar.
// Blok blok olay taramasi (eth_getLogs) KULLANILMAZ: Base saniyede 5 blok uretiyor ve ucretsiz RPC planlari
// istek basina cok az blok okutuyor. Bunun yerine Alchemy'nin transfer gecmisi (alchemy_getAssetTransfers)
// koleksiyonlarimizdaki NFT hareketlerini verir; her yeni islemin makbuzundan Sold / Minted olaylari okunur.
// Bu yuzden SERVER_RPC_URL bir Alchemy adresi olmali.

const SYNC_EVERY_SECONDS = 60;
const MAX_TX_PER_SYNC = 40;
const PARALLEL = 5;
const MAX_PAGES = 10;
const OVERLAP_BLOCKS = BigInt(3000); // ~10 dakika: gec gorunen transferler kacmasin

const mintAbi = parseAbi([
  "event Minted(address indexed minter, uint256 firstTokenId, uint256 quantity, uint256 paid, uint256 fee)",
]);
const phasedMintAbi = parseAbi([
  "event Minted(address indexed minter, uint256 indexed phase, uint256 firstTokenId, uint256 quantity, uint256 paid, uint256 fee)",
]);
const transferAbi = parseAbi(["event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)"]);
const paymentTokenAbi = parseAbi(["function paymentToken() view returns (address)"]);

type Transfer = {
  hash: string;
  blockNum: string;
  from: string;
  to: string | null;
  tokenId?: string | null;
  erc721TokenId?: string | null;
  rawContract?: { address?: string | null };
  metadata?: { blockTimestamp?: string };
};

export type ActivityClient = {
  request(args: { method: string; params: unknown[] }): Promise<unknown>;
  getTransactionReceipt(args: { hash: Hash }): Promise<TransactionReceipt>;
  readContract(args: { address: Address; abi: unknown; functionName: string; args?: unknown[] }): Promise<unknown>;
};

export async function syncActivity(
  sql: Sql,
  client: ActivityClient,
  marketplace: Address,
  extraCollections: Address[]
): Promise<"skipped" | "ok" | "more" | "error"> {
  const cursor = await claimSync(sql, SYNC_EVERY_SECONDS);
  if (cursor === null) return "skipped";

  try {
    const collections = [...new Set([...(await knownCollections(sql)), ...extraCollections].map((a) => a.toLowerCase()))];
    if (collections.length === 0) {
      await finishSync(sql, cursor, "ok");
      return "ok";
    }

    const from = cursor > OVERLAP_BLOCKS ? cursor - OVERLAP_BLOCKS : BigInt(0);
    const transfers: Transfer[] = [];
    let pageKey: string | undefined;
    for (let page = 0; page < MAX_PAGES; page++) {
      const res = (await client.request({
        method: "alchemy_getAssetTransfers",
        params: [
          {
            fromBlock: `0x${from.toString(16)}`,
            toBlock: "latest",
            contractAddresses: collections,
            category: ["erc721"],
            order: "asc",
            withMetadata: true,
            excludeZeroValue: false,
            maxCount: "0x3e8",
            ...(pageKey ? { pageKey } : {}),
          },
        ],
      })) as { transfers?: Transfer[]; pageKey?: string };
      transfers.push(...(res.transfers ?? []));
      pageKey = res.pageKey;
      if (!pageKey) break;
    }

    // Islem basina tek kayit, eskiden yeniye
    const byHash = new Map<string, Transfer>();
    for (const t of transfers) if (!byHash.has(t.hash)) byHash.set(t.hash, t);
    const known = await knownHashes(sql, [...byHash.keys()]);
    const fresh = [...byHash.values()].filter((t) => !known.has(t.hash));
    const batch = fresh.slice(0, MAX_TX_PER_SYNC);

    const paymentTokens = new Map<string, Promise<string>>();
    const paymentTokenOf = (collection: string) => {
      let p = paymentTokens.get(collection);
      if (!p) {
        p = client
          .readContract({ address: collection as Address, abi: paymentTokenAbi, functionName: "paymentToken" })
          .then((a) => String(a).toLowerCase());
        paymentTokens.set(collection, p);
      }
      return p;
    };

    for (let i = 0; i < batch.length; i += PARALLEL) {
      const rows = await Promise.all(
        batch.slice(i, i + PARALLEL).map((t) => readTx(client, t, marketplace, new Set(collections), paymentTokenOf))
      );
      for (const row of rows.flat()) await insertEvent(sql, row);
    }

    // Ilanlar ayri: burada bir sorun cikarsa satis ve mint kayitlari etkilenmesin
    await fillFees(sql, client).catch(() => undefined);
    const listings = await syncListings(sql, client, marketplace).catch(() => "error" as const);

    const more = listings === "more" || fresh.length > batch.length || Boolean(pageKey);
    const last = fresh.length > batch.length ? batch[batch.length - 1] : transfers[transfers.length - 1];
    await finishSync(sql, last ? BigInt(last.blockNum) : cursor, more ? "more" : listings === "error" ? "listings-error" : "ok");
    return more ? "more" : "ok";
  } catch {
    // Hata metni RPC adresini (icindeki anahtari) icerebilir: ne kaydedilir ne de gosterilir.
    await finishSync(sql, cursor, "error");
    return "error";
  }
}

async function fillFees(sql: Sql, client: ActivityClient): Promise<void> {
  for (const hash of await salesWithoutFee(sql)) {
    const receipt = await client.getTransactionReceipt({ hash: hash as Hash });
    for (const log of parseEventLogs({ abi: marketplaceAbi, eventName: "Sold", logs: receipt.logs })) {
      await setSaleFee(sql, hash, log.logIndex, log.args.fee);
    }
  }
}

async function readTx(
  client: ActivityClient,
  t: Transfer,
  marketplace: Address,
  collections: Set<string>,
  paymentTokenOf: (collection: string) => Promise<string>
): Promise<EventRow[]> {
  const receipt = await client.getTransactionReceipt({ hash: t.hash as Hash });
  const base = { txHash: t.hash, block: BigInt(t.blockNum), at: t.metadata?.blockTimestamp ?? new Date().toISOString() };
  const rows: EventRow[] = [];

  const sold = parseEventLogs({ abi: marketplaceAbi, eventName: "Sold", logs: receipt.logs }).filter(
    (l) => l.address.toLowerCase() === marketplace.toLowerCase()
  );
  for (const log of sold) {
    // Kapanan ilanin bilgisi kontratta durur: hangi NFT, hangi token
    const listing = (await client.readContract({
      address: marketplace,
      abi: marketplaceAbi,
      functionName: "listings",
      args: [log.args.listingId],
    })) as readonly [Address, Address, bigint, Address, bigint, boolean, bigint];
    rows.push({
      ...base,
      logIndex: log.logIndex,
      kind: "sale",
      collection: listing[1].toLowerCase(),
      tokenId: listing[2],
      quantity: 1,
      price: log.args.price,
      fee: log.args.fee,
      paymentToken: listing[3].toLowerCase(),
      from: log.args.seller.toLowerCase(),
      to: log.args.buyer.toLowerCase(),
    });
  }

  const minted = [
    ...parseEventLogs({ abi: mintAbi, eventName: "Minted", logs: receipt.logs }),
    ...parseEventLogs({ abi: phasedMintAbi, eventName: "Minted", logs: receipt.logs }),
  ].filter((l) => collections.has(l.address.toLowerCase()));
  for (const log of minted) {
    const collection = log.address.toLowerCase();
    rows.push({
      ...base,
      logIndex: log.logIndex,
      kind: "mint",
      collection,
      tokenId: log.args.firstTokenId,
      quantity: Number(log.args.quantity),
      price: log.args.paid,
      fee: log.args.fee,
      paymentToken: await paymentTokenOf(collection),
      from: null,
      to: log.args.minter.toLowerCase(),
    });
  }

  if (rows.length === 0) {
    // Satis olmayan el degistirme (gonderme): profilde Sent / Received olarak gorunur
    const moved = parseEventLogs({ abi: transferAbi, eventName: "Transfer", logs: receipt.logs }).filter((l) =>
      collections.has(l.address.toLowerCase())
    );
    for (const log of moved) {
      rows.push({
        ...base,
        logIndex: log.logIndex,
        kind: "transfer",
        collection: log.address.toLowerCase(),
        tokenId: log.args.tokenId,
        quantity: 1,
        price: BigInt(0),
        fee: BigInt(0),
        paymentToken: null,
        from: log.args.from.toLowerCase(),
        to: log.args.to.toLowerCase(),
      });
    }
  }

  if (rows.length === 0) {
    // Makbuzda beklenen olay yoksa da kaydedilir: bir daha okunmasin
    rows.push({
      ...base,
      logIndex: -1,
      kind: "transfer",
      collection: (t.rawContract?.address ?? "").toLowerCase(),
      tokenId: BigInt(t.erc721TokenId ?? t.tokenId ?? 0),
      quantity: 1,
      price: BigInt(0),
      fee: BigInt(0),
      paymentToken: null,
      from: t.from.toLowerCase(),
      to: (t.to ?? "").toLowerCase(),
    });
  }
  return rows;
}
