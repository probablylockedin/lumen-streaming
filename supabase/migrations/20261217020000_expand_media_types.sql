-- Expand LumenLists media_type support to Anime, Manga, TV Shows, Movies, and Books
alter table public.library_items drop constraint if exists library_items_media_type_check;
alter table public.library_items
  add constraint library_items_media_type_check
  check (media_type in ('ANIME', 'MANGA', 'TV', 'MOVIE', 'BOOK'));

alter table public.library_items drop constraint if exists library_progress_within_total;
alter table public.library_items
  add constraint library_progress_within_total
  check (
    (media_type in ('ANIME', 'TV') and (total_episodes is null or progress <= total_episodes))
    or (media_type in ('MANGA', 'BOOK') and (total_chapters is null or progress <= total_chapters))
    or (media_type = 'MOVIE')
  );
