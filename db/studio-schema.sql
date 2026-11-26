-- Studio veritabani semasi. Neon konsolundaki SQL Editor'a yapistirip calistirin.
-- Guvenle tekrar calistirilabilir ("if not exists").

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
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 500),
  collection_address text check (collection_address is null or collection_address ~ '^0x[0-9a-f]{40}$'),
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

-- Daha once olusturulmus tablolar icin (yaratici beyaninin onay zamani)
alter table studio_applications add column if not exists terms_accepted_at timestamptz;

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
