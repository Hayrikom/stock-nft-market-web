-- Drop (her NFT'si farkli) koleksiyonlari icin eklenen sutunlar. Neon SQL Editor'da komutlari TEK TEK calistirin.
-- Hepsi guvenle tekrar calistirilabilir. Mevcut basvurular "edition" (tek gorselli) olarak kalir.

alter table studio_applications add column if not exists kind text not null default 'edition' check (kind in ('edition', 'drop'));

alter table studio_applications add column if not exists base_uri text check (base_uri is null or base_uri ~ '^ipfs://[A-Za-z0-9]+(/[A-Za-z0-9._-]+)*/$');

alter table studio_applications add column if not exists mint_days integer check (mint_days is null or mint_days between 1 and 365);

alter table studio_applications add column if not exists hosting_accepted_at timestamptz;
