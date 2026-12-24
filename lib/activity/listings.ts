import { decodeEventLog, encodeEventTopics, encodeFunctionData } from "viem";
import type { Address, Hex } from "viem";
import { marketplaceAbi } from "../../config/abis";
import type { Sql } from "../studio/db";
import { insertListing, lastListing } from "./store";
import type { ActivityClient } from "./sync";

// Ilanlarin ne zaman acildigi kontratta tutulmaz ve genis olay taramasi yapamiyoruz. Bunun yerine:
// nextListingId sayaci gecmis bloklarda okunup (ikili arama) ilanin acildigi blok bulunur, sonra SADECE o
// blokun Listed olayi okunur. Ilan basina ~40 kucuk okuma; her ilan bir kez islenir.

const MAX_LISTINGS_PER_SYNC = 6;
const WAYS = 4; // her turda aralik 4'e bolunur (3 paralel okuma)

const hex = (n: bigint) => `0x${n.toString(16)}` as Hex;
const counterCall = encodeFunctionData({ abi: marketplaceAbi, functionName: "nextListingId" });

export async function syncListings(sql: Sql, client: ActivityClient, marketplace: Address): Promise<"ok" | "more"> {
  const counterAt = async (block: Hex | "latest"): Promise<bigint> => {
    const out = String(await client.request({ method: "eth_call", params: [{ to: marketplace, data: counterCall }, block] }));
    return out === "0x" ? BigInt(0) : BigInt(out); // kontrat henuz yokken "0x"
  };

  const [next, last] = await Promise.all([counterAt("latest"), lastListing(sql)]);
  let id = last ? last.id + BigInt(1) : BigInt(1);
  if (id >= next) return "ok";

  const head = BigInt(String(await client.request({ method: "eth_blockNumber", params: [] })));
  let low = last ? last.block - BigInt(1) : BigInt(0); // bu blokta ilan henuz yok

  for (let n = 0; n < MAX_LISTINGS_PER_SYNC && id < next; n++, id += BigInt(1)) {
    // low: sayac <= id (ilan yok), high: sayac > id (ilan var). high ilk ilanli blok olana kadar daralt.
    let high = head;
    while (high - low > BigInt(1)) {
      const step = (high - low) / BigInt(WAYS) || BigInt(1);
      const points: bigint[] = [];
      for (let p = low + step; p < high && points.length < WAYS - 1; p += step) points.push(p);
      const counts = await Promise.all(points.map((p) => counterAt(hex(p))));
      const first = counts.findIndex((c) => c > id);
      if (first === -1) low = points[points.length - 1];
      else {
        high = points[first];
        if (first > 0) low = points[first - 1];
      }
    }

    const logs = (await client.request({
      method: "eth_getLogs",
      params: [
        {
          address: marketplace,
          fromBlock: hex(high),
          toBlock: hex(high),
          topics: encodeEventTopics({ abi: marketplaceAbi, eventName: "Listed", args: { listingId: id } }).slice(0, 2),
        },
      ],
    })) as { topics: [Hex, ...Hex[]]; data: Hex; transactionHash: string }[];
    if (logs.length !== 1) throw new Error("listing event not found");
    const block = (await client.request({ method: "eth_getBlockByNumber", params: [hex(high), false] })) as { timestamp: Hex };
    const { args } = decodeEventLog({ abi: marketplaceAbi, eventName: "Listed", topics: logs[0].topics, data: logs[0].data });

    await insertListing(sql, {
      listingId: id,
      seller: args.seller.toLowerCase(),
      collection: args.nftContract.toLowerCase(),
      tokenId: args.tokenId,
      price: args.price,
      paymentToken: args.paymentToken.toLowerCase(),
      txHash: logs[0].transactionHash,
      block: high,
      at: new Date(Number(BigInt(block.timestamp)) * 1000).toISOString(),
    });
    low = high - BigInt(1); // sonraki ilan ayni blokta da olabilir
  }
  return id < next ? "more" : "ok";
}
