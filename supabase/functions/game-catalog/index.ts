import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const IGDB_FIELDS = [
  "id", "name", "slug", "summary", "storyline", "first_release_date",
  "rating", "rating_count", "genres.name", "platforms.name",
  "game_modes.name", "themes.name",
  "involved_companies.developer", "involved_companies.publisher",
  "involved_companies.company.name", "cover.image_id", "artworks.image_id",
  "websites.url", "url", "category"
].join(",");

let cachedToken: string | null = null;
let tokenExpiresAt = 0;

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "private, max-age=60" },
  });
}

function igdbImage(imageId?: string | null, size = "t_cover_big") {
  return imageId ? `https://images.igdb.com/igdb/image/upload/${size}/${imageId}.jpg` : null;
}

function names(items?: Array<{ name?: string }>) {
  return (items || []).map((item) => item?.name).filter(Boolean);
}

function normalizeGame(game: any) {
  const cover = igdbImage(game.cover?.image_id);
  const artwork = igdbImage(game.artworks?.[0]?.image_id, "t_1080p");
  const releaseDate = game.first_release_date
    ? new Date(game.first_release_date * 1000).toISOString().slice(0, 10)
    : null;
  const companies = game.involved_companies || [];
  const developers = companies.filter((x: any) => x.developer).map((x: any) => x.company?.name).filter(Boolean);
  const publishers = companies.filter((x: any) => x.publisher).map((x: any) => x.company?.name).filter(Boolean);
  return {
    id: game.id,
    catalogId: `igdb:${game.id}`,
    type: "GAME",
    primarySource: "igdb",
    providerIds: { igdb: game.id },
    title: { english: game.name, romaji: game.name, native: null },
    name: game.name,
    slug: game.slug || null,
    description: game.summary || game.storyline || "",
    coverImage: cover ? { extraLarge: cover, large: cover, medium: cover } : null,
    bannerImage: artwork,
    genres: names(game.genres),
    platforms: names(game.platforms),
    gameModes: names(game.game_modes),
    themes: names(game.themes),
    developers,
    publishers,
    format: names(game.platforms).slice(0, 3).join(", ") || "Video game",
    seasonYear: releaseDate ? Number(releaseDate.slice(0, 4)) : null,
    releaseDate,
    averageScore: typeof game.rating === "number" ? game.rating : null,
    ratingCount: game.rating_count || 0,
    siteUrl: game.url || `https://www.igdb.com/games/${game.slug || ""}`,
    providerMetadata: {
      igdbId: game.id,
      slug: game.slug || null,
      gameModes: names(game.game_modes),
      themes: names(game.themes),
      developers,
      publishers,
      ratingCount: game.rating_count || 0,
      releaseDate,
    },
  };
}

async function getIgdbToken() {
  if (cachedToken && Date.now() < tokenExpiresAt - 60_000) return cachedToken;
  const clientId = Deno.env.get("IGDB_CLIENT_ID");
  const clientSecret = Deno.env.get("IGDB_CLIENT_SECRET");
  if (!clientId || !clientSecret) throw new Error("IGDB credentials are not configured. Add IGDB_CLIENT_ID and IGDB_CLIENT_SECRET to Supabase Edge Function secrets.");
  const response = await fetch("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "client_credentials",
    }),
  });
  if (!response.ok) throw new Error(`Twitch authentication failed (${response.status}). Check the IGDB application credentials.`);
  const payload = await response.json();
  cachedToken = payload.access_token;
  tokenExpiresAt = Date.now() + (Number(payload.expires_in) || 3600) * 1000;
  return cachedToken;
}

async function queryIgdb(search: string, page: number, year?: number | null) {
  const token = await getIgdbToken();
  const clientId = Deno.env.get("IGDB_CLIENT_ID")!;
  const offset = (Math.max(1, page) - 1) * 20;
  const safeSearch = search.replaceAll("\\", "\\\\").replaceAll('"', '\\"').slice(0, 100);
  const searchClause = safeSearch ? `search "${safeSearch}";` : "";
  const conditions = ["category = (0,8,9,10,11)"];
  if (year && year >= 1970 && year <= 2100) {
    const start = Math.floor(Date.UTC(year, 0, 1) / 1000);
    const end = Math.floor(Date.UTC(year + 1, 0, 1) / 1000);
    conditions.push(`first_release_date >= ${start}`, `first_release_date < ${end}`);
  }
  const body = [
    searchClause,
    `fields ${IGDB_FIELDS};`,
    `where ${conditions.join(" & ")};`,
    "sort rating_count desc;",
    `limit 20; offset ${offset};`,
  ].filter(Boolean).join("\n");
  const response = await fetch("https://api.igdb.com/v4/games", {
    method: "POST",
    headers: {
      "Client-ID": clientId,
      "Authorization": `Bearer ${token}`,
      "Accept": "application/json",
      "Content-Type": "text/plain",
    },
    body,
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`IGDB request failed (${response.status}): ${detail.slice(0, 240)}`);
  }
  return await response.json();
}

function toCacheRow(game: any) {
  const normalized = normalizeGame(game);
  return {
    igdb_id: normalized.id,
    slug: normalized.slug,
    name: normalized.name,
    summary: normalized.description,
    storyline: game.storyline || null,
    cover_url: normalized.coverImage?.extraLarge || null,
    banner_url: normalized.bannerImage,
    release_date: normalized.releaseDate,
    rating: normalized.averageScore,
    rating_count: normalized.ratingCount,
    genres: normalized.genres,
    platforms: normalized.platforms,
    game_modes: normalized.gameModes,
    themes: normalized.themes,
    developers: normalized.developers,
    publishers: normalized.publishers,
    igdb_url: normalized.siteUrl,
    provider_metadata: normalized.providerMetadata,
    cached_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function fromCacheRow(row: any) {
  return {
    id: row.igdb_id,
    catalogId: `igdb:${row.igdb_id}`,
    type: "GAME",
    primarySource: "igdb",
    providerIds: { igdb: row.igdb_id },
    title: { english: row.name, romaji: row.name, native: null },
    name: row.name,
    slug: row.slug,
    description: row.summary || row.storyline || "",
    coverImage: row.cover_url ? { extraLarge: row.cover_url, large: row.cover_url, medium: row.cover_url } : null,
    bannerImage: row.banner_url,
    genres: row.genres || [],
    platforms: row.platforms || [],
    gameModes: row.game_modes || [],
    themes: row.themes || [],
    developers: row.developers || [],
    publishers: row.publishers || [],
    format: (row.platforms || []).slice(0, 3).join(", ") || "Video game",
    seasonYear: row.release_date ? Number(String(row.release_date).slice(0, 4)) : null,
    releaseDate: row.release_date,
    averageScore: row.rating,
    ratingCount: row.rating_count || 0,
    siteUrl: row.igdb_url,
    providerMetadata: row.provider_metadata || {},
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) return json({ error: "Sign in to search the games catalog." }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const token = authorization.replace(/^Bearer\s+/i, "");
    const { data: userData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !userData.user) return json({ error: "Your session is invalid. Please sign in again." }, 401);

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const body = await req.json().catch(() => ({}));
    const search = String(body.search || "").trim().slice(0, 100);
    const page = Math.max(1, Math.min(100, Number(body.page) || 1));
    const year = Number(body.year) >= 1970 && Number(body.year) <= 2100 ? Number(body.year) : null;
    const freshSince = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();

    if (page === 1 && search.length >= 2) {
      let cachedQuery = admin.from("game_catalog")
        .select("*").ilike("name", `%${search.replaceAll("%", "\\%").replaceAll("_", "\\_")}%`)
        .gte("cached_at", freshSince);
      if (year) cachedQuery = cachedQuery.gte("release_date", `${year}-01-01`).lt("release_date", `${year + 1}-01-01`);
      const { data: cached } = await cachedQuery.order("rating_count", { ascending: false }).limit(20);
      if ((cached || []).length >= 10) return json({ results: cached.map(fromCacheRow), source: "cache", page });
    } else if (page === 1) {
      let cachedQuery = admin.from("game_catalog").select("*").gte("cached_at", freshSince);
      if (year) cachedQuery = cachedQuery.gte("release_date", `${year}-01-01`).lt("release_date", `${year + 1}-01-01`);
      const { data: cached } = await cachedQuery.order("rating_count", { ascending: false }).limit(20);
      if ((cached || []).length >= 20) return json({ results: cached.map(fromCacheRow), source: "cache", page });
    }

    let providerGames: any[] = [];
    try {
      providerGames = await queryIgdb(search, page, year);
    } catch (providerError) {
      const fallbackQuery = admin.from("game_catalog").select("*");
      let cachedFallback = search ? fallbackQuery.ilike("name", `%${search}%`) : fallbackQuery;
      if (year) cachedFallback = cachedFallback.gte("release_date", `${year}-01-01`).lt("release_date", `${year + 1}-01-01`);
      const { data: fallback } = await cachedFallback.order("rating_count", { ascending: false }).limit(20);
      if (fallback?.length) return json({ results: fallback.map(fromCacheRow), source: "stale-cache", warning: "Showing saved catalog data while the live provider is unavailable.", page });
      throw providerError;
    }

    const rows = providerGames.map(toCacheRow);
    if (rows.length) {
      const { error: cacheError } = await admin.from("game_catalog").upsert(rows, { onConflict: "igdb_id" });
      if (cacheError) throw new Error(`Game catalog cache write failed: ${cacheError.message}`);
    }
    return json({ results: providerGames.map(normalizeGame), source: "igdb", page });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unable to search the games catalog." }, 500);
  }
});
