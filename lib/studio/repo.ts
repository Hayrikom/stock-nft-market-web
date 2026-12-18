import { MAX_PENDING_PER_CREATOR } from "./config";
import type { Sql } from "./db";
import type { ApplicationInput } from "./validation";
import { readStoredPhases, type StoredPhase } from "./phases";

export type ApplicationStatus = "pending" | "approved" | "rejected";
export type CollectionKind = "edition" | "drop";

export type Application = {
  id: string;
  creator: string;
  name: string;
  symbol: string;
  description: string;
  supply: number;
  mintPrice: string;
  paymentToken: string;
  imageUrl: string | null;
  metadataUri: string | null;
  status: ApplicationStatus;
  rejectReason: string | null;
  collectionAddress: string | null;
  termsAcceptedAt: string | null;
  kind: CollectionKind;
  baseUri: string | null; // sadece drop: ipfs://<cid>/ klasoru
  mintDays: number | null; // sadece drop: mint suresi (gun), onay aninda baslar
  hostingAcceptedAt: string | null;
  phases: StoredPhase[] | null; // fazli basvuru (yeni fabrikalar); null: eski, fazsiz basvuru
  createdAt: string;
  decidedAt: string | null;
};

function toIso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return value instanceof Date ? value.toISOString() : new Date(String(value)).toISOString();
}

function toApplication(row: Record<string, unknown>): Application {
  return {
    id: String(row.id),
    creator: String(row.creator),
    name: String(row.name),
    symbol: String(row.symbol),
    description: String(row.description),
    supply: Number(row.supply),
    mintPrice: String(row.mint_price),
    paymentToken: String(row.payment_token),
    imageUrl: row.image_url === null ? null : String(row.image_url),
    metadataUri: row.metadata_uri === null || row.metadata_uri === undefined ? null : String(row.metadata_uri),
    status: String(row.status) as ApplicationStatus,
    rejectReason: row.reject_reason === null ? null : String(row.reject_reason),
    collectionAddress: row.collection_address === null ? null : String(row.collection_address),
    termsAcceptedAt: toIso(row.terms_accepted_at),
    kind: row.kind === "drop" ? "drop" : "edition",
    baseUri: row.base_uri === null || row.base_uri === undefined ? null : String(row.base_uri),
    mintDays: row.mint_days === null || row.mint_days === undefined ? null : Number(row.mint_days),
    hostingAcceptedAt: toIso(row.hosting_accepted_at),
    phases: readStoredPhases(row.phases),
    createdAt: toIso(row.created_at) as string,
    decidedAt: toIso(row.decided_at),
  };
}

// ---------- Giris icin tek kullanimlik degerler ----------

export async function saveNonce(sql: Sql, nonce: string, ttlSeconds: number): Promise<void> {
  await sql`delete from studio_nonces where expires_at < now()`;
  await sql`insert into studio_nonces (nonce, expires_at) values (${nonce}, now() + (${ttlSeconds}::int * interval '1 second'))`;
}

// Deger gecerliyse siler ve true doner. Ikinci kez kullanilamaz.
export async function consumeNonce(sql: Sql, nonce: string): Promise<boolean> {
  const rows =
    await sql`delete from studio_nonces where nonce = ${nonce} and expires_at > now() returning nonce`;
  return rows.length === 1;
}

// ---------- Basvurular ----------

// Bir cuzdanin bekleyen basvuru sayisi sinira ulastiysa null doner.
export async function createApplication(
  sql: Sql,
  creator: string,
  input: ApplicationInput
): Promise<Application | null> {
  // Tek gorselli basvurular eski sutunlarla kaydedilir (drop sutunlari eklenmemis veritabaninda da calisir).
  const phasesJson = input.phases ? JSON.stringify(input.phases) : null;
  const rows = input.phases
    ? await sql`
    insert into studio_applications (creator, name, symbol, description, supply, mint_price, payment_token, image_url, terms_accepted_at, kind, base_uri, mint_days, hosting_accepted_at, phases)
    select ${creator}, ${input.name}, ${input.symbol}, ${input.description}, ${input.supply}, ${input.mintPrice}, ${input.paymentToken}, ${input.imageUrl}, now(), ${input.kind}, ${input.baseUri}, null, ${input.kind === "drop" ? new Date() : null}, ${phasesJson}::jsonb
    where (select count(*) from studio_applications where creator = ${creator} and status = 'pending') < ${MAX_PENDING_PER_CREATOR}
    returning *`
    : input.kind === "drop"
      ? await sql`
    insert into studio_applications (creator, name, symbol, description, supply, mint_price, payment_token, image_url, terms_accepted_at, kind, base_uri, mint_days, hosting_accepted_at)
    select ${creator}, ${input.name}, ${input.symbol}, ${input.description}, ${input.supply}, ${input.mintPrice}, ${input.paymentToken}, ${input.imageUrl}, now(), 'drop', ${input.baseUri}, ${input.mintDays}, now()
    where (select count(*) from studio_applications where creator = ${creator} and status = 'pending') < ${MAX_PENDING_PER_CREATOR}
    returning *`
      : await sql`
    insert into studio_applications (creator, name, symbol, description, supply, mint_price, payment_token, image_url, terms_accepted_at)
    select ${creator}, ${input.name}, ${input.symbol}, ${input.description}, ${input.supply}, ${input.mintPrice}, ${input.paymentToken}, ${input.imageUrl}, now()
    where (select count(*) from studio_applications where creator = ${creator} and status = 'pending') < ${MAX_PENDING_PER_CREATOR}
    returning *`;
  return rows.length === 1 ? toApplication(rows[0]) : null;
}

export async function listApplicationsByCreator(
  sql: Sql,
  creator: string
): Promise<Application[]> {
  const rows =
    await sql`select * from studio_applications where creator = ${creator} order by created_at desc limit 100`;
  return rows.map(toApplication);
}

export async function listApplications(
  sql: Sql,
  status: ApplicationStatus | null
): Promise<Application[]> {
  const rows =
    await sql`select * from studio_applications where (${status}::text is null or status = ${status}::text) order by created_at desc limit 200`;
  return rows.map(toApplication);
}

export async function getApplication(sql: Sql, id: string): Promise<Application | null> {
  const rows = await sql`select * from studio_applications where id = ${id}`;
  return rows.length === 1 ? toApplication(rows[0]) : null;
}

// Sadece bekleyen basvuru reddedilebilir. Zaten karar verilmisse null doner.
export async function rejectApplication(
  sql: Sql,
  id: string,
  reason: string
): Promise<Application | null> {
  const rows = await sql`
    update studio_applications
    set status = 'rejected', reject_reason = ${reason}, decided_at = now()
    where id = ${id} and status = 'pending'
    returning *`;
  return rows.length === 1 ? toApplication(rows[0]) : null;
}

// Sadece bekleyen basvuru onaylanabilir. Ayni koleksiyon adresi ikinci bir basvuruya baglanamaz
// (veritabaninda benzersiz dizin var; ihlalde hata firlatilir, kod 23505).
export async function markApproved(
  sql: Sql,
  id: string,
  collectionAddress: string
): Promise<Application | null> {
  const rows = await sql`
    update studio_applications
    set status = 'approved', collection_address = ${collectionAddress}, decided_at = now()
    where id = ${id} and status = 'pending'
    returning *`;
  return rows.length === 1 ? toApplication(rows[0]) : null;
}

// ---------- Gorsel yuklemeleri ----------

export async function recordUpload(sql: Sql, creator: string, imageUrl: string): Promise<void> {
  await sql`insert into studio_uploads (creator, image_url) values (${creator}, ${imageUrl})`;
}

// Son bir saatte bu cuzdanin yaptigi yukleme sayisi
export async function countRecentUploads(sql: Sql, creator: string): Promise<number> {
  const rows =
    await sql`select count(*)::int as n from studio_uploads where creator = ${creator} and created_at > now() - interval '1 hour'`;
  return Number(rows[0]?.n ?? 0);
}

// Basvuruda kullanilan gorsel, gercekten bu cuzdanin yukledigi bir gorsel mi?
export async function hasUpload(sql: Sql, creator: string, imageUrl: string): Promise<boolean> {
  const rows =
    await sql`select 1 as ok from studio_uploads where creator = ${creator} and image_url = ${imageUrl} limit 1`;
  return rows.length > 0;
}

export async function getApprovedByCollection(sql: Sql, collectionAddress: string): Promise<Application | null> {
  const rows =
    await sql`select * from studio_applications where collection_address = ${collectionAddress} and status = 'approved'`;
  return rows.length === 1 ? toApplication(rows[0]) : null;
}

// Metadata adresini ILK kez kaydeder; zaten varsa degistirmez (ayni basvuru icin hep ayni adres doner).
// Sadece bekleyen basvurular icin calisir.
export async function setMetadataUriOnce(sql: Sql, id: string, uri: string): Promise<Application | null> {
  const rows = await sql`
    update studio_applications set metadata_uri = coalesce(metadata_uri, ${uri})
    where id = ${id} and status = 'pending'
    returning *`;
  return rows.length === 1 ? toApplication(rows[0]) : null;
}

// ---------- Izin listeleri (mint fazlari) ----------

// Listeyi kokuyle kaydeder. Ayni kok zaten varsa (ayni liste) dokunulmaz.
export async function saveAllowlist(sql: Sql, root: string, addresses: string[], creator: string): Promise<void> {
  await sql`
    insert into studio_allowlists (root, addresses, size, created_by)
    values (${root.toLowerCase()}, ${addresses}::text[], ${addresses.length}, ${creator})
    on conflict (root) do nothing`;
}

export async function getAllowlist(sql: Sql, root: string): Promise<string[] | null> {
  const rows = await sql`select addresses from studio_allowlists where root = ${root.toLowerCase()}`;
  if (rows.length !== 1) return null;
  const value = rows[0].addresses;
  return Array.isArray(value) ? value.map(String) : null;
}

// Son bir saatte bu cuzdanin kaydettigi liste sayisi
export async function countRecentAllowlists(sql: Sql, creator: string): Promise<number> {
  const rows =
    await sql`select count(*)::int as n from studio_allowlists where created_by = ${creator} and created_at > now() - interval '1 hour'`;
  return Number(rows[0]?.n ?? 0);
}
