-- LumenLists 0.2.0 core backend
create extension if not exists pgcrypto;

create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 username text not null, display_name text, bio text not null default '', avatar_path text, website text,
 is_profile_public boolean not null default true,
 library_visibility text not null default 'public' check (library_visibility in ('public','private')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint profiles_username_format check (username ~ '^[a-zA-Z0-9_]{3,24}$')
);
create unique index profiles_username_lower_unique on public.profiles(lower(username));

create table public.library_items (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 catalog_source text not null default 'anilist', catalog_id text not null, series_key text not null,
 media_type text not null check (media_type in ('ANIME','MANGA')), title text not null, title_native text,
 cover_image text, banner_image text, synopsis text, genres text[] not null default '{}', format text,
 release_year integer, total_episodes integer, total_chapters integer,
 status text not null default 'PLANNING' check (status in ('PLANNING','CURRENT','COMPLETED','PAUSED','DROPPED')),
 progress integer not null default 0 check (progress >= 0), score numeric(4,2) check (score is null or (score >= 0 and score <= 10)),
 started_at date, completed_at date, notes text not null default '', season_data jsonb not null default '[]'::jsonb,
 catalog_metadata jsonb not null default '{}'::jsonb, added_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(user_id,catalog_source,series_key),
 constraint library_progress_within_total check ((media_type='ANIME' and (total_episodes is null or progress<=total_episodes)) or (media_type='MANGA' and (total_chapters is null or progress<=total_chapters)))
);
create index library_items_user_updated_idx on public.library_items(user_id,updated_at desc);
create index library_items_series_idx on public.library_items(user_id,series_key);

create table public.collections (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 name text not null check (char_length(trim(name)) between 1 and 60), description text not null default '',
 visibility text not null default 'private' check (visibility in ('private','public','unlisted')),
 cover_image text, sort_order integer not null default 0, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index collections_user_sort_idx on public.collections(user_id,sort_order,created_at desc);

create table public.collection_items (
 collection_id uuid not null references public.collections(id) on delete cascade,
 library_item_id uuid not null references public.library_items(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade, sort_order integer not null default 0,
 note text not null default '', added_at timestamptz not null default now(), primary key(collection_id,library_item_id)
);
create index collection_items_user_idx on public.collection_items(user_id);

create table public.user_follows (
 follower_id uuid not null references auth.users(id) on delete cascade,
 following_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(), primary key(follower_id,following_id),
 constraint user_follows_no_self check(follower_id<>following_id)
);
create index user_follows_following_idx on public.user_follows(following_id);

create table public.user_settings (
 user_id uuid primary key references auth.users(id) on delete cascade,
 theme text not null default 'dark' check(theme in ('dark','light','system')),
 show_activity boolean not null default true, updated_at timestamptz not null default now()
);
create table public.activity_events (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 event_type text not null check(event_type in ('added','status_changed','progress_updated','completed','collection_created')),
 library_item_id uuid references public.library_items(id) on delete set null,
 collection_id uuid references public.collections(id) on delete set null,
 payload jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
create index activity_events_user_created_idx on public.activity_events(user_id,created_at desc);

create or replace function public.set_updated_at() returns trigger language plpgsql set search_path=''
as $$ begin new.updated_at=now(); return new; end; $$;
create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger library_items_set_updated_at before update on public.library_items for each row execute function public.set_updated_at();
create trigger collections_set_updated_at before update on public.collections for each row execute function public.set_updated_at();
create trigger user_settings_set_updated_at before update on public.user_settings for each row execute function public.set_updated_at();
revoke all on function public.set_updated_at() from public,anon,authenticated;

create or replace function public.handle_new_lumenlists_user() returns trigger language plpgsql security definer set search_path=''
as $$
declare desired_username text;
begin
 desired_username:=coalesce(nullif(new.raw_user_meta_data->>'username',''),'user_'||substr(new.id::text,1,8));
 if desired_username !~ '^[a-zA-Z0-9_]{3,24}$' then desired_username:='user_'||substr(new.id::text,1,8); end if;
 insert into public.profiles(id,username,display_name) values(new.id,desired_username,coalesce(nullif(new.raw_user_meta_data->>'display_name',''),split_part(coalesce(new.email,''),'@',1)));
 insert into public.user_settings(user_id) values(new.id);
 return new;
end; $$;
revoke all on function public.handle_new_lumenlists_user() from public,anon,authenticated;
create trigger on_auth_user_created_lumenlists after insert on auth.users for each row execute function public.handle_new_lumenlists_user();

alter table public.profiles enable row level security;
alter table public.library_items enable row level security;
alter table public.collections enable row level security;
alter table public.collection_items enable row level security;
alter table public.user_follows enable row level security;
alter table public.user_settings enable row level security;
alter table public.activity_events enable row level security;

create policy "Public profiles are visible" on public.profiles for select to anon,authenticated using(is_profile_public or (select auth.uid())=id);
create policy "Users create own profile" on public.profiles for insert to authenticated with check((select auth.uid())=id);
create policy "Users update own profile" on public.profiles for update to authenticated using((select auth.uid())=id) with check((select auth.uid())=id);

create policy "Users read own or public libraries" on public.library_items for select to anon,authenticated using(user_id=(select auth.uid()) or exists(select 1 from public.profiles p where p.id=user_id and p.is_profile_public and p.library_visibility='public'));
create policy "Users insert own library items" on public.library_items for insert to authenticated with check(user_id=(select auth.uid()));
create policy "Users update own library items" on public.library_items for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy "Users delete own library items" on public.library_items for delete to authenticated using(user_id=(select auth.uid()));

create policy "Collections readable by owner or public" on public.collections for select to anon,authenticated using(user_id=(select auth.uid()) or visibility='public' or (visibility='unlisted' and (select auth.uid()) is not null));
create policy "Users create own collections" on public.collections for insert to authenticated with check(user_id=(select auth.uid()));
create policy "Users update own collections" on public.collections for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy "Users delete own collections" on public.collections for delete to authenticated using(user_id=(select auth.uid()));

create policy "Collection items visible with parent collection" on public.collection_items for select to anon,authenticated using(user_id=(select auth.uid()) or exists(select 1 from public.collections c where c.id=collection_id and c.visibility='public'));
create policy "Users add own collection items" on public.collection_items for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.collections c where c.id=collection_id and c.user_id=(select auth.uid())) and exists(select 1 from public.library_items li where li.id=library_item_id and li.user_id=(select auth.uid())));
create policy "Users update own collection items" on public.collection_items for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()) and exists(select 1 from public.collections c where c.id=collection_id and c.user_id=(select auth.uid())) and exists(select 1 from public.library_items li where li.id=library_item_id and li.user_id=(select auth.uid())));
create policy "Users remove own collection items" on public.collection_items for delete to authenticated using(user_id=(select auth.uid()));

create policy "Follows visible to involved users" on public.user_follows for select to authenticated using(follower_id=(select auth.uid()) or following_id=(select auth.uid()));
create policy "Users follow others" on public.user_follows for insert to authenticated with check(follower_id=(select auth.uid()));
create policy "Users unfollow" on public.user_follows for delete to authenticated using(follower_id=(select auth.uid()));

create policy "Users read own settings" on public.user_settings for select to authenticated using(user_id=(select auth.uid()));
create policy "Users insert own settings" on public.user_settings for insert to authenticated with check(user_id=(select auth.uid()));
create policy "Users update own settings" on public.user_settings for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

create policy "Activity visible to owner or public profile" on public.activity_events for select to anon,authenticated using(user_id=(select auth.uid()) or exists(select 1 from public.profiles p where p.id=user_id and p.is_profile_public));
create policy "Users create own activity" on public.activity_events for insert to authenticated with check(user_id=(select auth.uid()));
create policy "Users delete own activity" on public.activity_events for delete to authenticated using(user_id=(select auth.uid()));

grant select on public.profiles,public.library_items,public.collections,public.collection_items,public.activity_events to anon,authenticated;
grant insert,update,delete on public.library_items,public.collections,public.collection_items,public.activity_events to authenticated;
grant insert,update on public.profiles to authenticated;
grant select,insert,update,delete on public.user_follows to authenticated;
grant select,insert,update on public.user_settings to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('avatars','avatars',true,2097152,array['image/png','image/jpeg','image/webp','image/avif']) on conflict(id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create policy "Avatar images are public" on storage.objects for select to anon,authenticated using(bucket_id='avatars');
create policy "Users upload own avatar" on storage.objects for insert to authenticated with check(bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "Users update own avatar" on storage.objects for update to authenticated using(bucket_id='avatars' and owner_id=(select auth.uid())::text) with check(bucket_id='avatars' and owner_id=(select auth.uid())::text);
create policy "Users delete own avatar" on storage.objects for delete to authenticated using(bucket_id='avatars' and owner_id=(select auth.uid())::text);
