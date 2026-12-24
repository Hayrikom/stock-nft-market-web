-- Son islemler (satislar ve mintler). BU DOSYAYI ELLE CALISTIRMAK GEREKMEZ:
-- site, tablolar yoksa ilk istekte kendisi olusturur (lib/activity/store.ts). Burada sadece kayit icin durur.

create table if not exists activity_events (
  tx_hash text not null,
  log_index integer not null, -- 'transfer' satirlarinda -1
  kind text not null check (kind in ('mint', 'sale', 'transfer')), -- transfer: satis olmayan el degistirme (gosterilmez)
  collection text not null,
  token_id numeric(78, 0) not null, -- mint'te ilk numara
  quantity integer not null default 1,
  price numeric(78, 0) not null default 0, -- odenen toplam (tokenin en kucuk birimi)
  payment_token text,
  from_address text,
  to_address text not null,
  block_number bigint not null,
  happened_at timestamptz not null,
  primary key (tx_hash, log_index)
);

create index if not exists activity_events_recent_idx on activity_events (happened_at desc);
create index if not exists activity_events_collection_idx on activity_events (collection, happened_at desc);

alter table activity_events add column if not exists fee numeric(78, 0);
create index if not exists activity_events_from_idx on activity_events (from_address, happened_at desc);
create index if not exists activity_events_to_idx on activity_events (to_address, happened_at desc);

create table if not exists activity_listings (
  listing_id bigint primary key,
  seller text not null,
  collection text not null,
  token_id numeric(78, 0) not null,
  price numeric(78, 0) not null,
  payment_token text not null,
  tx_hash text not null,
  block_number bigint not null,
  happened_at timestamptz not null
);

create index if not exists activity_listings_seller_idx on activity_listings (seller, happened_at desc);

create table if not exists activity_sync (
  id integer primary key check (id = 1),
  cursor_block bigint not null default 0,
  synced_at timestamptz not null default 'epoch',
  status text not null default 'new'
);

insert into activity_sync (id) values (1) on conflict (id) do nothing;
