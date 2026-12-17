create index if not exists collection_items_library_item_idx on public.collection_items(library_item_id);
create index if not exists activity_events_library_item_idx on public.activity_events(library_item_id);
create index if not exists activity_events_collection_idx on public.activity_events(collection_id);
