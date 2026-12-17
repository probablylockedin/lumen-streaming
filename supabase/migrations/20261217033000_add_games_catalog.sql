-- LumenLists Games catalog and IGDB-backed catalog cache
alter table public.library_items
  drop constraint if exists library_items_media_type_check;
alter table public.library_items
  add constraint library_items_media_type_check
  check (media_type in ('ANIME', 'MANGA', 'TV', 'MOVIE', 'BOOK', 'GAME'));

alter table public.library_items
  drop constraint if exists library_progress_within_total;
alter table public.library_items
  add constraint library_progress_within_total
  check (
    (media_type in ('ANIME', 'TV') and (total_episodes is null or progress <= total_episodes))
    or (media_type in ('MANGA', 'BOOK') and (total_chapters is null or progress <= total_chapters))
    or (media_type = 'MOVIE')
    or (media_type = 'GAME')
  );

create table if not exists public.game_catalog (
  id uuid primary key default gen_random_uuid(),
  igdb_id bigint not null unique,
  slug text,
  name text not null,
  summary text,
  storyline text,
  cover_url text,
  banner_url text,
  release_date date,
  rating numeric(5,2),
  rating_count integer not null default 0,
  genres text[] not null default '{}',
  platforms text[] not null default '{}',
  game_modes text[] not null default '{}',
  themes text[] not null default '{}',
  developers text[] not null default '{}',
  publishers text[] not null default '{}',
  igdb_url text,
  provider_metadata jsonb not null default '{}'::jsonb,
  cached_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists game_catalog_name_search_idx
  on public.game_catalog using gin (to_tsvector('simple', name));
create index if not exists game_catalog_rating_idx
  on public.game_catalog (rating_count desc, rating desc);
create index if not exists game_catalog_cached_at_idx
  on public.game_catalog (cached_at desc);

alter table public.game_catalog enable row level security;
drop policy if exists "Game catalog is publicly readable" on public.game_catalog;
create policy "Game catalog is publicly readable"
  on public.game_catalog for select to anon, authenticated using (true);

grant select on public.game_catalog to anon, authenticated;
revoke insert, update, delete on public.game_catalog from anon, authenticated;
