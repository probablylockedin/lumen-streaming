import { supabase } from "./supabase";
import { getMediaProgressTotal } from "./mediaTypes.js";

export function fromDatabase(row) {
 const metadata = row.catalog_metadata || {};
 const seasons = Array.isArray(row.season_data) ? row.season_data : (metadata.seasonData || []);
 const parsedId = Number(row.catalog_id);
 const id = Number.isFinite(parsedId) && String(parsedId) === String(row.catalog_id) ? parsedId : row.catalog_id;
 return {
  ...metadata,
  id,
  anilistId: id,
  primarySource: row.catalog_source || metadata.primarySource || "anilist",
  type: row.media_type,
  title: { english: row.title, romaji: row.title, native: row.title_native },
  coverImage: row.cover_image ? { extraLarge: row.cover_image, large: row.cover_image, medium: row.cover_image } : (metadata.coverImage || null),
  bannerImage: row.banner_image,
  description: row.synopsis,
  genres: row.genres || [],
  format: row.format,
  seasonYear: row.release_year,
  episodes: row.total_episodes,
  seriesEpisodes: (row.media_type === "ANIME" || row.media_type === "TV") ? row.total_episodes : null,
  chapters: row.total_chapters,
  pages: metadata.pages || (row.media_type === "BOOK" ? row.total_chapters : null),
  platforms: metadata.platforms || [],
  gameModes: metadata.gameModes || [],
  themes: metadata.themes || [],
  developers: metadata.developers || [],
  publishers: metadata.publishers || [],
  ratingCount: metadata.ratingCount || 0,
  releaseDate: metadata.releaseDate || null,
  slug: metadata.slug || null,
  siteUrl: metadata.siteUrl || null,
  duration: metadata.duration || null,
  status: row.status,
  progress: row.progress,
  score: row.score,
  seriesKey: row.series_key,
  seasonData: seasons,
  collectionIds: row.collection_ids || [],
  dbId: row.id,
  updatedAt: new Date(row.updated_at).getTime()
 };
}

export function toDatabase(media,userId,status="COMPLETED",progress,seasonDataOverride) {
 const title = media.seriesTitle || media.title?.english || media.title?.romaji || media.title?.native || media.title || "Untitled";
 const seasons = seasonDataOverride || media.seasonData || [];
 const total = getMediaProgressTotal(media);
 const type = media.type || "ANIME";
 const source = media.primarySource || "anilist";
 const rawId = media.seriesRootId || media.id || media.anilistId;
 return {
  user_id:userId,
  catalog_source:source,
  catalog_id:String(rawId),
  series_key:media.seriesKey || `${source}:${rawId}`,
  media_type:type,
  title,
  title_native:media.title?.native || null,
  cover_image:media.coverImage?.extraLarge || media.coverImage?.large || null,
  banner_image:media.bannerImage || null,
  synopsis:media.description || null,
  genres:media.genres || [],
  format:media.format || null,
  release_year:media.seasonYear || null,
  total_episodes:(type === "ANIME" || type === "TV") ? (media.seriesEpisodes || media.episodes || null) : null,
  total_chapters:(type === "MANGA" || type === "BOOK") ? (media.pages || media.chapters || null) : null,
  status,
  progress:progress ?? (status === "COMPLETED" ? (total || 0) : 0),
  score:media.score ?? null,
  season_data:seasons,
  catalog_metadata:{
   idMal:media.idMal || null,
   siteUrl:media.siteUrl || null,
   averageScore:media.averageScore || null,
   studios:media.studios || null,
   season:media.season || null,
   sourceFormat:media.format || null,
   seriesTitle:media.seriesTitle || title,
   seriesRootId:media.seriesRootId || media.id || media.anilistId,
   creator:media.creator || null,
   duration:media.duration || null,
   pages:media.pages || null,
   coverPalette:media.coverPalette || null,
   monogram:media.monogram || null,
   isPlaceholderCatalog:Boolean(media.isPlaceholderCatalog),
   isCustom:Boolean(media.isCustom),
   platforms:media.platforms || [],
   gameModes:media.gameModes || [],
   themes:media.themes || [],
   developers:media.developers || [],
   publishers:media.publishers || [],
   ratingCount:media.ratingCount || 0,
   releaseDate:media.releaseDate || null,
   slug:media.slug || null,
   siteUrl:media.siteUrl || null,
   providerMetadata:media.providerMetadata || {}
  }
 };
}

export async function loadWorkspace(userId) {
 const [items,collections,links] = await Promise.all([
  supabase.from("library_items").select("*").eq("user_id",userId).order("updated_at",{ascending:false}),
  supabase.from("collections").select("*").eq("user_id",userId).order("created_at",{ascending:false}),
  supabase.from("collection_items").select("collection_id,library_item_id").eq("user_id",userId)
 ]);
 if(items.error) throw items.error;
 if(collections.error) throw collections.error;
 if(links.error) throw links.error;
 const memberships = new Map();
 for(const link of links.data || []) memberships.set(link.library_item_id,[...(memberships.get(link.library_item_id)||[]),link.collection_id]);
 return {
  library:(items.data || []).map(row=>fromDatabase({...row,collection_ids:memberships.get(row.id)||[]})),
  collections:(collections.data || []).map(row=>({...row,description:row.description||"",createdAt:new Date(row.created_at).getTime()}))
 };
}

/**
 * End every active session for this user. Use for an intentional sign-out.
 */
export async function signOutEverywhere() {
 const result = await supabase.auth.signOut({ scope: "global" });
 if (!result.error) {
  const { clearSavedAccounts } = await import("./accountManager.js");
  await clearSavedAccounts();
 }
 return result;
}
