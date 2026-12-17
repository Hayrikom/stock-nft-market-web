-- Studio veritabani semasi (tam hali). Neon konsolundaki SQL Editor'da komutlari TEK TEK calistirin
-- (Neon/Vercel sorgu kutusu ayni anda tek komut kabul eder). Hepsi guvenle tekrar calistirilabilir.

create table if not exists studio_applications (
  id uuid primary key default gen_random_uuid(),
  creator text not null check (creator ~ '^0x[0-9a-f]{40}$'),
  name text not null check (char_length(name) between 1 and 60),
  symbol text not null check (symbol ~ '^[A-Z0-9]{2,10}$'),
  description text not null check (char_length(description) between 1 and 1000),
  supply integer not null check (supply between 100 and 10000),
  mint_price text not null check (mint_price ~ '^[0-9]+(\.[0-9]+)?$'),
  payment_token text not null check (payment_token ~ '^0x[0-9a-f]{40}$'),
  image_url text,
  metadata_uri text check (metadata_uri is null or metadata_uri ~ '^ipfs://'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 500),
  collection_address text check (collection_address is null or collection_address ~ '^0x[0-9a-f]{40}$'),
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

-- Daha once olusturulmus tablolar icin eklenen sutunlar
alter table studio_applications add column if not exists terms_accepted_at timestamptz;
alter table studio_applications add column if not exists metadata_uri text;
-- Drop koleksiyonlari (her NFT'si farkli): db/studio-drops.sql

create index if not exists studio_applications_creator_idx
  on studio_applications (creator, created_at desc);
create index if not exists studio_applications_status_idx
  on studio_applications (status, created_at desc);

-- Bir koleksiyon adresi sadece tek bir basvuruya baglanabilir
create unique index if not exists studio_applications_collection_idx
  on studio_applications (collection_address) where collection_address is not null;

-- Giris icin tek kullanimlik, kisa omurlu rastgele degerler (nonce)
create table if not exists studio_nonces (
  nonce text primary key,
  expires_at timestamptz not null
);

-- Yuklenen gorseller (kim yukledi, ne zaman). Basvuruda sadece kendi yuklediginiz gorsel kullanilabilir.
create table if not exists studio_uploads (
  id bigserial primary key,
  creator text not null check (creator ~ '^0x[0-9a-f]{40}$'),
  image_url text not null check (image_url ~ '^ipfs://'),
  created_at timestamptz not null default now()
);
create index if not exists studio_uploads_creator_idx on studio_uploads (creator, created_at desc);
