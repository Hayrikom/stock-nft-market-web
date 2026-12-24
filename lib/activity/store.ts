import type { Sql } from "../studio/db";
import type { ActivityItem, SalesTotal, WalletItem, WalletKind } from "./types";

export type EventRow = {
  txHash: string;
  logIndex: number;
  kind: "mint" | "sale" | "transfer";
  collection: string;
  tokenId: bigint;
  quantity: number;
  price: bigint;
  fee: bigint; // satista saticidan kesilen platform ucreti
  paymentToken: string | null;
  from: string | null;
  to: string;
  block: bigint;
  at: string;
};

// Tablolar yoksa olusturur (db/activity.sql ile ayni). Tekrar calismasi zararsizdir.
export async function ensureTables(sql: Sql): Promise<void> {
  await sql`create table if not exists activity_events (
    tx_hash text not null,
    log_index integer not null,
    kind text not null check (kind in ('mint', 'sale', 'transfer')),
    collection text not null,
    token_id numeric(78, 0) not null,
    quantity integer not null default 1,
    price numeric(78, 0) not null default 0,
    payment_token text,
    from_address text,
    to_address text not null,
    block_number bigint not null,
    happened_at timestamptz not null,
    primary key (tx_hash, log_index)
  )`;
  await sql`create index if not exists activity_events_recent_idx on activity_events (happened_at desc)`;
  await sql`create index if not exists activity_events_collection_idx on activity_events (collection, happened_at desc)`;
  await sql`alter table activity_events add column if not exists fee numeric(78, 0)`;
  await sql`create index if not exists activity_events_from_idx on activity_events (from_address, happened_at desc)`;
  await sql`create index if not exists activity_events_to_idx on activity_events (to_address, happened_at desc)`;
  await sql`create table if not exists activity_listings (
    listing_id bigint primary key,
    seller text not null,
    collection text not null,
    token_id numeric(78, 0) not null,
    price numeric(78, 0) not null,
    payment_token text not null,
    tx_hash text not null,
    block_number bigint not null,
    happened_at timestamptz not null
  )`;
  await sql`create index if not exists activity_listings_seller_idx on activity_listings (seller, happened_at desc)`;
  await sql`create table if not exists activity_sync (
    id integer primary key check (id = 1),
    cursor_block bigint not null default 0,
    synced_at timestamptz not null default 'epoch',
    status text not null default 'new'
  )`;
  await sql`insert into activity_sync (id) values (1) on conflict (id) do nothing`;
}

export function isMissingTable(error: unknown): boolean {
  // 42P01: tablo yok, 42703: tabloda yeni eklenen sutun henuz yok
  const code = (error as { code?: string } | null)?.code;
  return code === "42P01" || code === "42703";
}

// (Islenmemis kayit kaldiysa, status = 'more', 5 saniye sonra devam edilir.)
// Son tarama yeterince eskiyse sirayi alir ve kaldigi bloku doner; baska bir istek zaten aldiysa null.
export async function claimSync(sql: Sql, everySeconds: number): Promise<bigint | null> {
  const rows = await sql`
    update activity_sync set synced_at = now()
    where id = 1
      and synced_at < now() - ((case when status = 'more' then 5 else ${everySeconds}::int end) * interval '1 second')
    returning cursor_block`;
  return rows.length === 1 ? BigInt(String(rows[0].cursor_block)) : null;
}

export async function finishSync(sql: Sql, cursor: bigint, status: string): Promise<void> {
  await sql`
    update activity_sync set cursor_block = greatest(cursor_block, ${cursor.toString()}::bigint), status = ${status}
    where id = 1`;
}

// Taranacak koleksiyonlar: Studio'da onaylanmis olanlar.
export async function knownCollections(sql: Sql): Promise<string[]> {
  const rows =
    await sql`select collection_address from studio_applications where status = 'approved' and collection_address is not null`;
  return rows.map((r) => String(r.collection_address));
}

export async function knownHashes(sql: Sql, hashes: string[]): Promise<Set<string>> {
  if (hashes.length === 0) return new Set();
  const rows = await sql`select distinct tx_hash from activity_events where tx_hash = any(${hashes}::text[])`;
  return new Set(rows.map((r) => String(r.tx_hash)));
}

export async function insertEvent(sql: Sql, e: EventRow): Promise<void> {
  await sql`
    insert into activity_events (tx_hash, log_index, kind, collection, token_id, quantity, price, fee, payment_token, from_address, to_address, block_number, happened_at)
    values (${e.txHash}, ${e.logIndex}, ${e.kind}, ${e.collection}, ${e.tokenId.toString()}::numeric, ${e.quantity}, ${e.price.toString()}::numeric, ${e.fee.toString()}::numeric, ${e.paymentToken}, ${e.from}, ${e.to}, ${e.block.toString()}::bigint, ${e.at}::timestamptz)
    on conflict (tx_hash, log_index) do nothing`;
}

export async function listActivity(
  sql: Sql,
  filter: { collection: string | null; tokenId: string | null; limit: number }
): Promise<ActivityItem[]> {
  const rows = await sql`
    select e.*, a.name as collection_name
    from activity_events e
    left join studio_applications a on a.collection_address = e.collection and a.status = 'approved'
    where e.kind <> 'transfer'
      and (${filter.collection}::text is null or e.collection = ${filter.collection}::text)
      and (${filter.tokenId}::numeric is null
        or (${filter.tokenId}::numeric >= e.token_id and ${filter.tokenId}::numeric < e.token_id + e.quantity))
    order by e.happened_at desc, e.block_number desc, e.log_index desc
    limit ${filter.limit}`;
  return rows.map((r) => ({
    id: `${String(r.tx_hash)}-${String(r.log_index)}`,
    kind: r.kind === "sale" ? "sale" : "mint",
    collection: String(r.collection),
    collectionName: r.collection_name ? String(r.collection_name) : null,
    tokenId: String(r.token_id),
    quantity: Number(r.quantity),
    price: String(r.price),
    paymentToken: r.payment_token ? String(r.payment_token) : null,
    from: r.from_address ? String(r.from_address) : null,
    to: String(r.to_address),
    txHash: String(r.tx_hash),
    at: (r.happened_at instanceof Date ? r.happened_at : new Date(String(r.happened_at))).toISOString(),
  }));
}

// Koleksiyonun toplam satis sayisi ve hacmi, odeme tokenina gore
export async function salesTotals(sql: Sql, collection: string): Promise<SalesTotal[]> {
  const rows = await sql`
    select payment_token, count(*)::int as sales, sum(price)::text as volume
    from activity_events
    where kind = 'sale' and collection = ${collection} and payment_token is not null
    group by payment_token order by count(*) desc`;
  return rows.map((r) => ({ paymentToken: String(r.payment_token), sales: Number(r.sales), volume: String(r.volume) }));
}

export async function syncStatus(sql: Sql): Promise<string> {
  const rows = await sql`select status from activity_sync where id = 1`;
  return rows.length === 1 ? String(rows[0].status) : "new";
}

// Ucret sutunu eklenmeden once kaydedilmis satislar: ucretleri makbuzdan tamamlanir.
export async function salesWithoutFee(sql: Sql): Promise<string[]> {
  const rows = await sql`select distinct tx_hash from activity_events where kind = 'sale' and fee is null limit 10`;
  return rows.map((r) => String(r.tx_hash));
}

export async function setSaleFee(sql: Sql, txHash: string, logIndex: number, fee: bigint): Promise<void> {
  await sql`update activity_events set fee = ${fee.toString()}::numeric where tx_hash = ${txHash} and log_index = ${logIndex}`;
}

// ---------- Ilanlar ----------

export type ListingRow = {
  listingId: bigint;
  seller: string;
  collection: string;
  tokenId: bigint;
  price: bigint;
  paymentToken: string;
  txHash: string;
  block: bigint;
  at: string;
};

export async function lastListing(sql: Sql): Promise<{ id: bigint; block: bigint } | null> {
  const rows = await sql`select listing_id, block_number from activity_listings order by listing_id desc limit 1`;
  if (rows.length === 0) return null;
  return { id: BigInt(String(rows[0].listing_id)), block: BigInt(String(rows[0].block_number)) };
}

export async function insertListing(sql: Sql, l: ListingRow): Promise<void> {
  await sql`
    insert into activity_listings (listing_id, seller, collection, token_id, price, payment_token, tx_hash, block_number, happened_at)
    values (${l.listingId.toString()}::bigint, ${l.seller}, ${l.collection}, ${l.tokenId.toString()}::numeric, ${l.price.toString()}::numeric, ${l.paymentToken}, ${l.txHash}, ${l.block.toString()}::bigint, ${l.at}::timestamptz)
    on conflict (listing_id) do nothing`;
}

// ---------- Bir cuzdanin islemleri ----------

const ZERO = "0x0000000000000000000000000000000000000000";

export async function listWalletActivity(
  sql: Sql,
  wallet: string,
  kinds: WalletKind[],
  limit: number
): Promise<WalletItem[]> {
  const rows = await sql`
    select w.*, a.name as collection_name
    from (
      select tx_hash || '-' || log_index as id,
        case
          when kind = 'mint' or (kind = 'transfer' and from_address = ${ZERO}) then 'mint'
          when kind = 'sale' and to_address = ${wallet} then 'bought'
          when kind = 'sale' then 'sold'
          when from_address = ${wallet} then 'sent'
          else 'received'
        end as type,
        collection, token_id, quantity,
        case
          when kind = 'transfer' then null
          when kind = 'sale' and from_address = ${wallet} then price - coalesce(fee, 0)
          else price
        end as amount,
        payment_token,
        case when to_address = ${wallet} then from_address else to_address end as other,
        tx_hash, block_number, log_index, happened_at
      from activity_events
      where from_address = ${wallet} or to_address = ${wallet}
      union all
      select 'listing-' || listing_id, 'listed', collection, token_id, 1, price, payment_token, null,
        tx_hash, block_number, listing_id, happened_at
      from activity_listings
      where seller = ${wallet}
    ) w
    left join studio_applications a on a.collection_address = w.collection and a.status = 'approved'
    where w.type = any(${kinds}::text[])
    order by w.happened_at desc, w.block_number desc, w.log_index desc
    limit ${limit}`;
  return rows.map((r) => ({
    id: String(r.id),
    kind: String(r.type) as WalletKind,
    collection: String(r.collection),
    collectionName: r.collection_name ? String(r.collection_name) : null,
    tokenId: String(r.token_id),
    quantity: Number(r.quantity),
    amount: r.amount === null ? null : String(r.amount),
    paymentToken: r.payment_token ? String(r.payment_token) : null,
    other: r.other && r.other !== ZERO ? String(r.other) : null,
    txHash: String(r.tx_hash),
    at: (r.happened_at instanceof Date ? r.happened_at : new Date(String(r.happened_at))).toISOString(),
  }));
}
