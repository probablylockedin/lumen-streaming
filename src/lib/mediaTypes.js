export const MEDIA_TYPES = [
  {
    value: "ANIME",
    label: "Anime",
    singular: "Anime",
    unit: "episodes",
    unitShort: "eps",
    currentLabel: "Watching",
    sourceLabel: "AniList",
    sourceStatus: "Live",
    formats: ["TV", "TV_SHORT", "MOVIE", "OVA", "ONA", "SPECIAL"],
    genres: [
      "Action",
      "Adventure",
      "Comedy",
      "Drama",
      "Fantasy",
      "Horror",
      "Mystery",
      "Romance",
      "Sci-Fi",
      "Slice of Life",
      "Sports",
      "Supernatural",
      "Thriller"
    ],
    accentTone: "slate"
  },
  {
    value: "MANGA",
    label: "Manga",
    singular: "Manga",
    unit: "chapters",
    unitShort: "chs",
    currentLabel: "Reading",
    sourceLabel: "AniList",
    sourceStatus: "Live",
    formats: ["MANGA", "NOVEL", "ONE_SHOT"],
    genres: [
      "Action",
      "Adventure",
      "Comedy",
      "Drama",
      "Fantasy",
      "Horror",
      "Mystery",
      "Romance",
      "Sci-Fi",
      "Slice of Life",
      "Sports",
      "Supernatural",
      "Thriller"
    ],
    accentTone: "slate"
  },
  {
    value: "TV",
    label: "TV Shows",
    singular: "TV Show",
    unit: "episodes",
    unitShort: "eps",
    currentLabel: "Watching",
    sourceLabel: "TVMaze",
    sourceStatus: "Live",
    formats: ["Scripted", "Animation", "Documentary", "Reality", "Miniseries"],
    genres: [
      "Action",
      "Adventure",
      "Anime",
      "Comedy",
      "Crime",
      "Drama",
      "Fantasy",
      "Horror",
      "Mystery",
      "Romance",
      "Science-Fiction",
      "Thriller"
    ],
    accentTone: "indigo"
  },
  {
    value: "MOVIE",
    label: "Movies",
    singular: "Movie",
    unit: "minutes",
    unitShort: "min",
    currentLabel: "Watching",
    sourceLabel: "Apple Movies",
    sourceStatus: "Live",
    formats: ["FEATURE", "ANIMATED", "DOCUMENTARY"],
    genres: [
      "Action & Adventure",
      "Animation",
      "Comedy",
      "Crime",
      "Documentary",
      "Drama",
      "Family",
      "Fantasy",
      "Horror",
      "Mystery",
      "Romance",
      "Sci-Fi & Fantasy",
      "Thriller"
    ],
    accentTone: "amber"
  },
  {
    value: "BOOK",
    label: "Books",
    singular: "Book",
    unit: "pages",
    unitShort: "pgs",
    currentLabel: "Reading",
    sourceLabel: "Open Library",
    sourceStatus: "Live",
    formats: ["NOVEL", "NON_FICTION", "CLASSIC"],
    genres: [
      "Fantasy",
      "Science Fiction",
      "Fiction",
      "Mystery",
      "Thriller",
      "History",
      "Philosophy",
      "Biography",
      "Classic",
      "Non-Fiction",
      "Psychology"
    ],
    accentTone: "emerald"
  },
  {
    value: "GAME",
    label: "Games",
    singular: "Game",
    unit: "hours played",
    unitShort: "hrs",
    currentLabel: "Playing",
    sourceLabel: "IGDB",
    sourceStatus: "Live",
    formats: [],
    genres: [],
    accentTone: "indigo"
  },
];

export const MEDIA_TYPE_MAP = Object.fromEntries(MEDIA_TYPES.map((item) => [item.value, item]));

export function getMediaMeta(type) {
  return MEDIA_TYPE_MAP[type] || MEDIA_TYPE_MAP.ANIME;
}

export function getMediaProgressTotal(media) {
  if (!media) return null;
  if (media.type === "MANGA") return media.chapters || null;
  if (media.type === "BOOK") return media.pages || media.chapters || null;
  if (media.type === "MOVIE") return media.duration || null;
  return media.seriesEpisodes || media.episodes || null;
}

export function getMediaProgressUnit(media, short = false) {
  const meta = getMediaMeta(media?.type);
  return short ? meta.unitShort : meta.unit;
}

export function getStatusLabel(status, mediaType) {
  if (status === "CURRENT") return getMediaMeta(mediaType).currentLabel;
  const labels = {
    PLANNING: "Planning",
    COMPLETED: "Completed",
    PAUSED: "Paused",
    DROPPED: "Dropped"
  };
  return labels[status] || status;
}

export function getMediaDisplayTitle(media) {
  if (!media) return "Untitled";
  if (typeof media.title === "string") return media.title;
  return media.title?.english || media.title?.romaji || media.title?.native || "Untitled";
}

export function getMediaCreator(media) {
  if (!media) return "";
  return media.creator || media.studios?.nodes?.[0]?.name || "";
}
