/**
 * Starter placeholder catalog for TV Shows, Movies, and Books.
 * Replace or extend queryPlaceholderCatalog() with real TMDB / Open Library / Hardcover
 * API calls when ready to populate live external metadata.
 */

const PLACEHOLDER_CATALOG = {
  TV: [
    {
      id: "tv-severance",
      type: "TV",
      format: "SERIES",
      status: "RELEASING",
      episodes: 19,
      seasonYear: 2022,
      averageScore: 87,
      genres: ["Sci-Fi", "Thriller", "Mystery", "Drama"],
      creator: "Dan Erickson · Apple TV+",
      title: { english: "Severance", romaji: "Severance", native: "2 Seasons · 19 Episodes" },
      description: "Mark leads a team of office workers whose memories have been surgically divided between their work and personal lives. When a mysterious colleague appears outside of work, it begins a journey to discover the truth about their jobs.",
      coverPalette: ["#142134", "#223856"],
      monogram: "SV",
      primarySource: "placeholder-tmdb",
      seasonData: [
        { id: "tv-severance-s1", title: { english: "Season 1" }, format: "SERIES", seasonYear: 2022, episodes: 9, progress: 0 },
        { id: "tv-severance-s2", title: { english: "Season 2" }, format: "SERIES", seasonYear: 2025, episodes: 10, progress: 0 }
      ],
      seriesEpisodes: 19
    },
    {
      id: "tv-andor",
      type: "TV",
      format: "SERIES",
      status: "RELEASING",
      episodes: 24,
      seasonYear: 2022,
      averageScore: 86,
      genres: ["Sci-Fi", "Action", "Drama", "Thriller"],
      creator: "Tony Gilroy · Lucasfilm",
      title: { english: "Andor", romaji: "Andor", native: "2 Seasons · 24 Episodes" },
      description: "In an era filled with danger, deception and intrigue, Cassian Andor embarks on a path that is destined to turn him into a rebel hero against the expanding Galactic Empire.",
      coverPalette: ["#1a1d2b", "#2f334b"],
      monogram: "AN",
      primarySource: "placeholder-tmdb",
      seasonData: [
        { id: "tv-andor-s1", title: { english: "Season 1" }, format: "SERIES", seasonYear: 2022, episodes: 12, progress: 0 },
        { id: "tv-andor-s2", title: { english: "Season 2" }, format: "SERIES", seasonYear: 2025, episodes: 12, progress: 0 }
      ],
      seriesEpisodes: 24
    },
    {
      id: "tv-shogun",
      type: "TV",
      format: "MINISERIES",
      status: "FINISHED",
      episodes: 10,
      seasonYear: 2024,
      averageScore: 88,
      genres: ["Drama", "Action", "Mystery"],
      creator: "Rachel Kondo & Justin Marks · FX",
      title: { english: "Shogun", romaji: "Shogun", native: "将軍" },
      description: "In Japan in the year 1600, at the dawn of a century-defining civil war, Lord Yoshii Toranaga fights for his life as his enemies on the Council of Regents unite against him.",
      coverPalette: ["#211b24", "#3d2f3b"],
      monogram: "SH",
      primarySource: "placeholder-tmdb"
    },
    {
      id: "tv-chernobyl",
      type: "TV",
      format: "MINISERIES",
      status: "FINISHED",
      episodes: 5,
      seasonYear: 2019,
      averageScore: 92,
      genres: ["Drama", "Mystery", "Thriller"],
      creator: "Craig Mazin · HBO",
      title: { english: "Chernobyl", romaji: "Chernobyl", native: "5-Part Limited Series" },
      description: "The true story of one of the worst man-made catastrophes in history, and of the sacrifices made to save Europe from unimaginable disaster in April 1986.",
      coverPalette: ["#141c24", "#273742"],
      monogram: "CH",
      primarySource: "placeholder-tmdb"
    },
    {
      id: "tv-dark",
      type: "TV",
      format: "SERIES",
      status: "FINISHED",
      episodes: 26,
      seasonYear: 2017,
      averageScore: 89,
      genres: ["Sci-Fi", "Mystery", "Thriller", "Drama"],
      creator: "Baran bo Odar & Jantje Friese",
      title: { english: "Dark", romaji: "Dark", native: "3 Cycles · 26 Episodes" },
      description: "A missing child sets four families on a frantic hunt for answers as they unearth a mind-bending mystery that spans three generations in the small German town of Winden.",
      coverPalette: ["#111722", "#222e42"],
      monogram: "DK",
      primarySource: "placeholder-tmdb",
      seasonData: [
        { id: "tv-dark-s1", title: { english: "Cycle 1" }, format: "SERIES", seasonYear: 2017, episodes: 10, progress: 0 },
        { id: "tv-dark-s2", title: { english: "Cycle 2" }, format: "SERIES", seasonYear: 2019, episodes: 8, progress: 0 },
        { id: "tv-dark-s3", title: { english: "Cycle 3" }, format: "SERIES", seasonYear: 2020, episodes: 8, progress: 0 }
      ],
      seriesEpisodes: 26
    },
    {
      id: "tv-true-detective",
      type: "TV",
      format: "ANTHOLOGY",
      status: "RELEASING",
      episodes: 30,
      seasonYear: 2014,
      averageScore: 86,
      genres: ["Crime", "Drama", "Mystery", "Thriller"],
      creator: "Nic Pizzolatto · HBO",
      title: { english: "True Detective", romaji: "True Detective", native: "Anthology Series" },
      description: "Seasonal anthology series in which police investigations unearth the personal and professional secrets of those involved, both within and outside the law.",
      coverPalette: ["#181f28", "#2d3b4b"],
      monogram: "TD",
      primarySource: "placeholder-tmdb"
    }
  ],
  MOVIE: [
    {
      id: "movie-dune-two",
      type: "MOVIE",
      format: "FEATURE",
      status: "RELEASED",
      duration: 166,
      seasonYear: 2024,
      averageScore: 88,
      genres: ["Sci-Fi", "Adventure", "Drama"],
      creator: "Directed by Denis Villeneuve",
      title: { english: "Dune: Part Two", romaji: "Dune: Part Two", native: "166 min · Feature Film" },
      description: "Follow the mythic journey of Paul Atreides as he unites with Chani and the Fremen while on a path of revenge against the conspirators who destroyed his family.",
      coverPalette: ["#221c18", "#47372a"],
      monogram: "D2",
      primarySource: "placeholder-tmdb"
    },
    {
      id: "movie-blade-runner-2049",
      type: "MOVIE",
      format: "FEATURE",
      status: "RELEASED",
      duration: 164,
      seasonYear: 2017,
      averageScore: 87,
      genres: ["Sci-Fi", "Mystery", "Drama", "Thriller"],
      creator: "Directed by Denis Villeneuve",
      title: { english: "Blade Runner 2049", romaji: "Blade Runner 2049", native: "164 min · Feature Film" },
      description: "Young Blade Runner K's discovery of a long-buried secret leads him to track down former Blade Runner Rick Deckard, who's been missing for thirty years.",
      coverPalette: ["#151d2a", "#2b3e56"],
      monogram: "BR",
      primarySource: "placeholder-tmdb"
    },
    {
      id: "movie-parasite",
      type: "MOVIE",
      format: "FEATURE",
      status: "RELEASED",
      duration: 132,
      seasonYear: 2019,
      averageScore: 91,
      genres: ["Drama", "Thriller", "Comedy"],
      creator: "Directed by Bong Joon-ho",
      title: { english: "Parasite", romaji: "Gisaengchung", native: "기생충" },
      description: "All unemployed, Ki-taek's family takes peculiar interest in the wealthy and glamorous Parks for their livelihood until they get entangled in an unexpected incident.",
      coverPalette: ["#141b22", "#263643"],
      monogram: "PR",
      primarySource: "placeholder-tmdb"
    },
    {
      id: "movie-arrival",
      type: "MOVIE",
      format: "FEATURE",
      status: "RELEASED",
      duration: 116,
      seasonYear: 2016,
      averageScore: 86,
      genres: ["Sci-Fi", "Drama", "Mystery"],
      creator: "Directed by Denis Villeneuve",
      title: { english: "Arrival", romaji: "Arrival", native: "116 min · Feature Film" },
      description: "Taking place after alien crafts land around the world, an expert linguist is recruited by the military to determine whether they come in peace or are a threat.",
      coverPalette: ["#161e29", "#2c3c4f"],
      monogram: "AR",
      primarySource: "placeholder-tmdb"
    },
    {
      id: "movie-spider-verse",
      type: "MOVIE",
      format: "ANIMATED",
      status: "RELEASED",
      duration: 140,
      seasonYear: 2023,
      averageScore: 89,
      genres: ["Animation", "Action", "Adventure", "Sci-Fi"],
      creator: "Joaquim Dos Santos, Kemp Powers, Justin K. Thompson",
      title: { english: "Spider-Man: Across the Spider-Verse", romaji: "Across the Spider-Verse", native: "140 min · Animated" },
      description: "Miles Morales catapults across the Multiverse, where he encounters a team of Spider-People charged with protecting its very existence.",
      coverPalette: ["#1f1727", "#3d294a"],
      monogram: "SV",
      primarySource: "placeholder-tmdb"
    },
    {
      id: "movie-oppenheimer",
      type: "MOVIE",
      format: "FEATURE",
      status: "RELEASED",
      duration: 180,
      seasonYear: 2023,
      averageScore: 86,
      genres: ["Drama", "Thriller"],
      creator: "Directed by Christopher Nolan",
      title: { english: "Oppenheimer", romaji: "Oppenheimer", native: "180 min · Feature Film" },
      description: "The story of American scientist J. Robert Oppenheimer and his role in the development of the atomic bomb during World War II.",
      coverPalette: ["#221a1a", "#43312b"],
      monogram: "OP",
      primarySource: "placeholder-tmdb"
    }
  ],
  BOOK: [
    {
      id: "book-dune",
      type: "BOOK",
      format: "NOVEL",
      status: "PUBLISHED",
      pages: 688,
      chapters: 48,
      seasonYear: 1965,
      averageScore: 90,
      genres: ["Sci-Fi", "Fantasy", "Classic"],
      creator: "Frank Herbert",
      title: { english: "Dune", romaji: "Dune", native: "688 pages · Hardcover / Paperback" },
      description: "Set on the desert planet Arrakis, Dune tells the story of young Paul Atreides, whose noble family accepts stewardship of the universe's only source of the spice melange.",
      coverPalette: ["#231e19", "#473b2f"],
      monogram: "DN",
      primarySource: "placeholder-openlibrary"
    },
    {
      id: "book-piranesi",
      type: "BOOK",
      format: "NOVEL",
      status: "PUBLISHED",
      pages: 272,
      chapters: 35,
      seasonYear: 2020,
      averageScore: 88,
      genres: ["Fantasy", "Mystery", "Literary"],
      creator: "Susanna Clarke",
      title: { english: "Piranesi", romaji: "Piranesi", native: "272 pages · Novel" },
      description: "Piranesi's house is no ordinary building: its rooms are infinite, its corridors endless, its walls are lined with thousands upon thousands of statues, each one different from all the others.",
      coverPalette: ["#141e2b", "#263b52"],
      monogram: "PI",
      primarySource: "placeholder-openlibrary"
    },
    {
      id: "book-left-hand-of-darkness",
      type: "BOOK",
      format: "NOVEL",
      status: "PUBLISHED",
      pages: 304,
      chapters: 20,
      seasonYear: 1969,
      averageScore: 87,
      genres: ["Sci-Fi", "Classic", "Literary"],
      creator: "Ursula K. Le Guin",
      title: { english: "The Left Hand of Darkness", romaji: "The Left Hand of Darkness", native: "304 pages · Hainish Cycle" },
      description: "A lone human emissary is sent to Winter, an icy alien world where the inhabitants have no fixed gender, in hopes of forging an interstellar alliance.",
      coverPalette: ["#15202e", "#2b425c"],
      monogram: "LH",
      primarySource: "placeholder-openlibrary"
    },
    {
      id: "book-project-hail-mary",
      type: "BOOK",
      format: "NOVEL",
      status: "PUBLISHED",
      pages: 496,
      chapters: 30,
      seasonYear: 2021,
      averageScore: 91,
      genres: ["Sci-Fi", "Thriller"],
      creator: "Andy Weir",
      title: { english: "Project Hail Mary", romaji: "Project Hail Mary", native: "496 pages · Novel" },
      description: "Ryland Grace is the sole survivor on a desperate, last-chance mission—and if he fails, humanity and the Earth itself will perish.",
      coverPalette: ["#141b28", "#27354b"],
      monogram: "HM",
      primarySource: "placeholder-openlibrary"
    },
    {
      id: "book-meditations",
      type: "BOOK",
      format: "NON_FICTION",
      status: "PUBLISHED",
      pages: 256,
      chapters: 12,
      seasonYear: 180,
      averageScore: 89,
      genres: ["Philosophy", "Classic", "Non-Fiction"],
      creator: "Marcus Aurelius (tr. Gregory Hays)",
      title: { english: "Meditations", romaji: "Ta eis heauton", native: "Τὰ εἰς ἑαυτόν" },
      description: "Private philosophical notes written by Roman Emperor Marcus Aurelius as a source for his own guidance and self-improvement in Stoic ethics.",
      coverPalette: ["#1b1e26", "#313746"],
      monogram: "MD",
      primarySource: "placeholder-openlibrary"
    },
    {
      id: "book-way-of-kings",
      type: "BOOK",
      format: "NOVEL",
      status: "PUBLISHED",
      pages: 1007,
      chapters: 75,
      seasonYear: 2010,
      averageScore: 92,
      genres: ["Fantasy", "Contemporary"],
      creator: "Brandon Sanderson",
      title: { english: "The Way of Kings", romaji: "The Stormlight Archive #1", native: "1,007 pages · Epic Fantasy" },
      description: "On the storm-swept world of Roshar, an ancient war returns as soldiers, scholars, and lighteyes confront broken oaths and forgotten magic.",
      coverPalette: ["#142030", "#274162"],
      monogram: "WK",
      primarySource: "placeholder-openlibrary"
    }
  ]
};

export function queryPlaceholderCatalog({ search = "", type = "TV", genres = [], year = null, format = null }) {
  const pool = PLACEHOLDER_CATALOG[type] || [];
  const q = search.trim().toLowerCase();
  const genreSet = new Set((genres || []).filter(Boolean));

  return pool
    .filter((item) => {
      if (q) {
        const hay = [item.title?.english, item.title?.romaji, item.title?.native, item.creator, ...(item.genres || [])]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (genreSet.size && !(item.genres || []).some((g) => genreSet.has(g))) return false;
      if (year && Number(item.seasonYear) !== Number(year)) return false;
      if (format && item.format !== format) return false;
      return true;
    })
    .map((item) => ({
      ...item,
      catalogId: `${item.primarySource}:${item.id}`,
      isPlaceholderCatalog: true,
      providerIds: { [item.primarySource]: item.id }
    }));
}
