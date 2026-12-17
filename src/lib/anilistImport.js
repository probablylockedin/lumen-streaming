const ANILIST_ENDPOINT = "https://graphql.anilist.co";

const LIST_QUERY = `
  query ($userName: String!, $type: MediaType!, $chunk: Int!) {
    MediaListCollection(userName: $userName, type: $type, chunk: $chunk, perChunk: 500) {
      hasNextChunk
      lists {
        name
        isCustomList
        status
        entries {
          id
          status
          score(format: POINT_10)
          progress
          progressVolumes
          repeat
          notes
          startedAt { year month day }
          completedAt { year month day }
          media {
            id
            idMal
            type
            format
            episodes
            chapters
            volumes
            seasonYear
            averageScore
            title { english romaji native userPreferred }
            coverImage { extraLarge large medium }
            bannerImage
            description(asHtml: false)
            genres
            siteUrl
          }
        }
      }
    }
  }
`;

function mapStatus(value) {
  const status = String(value || "PLANNING").toUpperCase();
  if (status === "REPEATING") return "CURRENT";
  return ["PLANNING", "CURRENT", "COMPLETED", "PAUSED", "DROPPED"].includes(status)
    ? status
    : "PLANNING";
}

function normalizeAniListEntry(entry, forcedType) {
  const listEntry = entry?.listEntry || entry?.list_entry || entry?.entry || {};
  const mergedEntry = Object.keys(listEntry).length ? { ...listEntry, ...entry } : entry;
  const media = mergedEntry?.media || mergedEntry?.node || mergedEntry;
  if (!media || typeof media !== "object") return null;
  const rawType = String(media.type || mergedEntry.mediaType || forcedType || "").toUpperCase();
  const type = rawType === "ANIME" || rawType === "MANGA" ? rawType : null;
  const id = media.id ?? media.anilistId ?? media.anilist_id ?? mergedEntry.anilistId ?? mergedEntry.anilist_id;
  const titleValue =
    media.title?.english ||
    media.title?.userPreferred ||
    media.title?.romaji ||
    media.title ||
    media.name ||
    entry.title ||
    entry.name;
  if (!type || id == null || !titleValue) return null;

  const title = typeof titleValue === "string"
    ? { english: titleValue, romaji: titleValue, native: media.title?.native || null }
    : {
        english: titleValue.english || titleValue.userPreferred || titleValue.romaji || "",
        romaji: titleValue.romaji || titleValue.userPreferred || titleValue.english || "",
        native: titleValue.native || null
      };
  const listStatus = mergedEntry.status || mergedEntry.listStatus || mergedEntry.list_status;
  const progress = Number(mergedEntry.progress ?? mergedEntry.watchedEpisodes ?? mergedEntry.readChapters ?? 0) || 0;
  const scoreRaw = Number(mergedEntry.score ?? mergedEntry.userScore ?? mergedEntry.user_score ?? 0);
  const score = scoreRaw > 10 ? scoreRaw / 10 : scoreRaw;
  const episodes = media.episodes ?? mergedEntry.episodes ?? mergedEntry.totalEpisodes ?? null;
  const chapters = media.chapters ?? mergedEntry.chapters ?? mergedEntry.totalChapters ?? null;
  const cover = media.coverImage?.extraLarge || media.coverImage?.large ||
    media.coverImage?.medium || media.coverImage || mergedEntry.coverImage || mergedEntry.cover || mergedEntry.image || null;

  return {
    id: Number.isFinite(Number(id)) ? Number(id) : id,
    anilistId: Number.isFinite(Number(id)) ? Number(id) : id,
    idMal: media.idMal || mergedEntry.idMal || mergedEntry.malId || null,
    primarySource: "anilist",
    type,
    format: media.format || mergedEntry.format || null,
    seasonYear: media.seasonYear || mergedEntry.seasonYear || mergedEntry.year || null,
    title,
    coverImage: cover ? (typeof cover === "string"
      ? { extraLarge: cover, large: cover, medium: cover }
      : cover) : null,
    bannerImage: media.bannerImage || entry.bannerImage || null,
    description: media.description || mergedEntry.description || null,
    genres: media.genres || mergedEntry.genres || [],
    episodes: type === "ANIME" ? episodes : null,
    seriesEpisodes: type === "ANIME" ? episodes : null,
    chapters: type === "MANGA" ? chapters : null,
    volumes: media.volumes || null,
    averageScore: media.averageScore || null,
    siteUrl: media.siteUrl || `https://anilist.co/${type.toLowerCase()}/${id}`,
    status: mapStatus(listStatus),
    progress,
    score: score > 0 ? Math.min(10, score) : null,
    importedNotes: mergedEntry.notes || null,
    importedRepeat: mergedEntry.repeat || 0,
    importedProgressVolumes: mergedEntry.progressVolumes || 0
  };
}

async function requestAniList(query, variables) {
  const response = await fetch(ANILIST_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.errors?.length) {
    const message = payload.errors?.[0]?.message || `AniList returned HTTP ${response.status}.`;
    throw new Error(message);
  }
  return payload.data;
}

export async function fetchAniListUserLibrary(username, onProgress) {
  const cleanUsername = String(username || "").trim();
  if (!cleanUsername) throw new Error("Enter an AniList username.");
  const collected = [];
  for (const type of ["ANIME", "MANGA"]) {
    let chunk = 1;
    let hasNext = true;
    while (hasNext) {
      onProgress?.(`Fetching ${type.toLowerCase()} · batch ${chunk}…`);
      const data = await requestAniList(LIST_QUERY, {
        userName: cleanUsername,
        type,
        chunk
      });
      const collection = data?.MediaListCollection;
      if (!collection) throw new Error("That AniList user could not be found, or their list is private.");
      for (const group of collection.lists || []) {
        for (const entry of group.entries || []) {
          const normalized = normalizeAniListEntry(entry, type);
          if (normalized) collected.push(normalized);
        }
      }
      hasNext = Boolean(collection.hasNextChunk);
      chunk += 1;
      if (chunk > 100) throw new Error("AniList returned an unexpectedly large list. Please try the export-file method.");
    }
  }
  return dedupeEntries(collected);
}

function dedupeEntries(entries) {
  const seen = new Set();
  return entries.filter((entry) => {
    const key = `${entry.type}:${entry.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"' && quoted && text[i + 1] === '"') { cell += '"'; i += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell); cell = "";
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
    } else cell += char;
  }
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  if (rows.length < 2) throw new Error("The CSV file does not contain any list entries.");
  const headers = rows.shift().map((value) => value.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  return rows.map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])));
}

function collectJsonEntries(value, output = [], forcedType = null, depth = 0) {
  if (!value || typeof value !== "object" || depth > 12) return output;
  if (Array.isArray(value)) {
    for (const item of value) collectJsonEntries(item, output, forcedType, depth + 1);
    return output;
  }
  const direct = normalizeAniListEntry(value, forcedType);
  if (direct) output.push(direct);

  for (const [key, child] of Object.entries(value)) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z]/g, "");
    const childType = normalizedKey.includes("manga") ? "MANGA"
      : normalizedKey.includes("anime") ? "ANIME" : forcedType;
    if (["lists", "entries", "medialist", "animelist", "mangalist", "anime", "manga", "data", "media"].includes(normalizedKey) ||
        Array.isArray(child) || (child && typeof child === "object" && !direct)) {
      collectJsonEntries(child, output, childType, depth + 1);
    }
  }
  return output;
}

export async function parseAniListExportFile(file) {
  if (!file) throw new Error("Choose an AniList export file.");
  if (file.size > 20 * 1024 * 1024) throw new Error("Please choose a file smaller than 20 MB.");
  const content = await file.text();
  let entries = [];
  const extension = file.name.toLowerCase().split(".").pop();
  if (extension === "csv" || file.type.includes("csv")) {
    entries = parseCsv(content).map((row) => {
      const typeValue = String(row.type || row.media_type || row.medium || "").toUpperCase();
      const type = typeValue.includes("MANGA") ? "MANGA" : typeValue.includes("ANIME") ? "ANIME" : null;
      const id = row.anilist_id || row.anilistid || row.media_id || row.id;
      const title = row.title_english || row.english_title || row.title || row.name || row.title_romaji || row.romaji;
      if (!type || !id || !title) return null;
      return normalizeAniListEntry({
        id,
        type,
        title: { english: row.title_english || row.english_title || title, romaji: row.title_romaji || row.romaji || title, native: row.title_native || "" },
        format: row.format,
        seasonYear: row.season_year || row.year,
        coverImage: row.cover_image || row.cover || row.image,
        episodes: row.episodes,
        chapters: row.chapters,
        status: row.status,
        progress: row.progress || row.watched_episodes || row.read_chapters,
        score: row.score
      }, type);
    }).filter(Boolean);
  } else if (extension === "json" || file.type.includes("json") || content.trim().startsWith("{") || content.trim().startsWith("[")) {
    let parsed;
    try { parsed = JSON.parse(content); }
    catch { throw new Error("This JSON file could not be read. Make sure it is a valid AniList export."); }
    entries = collectJsonEntries(parsed);
  } else {
    throw new Error("Use an AniList JSON or CSV export file.");
  }
  entries = dedupeEntries(entries);
  if (!entries.length) {
    throw new Error("No importable anime or manga entries were found. Try an AniList JSON/CSV list export that includes titles and AniList IDs.");
  }
  return entries;
}

export function splitImportEntries(entries, existingIds) {
  const existing = new Set(existingIds || []);
  const unique = dedupeEntries(entries);
  const ready = [];
  const duplicates = [];
  for (const entry of unique) {
    const key = `anilist:${entry.id}`;
    if (existing.has(key) || existing.has(String(entry.id)) || existing.has(entry.id)) duplicates.push(entry);
    else ready.push(entry);
  }
  return { ready, duplicates };
}
