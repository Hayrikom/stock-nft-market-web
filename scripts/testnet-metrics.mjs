// Base Sepolia (testnet) kullanim metrikleri. SADECE OKUR: islem gondermez, cuzdan istemez.
// web klasorunde, Alchemy adresi tanimli terminalde calistirin:
//   node scripts/testnet-metrics.mjs
// Genis log taramasi yapmaz (ucretsiz RPC planlari bunu sinirliyor). Kaynaklar:
//   - Kontrat durumu: koleksiyonlar, mint edilen NFT'ler, fiyatlar, ilanlar, NFT sahipleri
//   - Satislar: NFT transfer islemlerinin makbuzlarindaki Sold olaylari
//   - Gunluk aktiflik: Alchemy transfer gecmisi (varsa; yoksa bu satir atlanir)
// Hata mesajlarinda RPC adresi (icindeki anahtar) ASLA yazdirilmaz.
import { createPublicClient, decodeEventLog, formatUnits, getAddress, http, parseAbi, parseAbiItem } from "viem";
import { baseSepolia } from "viem/chains";

const RPC = process.env.BASE_SEPOLIA_RPC || process.env.RPC_URL;
if (!RPC) {
  console.log("HATA: BASE_SEPOLIA_RPC tanimli degil. Once tek basina: read -s BASE_SEPOLIA_RPC && export BASE_SEPOLIA_RPC");
  process.exit(1);
}
const MARKETPLACE = getAddress(process.env.MARKETPLACE ?? "0x4E4328Cb5588cb04c994aad6E612dF8542611f47");
const FACTORY = getAddress(process.env.FACTORY ?? "0xa571F2832D2f0e0864F36dCC386c07160f3B4ce0");
const ZERO = "0x0000000000000000000000000000000000000000";
// Pazar yerinde Studio disinda listelenebilen test NFT'si (satislari sayilir, eski mint'leri sayilmaz).
const OTHER_NFTS = (process.env.OTHER_NFTS ?? "0x833E0e1eA6861EE38f44D985cb18683c4E3fe94E").split(",").filter(Boolean).map((a) => getAddress(a));

const TEAM = new Set(
  [
    "0x63100a18f41d77011cd4A264B9F3ea4ad692bC3C", // deployer-sepolia
    "0x783438fc50B32F3417Cc9B4C0a5672f24Db1D1AA", // owner-sepolia
    "0x66dDD13aFA4ABD33F52be1d9AE69BdC291068062", // seller-sepolia
    "0x8814Bf2478f94D92Aed6a3f719dA039D0FF51f76", // buyer-sepolia
    "0x41434f60a45eB2B52D2Fa5fcBa73e49745C24Bf2", // tarayici test cuzdani 1
    "0xd9e9c909fC3887203dfe1A0Ac87D5c4d07B3cc3A", // tarayici test cuzdani 2
    "0x480e398c7E261dACB2239e1d68E08f20af89F06a", // sahip / admin
    ...(process.env.EXTRA_TEAM ?? "").split(",").filter(Boolean),
  ].map((a) => a.toLowerCase())
);

// Istekler tek tek ve araliklarla gider; 429 (cok fazla istek) gelirse bekleyip tekrar dener.
const client = createPublicClient({ chain: baseSepolia, transport: http(RPC, { retryCount: 0, timeout: 30_000 }) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function call(fn) {
  for (let attempt = 0; ; attempt++) {
    try {
      const out = await fn();
      await sleep(60);
      return out;
    } catch (e) {
      const status = e?.status ?? e?.cause?.status;
      if (status === 429 && attempt < 8) {
        await sleep(1000 * 2 ** Math.min(attempt, 4));
        continue;
      }
      throw new Error(`${e?.shortMessage ?? "RPC error"}${status ? ` (status ${status})` : ""}`);
    }
  }
}
const read = (address, abi, functionName, args = []) => call(() => client.readContract({ address, abi, functionName, args }));

const marketAbi = parseAbi([
  "function nextListingId() view returns (uint256)",
  "function listings(uint256) view returns (address seller, address nftContract, uint256 tokenId, address paymentToken, uint256 price, bool active, uint256 feeBps)",
]);
const factoryAbi = parseAbi(["function collectionsCount() view returns (uint256)", "function collectionAt(uint256) view returns (address)"]);
const colAbi = parseAbi([
  "function name() view returns (string)",
  "function creator() view returns (address)",
  "function paymentToken() view returns (address)",
  "function price() view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "function ownerOf(uint256) view returns (address)",
]);
const erc20 = parseAbi(["function symbol() view returns (string)", "function decimals() view returns (uint8)"]);
const soldEvent = parseAbiItem("event Sold(uint256 indexed listingId, address indexed buyer, address indexed seller, uint256 price, uint256 fee)");

const tokenInfo = new Map();
async function token(address) {
  const key = address.toLowerCase();
  if (!tokenInfo.has(key)) {
    const symbol = await read(address, erc20, "symbol").catch(() => "?");
    const decimals = Number(await read(address, erc20, "decimals").catch(() => 18));
    tokenInfo.set(key, { symbol, decimals });
  }
  return tokenInfo.get(key);
}
const volume = new Map();
async function addVolume(tokenAddr, amount) {
  if (!tokenAddr || amount === 0n) return;
  const t = await token(tokenAddr);
  const key = `${t.symbol}|${t.decimals}`;
  volume.set(key, (volume.get(key) ?? 0n) + amount);
}

try {
  console.log("Okunuyor (birkac dakika surebilir)...");
  const wallets = new Set();
  const days = new Map();
  const markDay = (day, w) => {
    if (!day) return;
    if (!days.has(day)) days.set(day, new Set());
    days.get(day).add(w.toLowerCase());
  };

  // ---------- Studio: koleksiyonlar ve mint'ler ----------
  const count = Number(await read(FACTORY, factoryAbi, "collectionsCount"));
  const collections = [];
  let nfts = 0;
  for (let i = 0; i < count; i++) {
    const address = await read(FACTORY, factoryAbi, "collectionAt", [BigInt(i)]);
    const [name, creator, paymentToken, price, supply] = [
      await read(address, colAbi, "name"),
      await read(address, colAbi, "creator"),
      await read(address, colAbi, "paymentToken"),
      await read(address, colAbi, "price"),
      await read(address, colAbi, "totalSupply"),
    ];
    collections.push({ address, name, supply: Number(supply) });
    wallets.add(creator.toLowerCase());
    nfts += Number(supply);
    await addVolume(paymentToken, price * supply); // her mint tam fiyat oder
  }

  // ---------- NFT sahipleri ----------
  const holders = new Set();
  for (const c of collections) {
    for (let id = 1; id <= c.supply; id++) {
      const owner = await read(c.address, colAbi, "ownerOf", [BigInt(id)]).catch(() => undefined);
      if (owner) {
        holders.add(owner.toLowerCase());
        wallets.add(owner.toLowerCase());
      }
    }
  }

  // ---------- Pazar yeri ilanlari ----------
  const next = Number(await read(MARKETPLACE, marketAbi, "nextListingId"));
  let active = 0;
  const listingInfo = new Map();
  for (let id = 1; id < next; id++) {
    const l = await read(MARKETPLACE, marketAbi, "listings", [BigInt(id)]);
    listingInfo.set(id, { seller: l[0], paymentToken: l[3], price: l[4] });
    wallets.add(l[0].toLowerCase());
    if (l[5]) active++;
  }

  // ---------- Transfer gecmisi (Alchemy) -> mint/satis islemleri ve gunler ----------
  let transfers = null;
  const contracts = [...collections.map((c) => c.address), ...OTHER_NFTS];
  const studioSet = new Set(collections.map((c) => c.address.toLowerCase()));
  if (contracts.length > 0) {
    // (Studio koleksiyonu yoksa da MockNFT satislari icin calisir)
    try {
      transfers = [];
      let pageKey;
      do {
        const res = await call(() =>
          client.request({
            method: "alchemy_getAssetTransfers",
            params: [{ fromBlock: "0x0", toBlock: "latest", contractAddresses: contracts, category: ["erc721"], withMetadata: true, excludeZeroValue: false, maxCount: "0x3e8", ...(pageKey ? { pageKey } : {}) }],
          })
        );
        transfers.push(...(res.transfers ?? []));
        pageKey = res.pageKey;
      } while (pageKey);
    } catch {
      transfers = null;
    }
  }

  let mintTxs = 0;
  let sales = 0;
  if (transfers) {
    const mintHashes = new Set();
    const otherHashes = new Set();
    for (const t of transfers) {
      const day = t.metadata?.blockTimestamp?.slice(0, 10);
      if (t.from === ZERO) {
        if (!studioSet.has(String(t.rawContract?.address ?? "").toLowerCase())) continue;
        mintHashes.add(t.hash);
        markDay(day, t.to);
      } else {
        otherHashes.add(t.hash);
      }
    }
    mintTxs = mintHashes.size;
    // Satislar: NFT el degistiren islemlerin makbuzundaki Sold olaylari (kesin sayim)
    for (const hash of otherHashes) {
      const receipt = await call(() => client.getTransactionReceipt({ hash }));
      for (const log of receipt.logs) {
        if (log.address.toLowerCase() !== MARKETPLACE.toLowerCase()) continue;
        try {
          const ev = decodeEventLog({ abi: [soldEvent], data: log.data, topics: log.topics });
          sales++;
          wallets.add(ev.args.buyer.toLowerCase());
          const info = listingInfo.get(Number(ev.args.listingId));
          await addVolume(info?.paymentToken, ev.args.price);
          const t = transfers.find((x) => x.hash === hash);
          markDay(t?.metadata?.blockTimestamp?.slice(0, 10), ev.args.buyer);
        } catch {
          /* baska olay */
        }
      }
    }
  }

  const external = [...wallets].filter((w) => !TEAM.has(w));
  const dau = [...days.values()].map((s) => s.size);
  const listings = next - 1;
  const txTotal = count + listings + sales + (transfers ? mintTxs : 0);

  console.log("");
  console.log("=== Base Sepolia testnet: marketplace v3 (deployed Nov 8, 2026) + Studio factory (Nov 10, 2026) ===");
  console.log("All activity below happened during the campaign period (both contracts were deployed after Nov 5).");
  console.log(`Studio collections created: ${count}`);
  console.log(`NFTs minted: ${nfts}${transfers ? ` in ${mintTxs} mint transactions` : ""}`);
  console.log(`Unique NFT holders: ${holders.size}`);
  console.log(`Listings created: ${listings} (still active: ${active})`);
  console.log(transfers ? `Sales: ${sales}` : "Sales: (transfer history not available on this RPC)");
  console.log(`Total transactions (collections + mints + listings + sales): ${transfers ? txTotal : `${txTotal}+ (mint transactions not counted)`}`);
  console.log(`Unique wallets: ${wallets.size} (team test wallets: ${wallets.size - external.length}, other wallets: ${external.length})`);
  if (dau.length) console.log(`Days with mints or sales: ${dau.length}, average active wallets on those days: ${(dau.reduce((a, b) => a + b, 0) / dau.length).toFixed(1)}, peak: ${Math.max(...dau)}`);
  console.log("Volume (mints + sales), in test stock tokens:");
  if (volume.size === 0) console.log("  0");
  for (const [key, amount] of volume) {
    const [symbol, decimals] = key.split("|");
    console.log(`  ${formatUnits(amount, Number(decimals))} ${symbol}`);
  }
} catch (e) {
  console.log(`HATA: ${e.message}. Biraz bekleyip tekrar deneyin; devam ederse bu satiri Claude'a gonderin.`);
  process.exit(1);
}
