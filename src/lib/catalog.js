import { supabase } from "./supabase";
import { queryPlaceholderCatalog } from "./placeholderCatalog.js";

const ANILIST_ENDPOINT = "https://graphql.anilist.co";
const TVMAZE_ENDPOINT = "https://api.tvmaze.com";
const OPENLIBRARY_ENDPOINT = "https://openlibrary.org";
const ITUNES_ENDPOINT = "https://itunes.apple.com";

const SEARCH_QUERY = `
query ($search: String, $type: MediaType!, $page: Int!, $genres: [String], $year: Int, $format: MediaFormat) {
  Page(page: $page, perPage: 20) {
    media(search: $search, type: $type, genre_in: $genres, seasonYear: $year, format: $format, sort: [SEARCH_MATCH, POPULARITY_DESC]) {
      id
      idMal
      type
      format
      status
      episodes
      chapters
      seasonYear
      averageScore
      genres
      description(asHtml: false)
      siteUrl
      title { english romaji native }
      coverImage { extraLarge large medium }
      bannerImage
      studios(isMain: true) { nodes { id name } }
    }
  }
}
`;

const TRENDING_QUERY = `
query ($type: MediaType!, $page: Int!, $genres: [String], $year: Int, $format: MediaFormat) {
  Page(page: $page, perPage: 20) {
    media(type: $type, genre_in: $genres, seasonYear: $year, format: $format, sort: [TRENDING_DESC, POPULARITY_DESC]) {
      id
      idMal
      type
      format
      status
      episodes
      chapters
      seasonYear
      averageScore
      genres
      description(asHtml: false)
      siteUrl
      title { english romaji native }
      coverImage { extraLarge large medium }
      bannerImage
      studios(isMain: true) { nodes { id name } }
    }
  }
}
`;

function stripHtml(html) {
  return String(html || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function upscaleItunesArt(url, size = "600x900bb.jpg") {
  if (!url) return "";
  return url.replace(/\/\d+x\d+bb\.(jpg|png|webp)$/i, `/${size}`);
}

const PALETTES = [
  ["#162235", "#263a59"],
  ["#1a1f32", "#2e3554"],
  ["#14252c", "#21404c"],
  ["#221c2c", "#3a2e4d"],
  ["#1e232e", "#323c52"]
];

function pickPalette(seed) {
  const num = String(seed || "")
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return PALETTES[num % PALETTES.length];
}

// ---------------- TVMAZE LIVE ADAPTER ----------------

function normalizeTvMazeShow(show) {
  if (!show) return null;
  const year = show.premiered ? Number(show.premiered.slice(0, 4)) : null;
  const rating = show.rating?.average ? Math.round(Number(show.rating.average) * 10) : null;
  const network = show.network?.name || show.webChannel?.name || null;
  const posterLarge = show.image?.original || show.image?.medium || "";
  const posterMed = show.image?.medium || show.image?.original || "";
  return {
    id: `tvmaze-${show.id}`,
    externalId: show.id,
    type: "TV",
    format: show.type || "Scripted",
    status: show.status === "Ended" ? "FINISHED" : show.status === "Running" ? "RELEASING" : "FINISHED",
    seasonYear: Number.isFinite(year) ? year : null,
    averageScore: rating,
    genres: Array.isArray(show.genres) ? show.genres : [],
    creator: network,
    episodes: null,
    duration: show.averageRuntime || show.runtime || null,
    description: stripHtml(show.summary),
    siteUrl: show.officialSite || show.url || null,
    title: {
      english: show.name,
      romaji: show.name,
      native: network || null
    },
    coverImage: posterLarge
      ? {
          extraLarge: posterLarge,
          large: posterLarge,
          medium: posterMed
        }
      : null,
    bannerImage: posterLarge || null,
    primarySource: "tvmaze",
    providerIds: { tvmaze: show.id, imdb: show.externals?.imdb || null },
    coverPalette: pickPalette(show.name),
    monogram: (show.name || "TV").slice(0, 2).toUpperCase()
  };
}

let tvmazeIndexCache = null;

async function searchTvShows({ search, page = 1, genres = [], year = null, format = null }) {
  try {
    let items = [];
    if (search.trim()) {
      const res = await fetch(`${TVMAZE_ENDPOINT}/search/shows?q=${encodeURIComponent(search.trim())}`);
      if (!res.ok) throw new Error(`TVMaze HTTP ${res.status}`);
      const rows = await res.json();
      items = rows.map((r) => normalizeTvMazeShow(r.show)).filter(Boolean);
    } else {
      if (!tvmazeIndexCache) {
        const res = await fetch(`${TVMAZE_ENDPOINT}/shows?page=0`);
        if (!res.ok) throw new Error(`TVMaze HTTP ${res.status}`);
        const rows = await res.json();
        tvmazeIndexCache = rows
          .filter((s) => s.image?.medium && (s.weight >= 85 || (s.rating?.average || 0) >= 7.5))
          .sort((a, b) => (b.weight || 0) - (a.weight || 0) || (b.rating?.average || 0) - (a.rating?.average || 0))
          .map(normalizeTvMazeShow)
          .filter(Boolean);
      }
      items = tvmazeIndexCache;
    }

    const filtered = items.filter((item) => {
      if (genres.length && !genres.some((g) => (item.genres || []).includes(g))) return false;
      if (year && Number(item.seasonYear) !== Number(year)) return false;
      if (format && String(item.format || "").toLowerCase() !== String(format).toLowerCase()) return false;
      return true;
    });

    const sliceStart = (page - 1) * 20;
    return filtered.slice(sliceStart, sliceStart + 20);
  } catch {
    return queryPlaceholderCatalog({ search, type: "TV", genres, year, format });
  }
}

// ---------------- APPLE MOVIES (ITUNES) LIVE ADAPTER ----------------

function normalizeItunesTopEntry(entry) {
  const id = entry?.id?.attributes?.["im:id"];
  if (!id) return null;
  const title = entry["im:name"]?.label || "Untitled";
  const director = entry["im:artist"]?.label || null;
  const genre = entry.category?.attributes?.label || null;
  const releaseRaw = entry["im:releaseDate"]?.label || "";
  const year = releaseRaw ? Number(releaseRaw.slice(0, 4)) : null;
  const rawImg = entry["im:image"]?.[entry["im:image"].length - 1]?.label || "";
  const poster = upscaleItunesArt(rawImg);
  const link = Array.isArray(entry.link)
    ? entry.link.find((l) => l.attributes?.rel === "alternate")?.attributes?.href
    : entry.link?.attributes?.href;

  return {
    id: `itunes-${id}`,
    externalId: id,
    type: "MOVIE",
    format: genre === "Documentary" ? "DOCUMENTARY" : genre === "Animation" ? "ANIMATED" : "FEATURE",
    status: "FINISHED",
    seasonYear: Number.isFinite(year) ? year : null,
    averageScore: null,
    genres: genre ? [genre] : [],
    creator: director,
    duration: null,
    description: entry.summary?.label || "",
    siteUrl: link || null,
    title: {
      english: title,
      romaji: title,
      native: director || null
    },
    coverImage: poster
      ? {
          extraLarge: poster,
          large: poster,
          medium: upscaleItunesArt(rawImg, "300x450bb.jpg")
        }
      : null,
    bannerImage: poster || null,
    primarySource: "itunes",
    providerIds: { itunes: id },
    coverPalette: pickPalette(title),
    monogram: title.slice(0, 2).toUpperCase()
  };
}

function normalizeItunesSearchItem(item) {
  if (!item || item.kind !== "feature-movie") return null;
  const title = item.trackName || "Untitled";
  const year = item.releaseDate ? Number(item.releaseDate.slice(0, 4)) : null;
  const poster = upscaleItunesArt(item.artworkUrl100);
  const duration = item.trackTimeMillis ? Math.round(item.trackTimeMillis / 60000) : null;
  const genre = item.primaryGenreName || null;
  return {
    id: `itunes-${item.trackId}`,
    externalId: item.trackId,
    type: "MOVIE",
    format: genre === "Documentary" ? "DOCUMENTARY" : genre === "Animation" ? "ANIMATED" : "FEATURE",
    status: "FINISHED",
    seasonYear: Number.isFinite(year) ? year : null,
    averageScore: null,
    genres: genre ? [genre] : [],
    creator: item.artistName || null,
    duration,
    contentRating: item.contentAdvisoryRating || null,
    description: item.longDescription || item.shortDescription || "",
    siteUrl: item.trackViewUrl || null,
    title: {
      english: title,
      romaji: title,
      native: item.artistName || null
    },
    coverImage: poster
      ? {
          extraLarge: poster,
          large: poster,
          medium: upscaleItunesArt(item.artworkUrl100, "300x450bb.jpg")
        }
      : null,
    bannerImage: poster || null,
    primarySource: "itunes",
    providerIds: { itunes: item.trackId },
    coverPalette: pickPalette(title),
    monogram: title.slice(0, 2).toUpperCase()
  };
}

let itunesTopCache = null;

async function searchMovies({ search, page = 1, genres = [], year = null, format = null }) {
  try {
    let items = [];
    if (search.trim()) {
      const res = await fetch(
        `${ITUNES_ENDPOINT}/search?term=${encodeURIComponent(search.trim())}&country=us&limit=60`
      );
      if (!res.ok) throw new Error(`iTunes HTTP ${res.status}`);
      const payload = await res.json();
      items = (payload.results || []).map(normalizeItunesSearchItem).filter(Boolean);
    } else {
      if (!itunesTopCache) {
        const res = await fetch(`${ITUNES_ENDPOINT}/us/rss/topmovies/limit=60/json`);
        if (!res.ok) throw new Error(`iTunes RSS HTTP ${res.status}`);
        const payload = await res.json();
        itunesTopCache = (payload.feed?.entry || []).map(normalizeItunesTopEntry).filter(Boolean);
      }
      items = itunesTopCache;
    }

    const filtered = items.filter((item) => {
      if (
        genres.length &&
        !genres.some((g) =>
          (item.genres || []).some((ig) => ig.toLowerCase().includes(g.toLowerCase()) || g.toLowerCase().includes(ig.toLowerCase()))
        )
      ) {
        return false;
      }
      if (year && Number(item.seasonYear) !== Number(year)) return false;
      if (format && item.format !== format) return false;
      return true;
    });

    const sliceStart = (page - 1) * 20;
    return filtered.slice(sliceStart, sliceStart + 20);
  } catch {
    return queryPlaceholderCatalog({ search, type: "MOVIE", genres, year, format });
  }
}

// ---------------- OPEN LIBRARY (BOOKS) LIVE ADAPTER ----------------

function normalizeOpenLibraryWork(work) {
  if (!work?.key || !work?.title) return null;
  const workId = work.key.replace(/^\/works\//, "");
  const coverId = work.cover_i || work.cover_id;
  const coverLarge = coverId ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg` : "";
  const coverMed = coverId ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg` : "";
  const author = Array.isArray(work.author_name) ? work.author_name.slice(0, 2).join(", ") : null;
  const rating = work.ratings_average ? Math.round(Number(work.ratings_average) * 20) : null;
  const rawSubjects = Array.isArray(work.subject) ? work.subject.slice(0, 4) : [];

  return {
    id: `ol-${workId}`,
    externalId: work.key,
    type: "BOOK",
    format: rawSubjects.some((s) => /non-?fiction|history|philosophy|psychology|biography/i.test(s))
      ? "NON_FICTION"
      : "NOVEL",
    status: "FINISHED",
    seasonYear: work.first_publish_year || null,
    averageScore: rating,
    genres: rawSubjects,
    creator: author,
    pages: work.number_of_pages_median || null,
    description: "",
    siteUrl: `https://openlibrary.org${work.key}`,
    title: {
      english: work.title,
      romaji: work.title,
      native: author || null
    },
    coverImage: coverLarge
      ? {
          extraLarge: coverLarge,
          large: coverLarge,
          medium: coverMed
        }
      : null,
    bannerImage: null,
    primarySource: "openlibrary",
    providerIds: { openLibrary: work.key },
    coverPalette: pickPalette(work.title),
    monogram: work.title.slice(0, 2).toUpperCase()
  };
}

let openLibraryTrendCache = null;

async function searchBooks({ search, page = 1, genres = [], year = null, format = null }) {
  try {
    let items = [];
    if (search.trim() || genres.length || year) {
      const parts = [];
      if (search.trim()) parts.push(search.trim());
      if (genres.length) parts.push(`subject:"${genres[0]}"`);
      if (year) parts.push(`first_publish_year:${Number(year)}`);
      const q = parts.join(" ");
      const res = await fetch(
        `${OPENLIBRARY_ENDPOINT}/search.json?q=${encodeURIComponent(q)}&page=${page}&limit=20&fields=key,title,author_name,first_publish_year,cover_i,number_of_pages_median,ratings_average,subject`
      );
      if (!res.ok) throw new Error(`Open Library HTTP ${res.status}`);
      const payload = await res.json();
      items = (payload.docs || []).map(normalizeOpenLibraryWork).filter(Boolean);
    } else {
      if (!openLibraryTrendCache) {
        const res = await fetch(`${OPENLIBRARY_ENDPOINT}/trending/weekly.json?limit=60`);
        if (!res.ok) throw new Error(`Open Library HTTP ${res.status}`);
        const payload = await res.json();
        openLibraryTrendCache = (payload.works || []).map(normalizeOpenLibraryWork).filter(Boolean);
      }
      const sliceStart = (page - 1) * 20;
      items = openLibraryTrendCache.slice(sliceStart, sliceStart + 20);
    }

    if (format) {
      items = items.filter((item) => item.format === format);
    }
    return items;
  } catch {
    return queryPlaceholderCatalog({ search, type: "BOOK", genres, year, format });
  }
}

// ---------------- LIVE DETAIL HYDRATION FOR TV / MOVIES / BOOKS ----------------

const extraDetailCache = new Map();

export async function fetchExternalMediaDetails(media) {
  if (!media?.id) return media;
  const cacheKey = `${media.primarySource}:${media.id}`;
  if (extraDetailCache.has(cacheKey)) return extraDetailCache.get(cacheKey);

  try {
    if (media.primarySource === "tvmaze" && media.externalId) {
      const res = await fetch(`${TVMAZE_ENDPOINT}/shows/${media.externalId}?embed[]=episodes&embed[]=cast`);
      if (!res.ok) return media;
      const show = await res.json();
      const episodes = show._embedded?.episodes || [];
      const cast = show._embedded?.cast || [];
      const seasonMap = new Map();
      for (const ep of episodes) {
        const sNum = ep.season || 1;
        if (!seasonMap.has(sNum)) {
          seasonMap.set(sNum, {
            id: `${media.id}-s${sNum}`,
            title: { english: `Season ${sNum}` },
            seasonYear: ep.airdate ? Number(ep.airdate.slice(0, 4)) : media.seasonYear,
            episodes: 0,
            coverImage: media.coverImage || {},
            progress: 0
          });
        }
        seasonMap.get(sNum).episodes += 1;
      }
      const seasonData = [...seasonMap.values()];
      const hydrated = {
        ...media,
        episodes: episodes.length || media.episodes,
        seriesEpisodes: episodes.length || media.seriesEpisodes,
        seasonData,
        description: stripHtml(show.summary) || media.description,
        characters: {
          pageInfo: { total: cast.length, hasNextPage: false },
          edges: cast.slice(0, 24).map((c) => ({
            role: c.character?.name || "Cast",
            node: {
              id: c.person?.id || c.character?.id,
              name: { full: c.person?.name || c.character?.name || "Actor" },
              image: {
                large: c.person?.image?.medium || c.character?.image?.medium || "",
                medium: c.person?.image?.medium || c.character?.image?.medium || ""
              }
            }
          }))
        }
      };
      extraDetailCache.set(cacheKey, hydrated);
      return hydrated;
    }

    if (media.primarySource === "openlibrary" && media.externalId) {
      const res = await fetch(`${OPENLIBRARY_ENDPOINT}${media.externalId}.json`);
      if (!res.ok) return media;
      const work = await res.json();
      const rawDesc =
        typeof work.description === "string"
          ? work.description
          : work.description?.value || "";
      const subjects = Array.isArray(work.subjects) ? work.subjects.slice(0, 12) : media.genres;
      const hydrated = {
        ...media,
        description: rawDesc || media.description,
        genres: subjects?.length ? subjects : media.genres
      };
      extraDetailCache.set(cacheKey, hydrated);
      return hydrated;
    }

    if (media.primarySource === "itunes" && media.externalId) {
      const res = await fetch(`${ITUNES_ENDPOINT}/lookup?id=${media.externalId}`);
      if (!res.ok) return media;
      const payload = await res.json();
      const row = payload.results?.[0];
      if (!row) return media;
      const hydrated = {
        ...media,
        duration: row.trackTimeMillis ? Math.round(row.trackTimeMillis / 60000) : media.duration,
        description: row.longDescription || row.shortDescription || media.description,
        creator: row.artistName || media.creator,
        contentRating: row.contentAdvisoryRating || media.contentRating,
        siteUrl: row.trackViewUrl || media.siteUrl
      };
      extraDetailCache.set(cacheKey, hydrated);
      return hydrated;
    }
  } catch {
    return media;
  }

  return media;
}

// ---------------- UNIFIED CATALOG SEARCH ----------------

export async function searchCatalog({
  search = "",
  type = "ANIME",
  page = 1,
  genres = [],
  year = null,
  format = null,
  anilistEnabled = true,
  searchEnabled = true,
  trendingEnabled = true
}) {
  if (search && !searchEnabled) {
    throw new Error("Catalog search is temporarily disabled by the platform administrator.");
  }
  if (!search && !trendingEnabled) {
    throw new Error("Trending catalog discovery is temporarily disabled by the platform administrator.");
  }

  if (type === "GAME") {
    const { data, error } = await supabase.functions.invoke("game-catalog", {
      body: { search, page, year }
    });
    if (error) throw new Error(error.message || "The games catalog could not be reached.");
    if (data?.error) throw new Error(data.error);
    return data?.results || [];
  }

  if (type === "TV") return searchTvShows({ search, page, genres, year, format });
  if (type === "MOVIE") return searchMovies({ search, page, genres, year, format });
  if (type === "BOOK") return searchBooks({ search, page, genres, year, format });

  if (!anilistEnabled) {
    throw new Error("The AniList catalog API is currently disabled by the platform administrator.");
  }

  const response = await fetch(ANILIST_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      query: search ? SEARCH_QUERY : TRENDING_QUERY,
      variables: {
        search: search || null,
        type,
        page,
        genres: genres.length ? genres : null,
        year: year ? Number(year) : null,
        format: format || null
      }
    })
  });

  if (response.status === 429) {
    throw new Error("AniList is receiving too many requests right now. Please wait a moment and try again.");
  }
  if (!response.ok) throw new Error("AniList returned an error. Please try again shortly.");

  const payload = await response.json();
  if (payload.errors?.length) throw new Error(payload.errors[0].message || "The catalog request failed.");
  return (payload.data?.Page?.media || []).map((media) => ({
    ...media,
    catalogId: `anilist:${media.id}`,
    primarySource: "anilist",
    providerIds: { anilist: media.id, myAnimeList: media.idMal || null }
  }));
}

const RELATIONS_QUERY = `
query ($id: Int!) {
  Media(id: $id, type: ANIME) {
    relations {
      edges {
        relationType
        node {
          id idMal type format status episodes seasonYear averageScore genres
          description(asHtml: false) siteUrl
          title { english romaji native }
          coverImage { extraLarge large medium }
          bannerImage
          studios(isMain: true) { nodes { name } }
        }
      }
    }
  }
}
`;

const relationCache = new Map();
async function fetchAnimeRelations(id) {
  if (relationCache.has(id)) return relationCache.get(id);
  const response = await fetch(ANILIST_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: RELATIONS_QUERY, variables: { id: Number(id) } })
  });
  if (!response.ok) throw new Error("AniList could not load season relationships.");
  const payload = await response.json();
  if (payload.errors?.length) throw new Error(payload.errors[0].message || "AniList relationship lookup failed.");
  const edges = payload.data?.Media?.relations?.edges || [];
  relationCache.set(id, edges);
  return edges;
}

function isSeasonFormat(media) {
  return media?.type === "ANIME" && ["TV", "TV_SHORT"].includes(media?.format);
}

function seasonRecord(media) {
  return {
    id: Number(media.id),
    idMal: media.idMal || null,
    title: media.title || {},
    format: media.format || null,
    seasonYear: media.seasonYear || null,
    episodes: media.episodes || null,
    coverImage: media.coverImage || {},
    siteUrl: media.siteUrl || null,
    progress: 0
  };
}

export async function resolveAnimeSeries(media, { anilistEnabled = true, seasonGroupingEnabled = true } = {}) {
  if (media.type === "TV" && media.primarySource === "tvmaze" && media.externalId && !media.seasonData?.length) {
    const hydrated = await fetchExternalMediaDetails(media);
    return {
      ...hydrated,
      seriesKey: `tvmaze:${hydrated.externalId}`,
      seriesRootId: hydrated.externalId,
      seriesTitle: hydrated.title?.english || hydrated.title?.romaji,
      seriesEpisodes: hydrated.seriesEpisodes || hydrated.episodes || null,
      seasonData: hydrated.seasonData || []
    };
  }
  if (media.type === "TV" && media.seasonData?.length) {
    return {
      ...media,
      seriesKey: `tv:${media.id}`,
      seriesRootId: media.id,
      seriesTitle: media.title?.english || media.title?.romaji,
      seriesEpisodes: media.seriesEpisodes || media.episodes || null,
      seasonData: media.seasonData
    };
  }
  if (!anilistEnabled || !seasonGroupingEnabled || !isSeasonFormat(media) || !media.id) {
    return {
      ...media,
      seriesKey: `${media.primarySource || "anilist"}:${media.id}`,
      seriesEpisodes: media.episodes || null,
      seasonData: media.type === "ANIME" ? [seasonRecord(media)] : []
    };
  }
  const queue = [media];
  const found = new Map([[Number(media.id), media]]);
  const visited = new Set();
  while (queue.length && visited.size < 12) {
    const current = queue.shift();
    const currentId = Number(current.id);
    if (!currentId || visited.has(currentId)) continue;
    visited.add(currentId);
    let edges = [];
    try {
      edges = await fetchAnimeRelations(currentId);
    } catch {
      continue;
    }
    for (const edge of edges) {
      if (!["PREQUEL", "SEQUEL"].includes(edge.relationType)) continue;
      const related = edge.node;
      if (!isSeasonFormat(related) || found.has(Number(related.id))) continue;
      found.set(Number(related.id), related);
      queue.push(related);
    }
  }
  const seasons = [...found.values()].sort(
    (a, b) => (a.seasonYear || 9999) - (b.seasonYear || 9999) || Number(a.id) - Number(b.id)
  );
  const canonical = seasons[0] || media;
  const seasonData = seasons.map(seasonRecord);
  const knownTotals = seasonData.reduce((sum, season) => sum + (Number(season.episodes) || 0), 0);
  return {
    ...canonical,
    seriesKey: `anilist-series:${canonical.id}`,
    seriesRootId: Number(canonical.id),
    seriesTitle: canonical.title?.english || canonical.title?.romaji || canonical.title?.native,
    seriesEpisodes: knownTotals || null,
    seasonData
  };
}

const STUDIO_QUERY = `
query ($id: Int!) {
  Studio(id: $id) {
    id name isAnimationStudio favourites siteUrl
    media(page: 1, perPage: 18, sort: POPULARITY_DESC) {
      nodes {
        id type format seasonYear averageScore
        title { english romaji native }
        coverImage { extraLarge large }
      }
    }
  }
}
`;

const studioCache = new Map();
export async function fetchStudioDetails(id) {
  if (studioCache.has(Number(id))) return studioCache.get(Number(id));
  const response = await fetch(ANILIST_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: STUDIO_QUERY, variables: { id: Number(id) } })
  });
  if (!response.ok) throw new Error("Unable to load studio information right now.");
  const payload = await response.json();
  if (payload.errors?.length) throw new Error(payload.errors[0].message || "Studio lookup failed.");
  const studio = payload.data?.Studio;
  if (!studio) throw new Error("Studio information could not be found.");
  studioCache.set(Number(id), studio);
  return studio;
}
