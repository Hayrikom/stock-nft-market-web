import type { Sql } from "../studio/db";
import type { ActivityItem, SalesTotal } from "./types";

export type EventRow = {
  txHash: string;
  logIndex: number;
  kind: "mint" | "sale" | "transfer";
  collection: string;
  tokenId: bigint;
  quantity: number;
  price: bigint;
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
  await sql`create table if not exists activity_sync (
    id integer primary key check (id = 1),
    cursor_block bigint not null default 0,
    synced_at timestamptz not null default 'epoch',
    status text not null default 'new'
  )`;
  await sql`insert into activity_sync (id) values (1) on conflict (id) do nothing`;
}

export function isMissingTable(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === "42P01";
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
    insert into activity_events (tx_hash, log_index, kind, collection, token_id, quantity, price, payment_token, from_address, to_address, block_number, happened_at)
    values (${e.txHash}, ${e.logIndex}, ${e.kind}, ${e.collection}, ${e.tokenId.toString()}::numeric, ${e.quantity}, ${e.price.toString()}::numeric, ${e.paymentToken}, ${e.from}, ${e.to}, ${e.block.toString()}::bigint, ${e.at}::timestamptz)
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
