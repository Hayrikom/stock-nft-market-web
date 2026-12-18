-- Mint fazlari (OG / WL / Public). Neon SQL Editor'da komutlari TEK TEK calistirin.
-- Hepsi guvenle tekrar calistirilabilir. Mevcut basvurular fazsiz kalir (phases = null).

alter table studio_applications add column if not exists phases jsonb check (phases is null or jsonb_typeof(phases) = 'array');

-- Izin listeleri (OG / WL cuzdanlari). Anahtar, listenin Merkle koku: ayni liste her zaman ayni kok.
-- Kontrat sadece koku bilir; site, mint eden cuzdanin kanitini (proof) bu listeden uretir.
create table if not exists studio_allowlists (
  root text primary key check (root ~ '^0x[0-9a-f]{64}$'),
  addresses text[] not null,
  size integer not null check (size between 1 and 10000),
  created_by text not null check (created_by ~ '^0x[0-9a-f]{40}$'),
  created_at timestamptz not null default now()
);

create index if not exists studio_allowlists_creator_idx on studio_allowlists (created_by, created_at desc);
