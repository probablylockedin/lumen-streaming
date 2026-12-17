import React, { useState } from "react";
import { BookOpen, Check, Compass, Film, Layers, Plus, Tv, X } from "lucide-react";
import { MEDIA_TYPES, getMediaMeta } from "../lib/mediaTypes.js";

const STATUS_OPTIONS = [
  { value: "PLANNING", label: "Planning" },
  { value: "CURRENT", label: "In progress" },
  { value: "COMPLETED", label: "Completed" },
  { value: "PAUSED", label: "Paused" },
  { value: "DROPPED", label: "Dropped" }
];

export function CustomMediaModal({ defaultType = "TV", onClose, onSave }) {
  const [type, setType] = useState(defaultType);
  const [title, setTitle] = useState("");
  const [creator, setCreator] = useState("");
  const [format, setFormat] = useState(getMediaMeta(defaultType).formats[0] || "");
  const [year, setYear] = useState("");
  const [total, setTotal] = useState("");
  const [status, setStatus] = useState("PLANNING");
  const [progress, setProgress] = useState("0");
  const [score, setScore] = useState("");
  const [genres, setGenres] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const meta = getMediaMeta(type);

  function handleTypeChange(nextType) {
    setType(nextType);
    const nextMeta = getMediaMeta(nextType);
    setFormat(nextMeta.formats[0] || "");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    const totalNum = total ? Math.max(1, Number(total)) : null;
    const progressNum =
      status === "COMPLETED" && totalNum ? totalNum : Math.max(0, Number(progress) || 0);
    const customId = `custom-${type.toLowerCase()}-${Date.now()}`;
    const media = {
      id: customId,
      type,
      format: format || meta.formats[0],
      seasonYear: year ? Number(year) : null,
      creator: creator.trim() || null,
      title: {
        english: title.trim(),
        romaji: title.trim(),
        native: creator.trim() || null
      },
      coverImage: coverUrl.trim()
        ? { extraLarge: coverUrl.trim(), large: coverUrl.trim(), medium: coverUrl.trim() }
        : null,
      description: description.trim() || null,
      genres: genres
        .split(",")
        .map((g) => g.trim())
        .filter(Boolean),
      episodes: type === "ANIME" || type === "TV" ? totalNum : null,
      seriesEpisodes: type === "ANIME" || type === "TV" ? totalNum : null,
      chapters: type === "MANGA" ? totalNum : null,
      pages: type === "BOOK" ? totalNum : null,
      duration: type === "MOVIE" ? totalNum : null,
      score: score ? Number(score) : null,
      primarySource: "custom",
      isCustom: true,
      monogram: title.trim().slice(0, 2).toUpperCase()
    };
    try {
      await onSave(media, status, progressNum);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form className="glass-modal custom-media-modal" onSubmit={handleSubmit}>
        <div className="modal-header-row">
          <div>
            <h2>Add custom title</h2>
            <p>Log any entry manually into your personal library.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <label className="field-label">Medium</label>
        <div className="segmented-tabs custom-type-grid" role="radiogroup" aria-label="Media type">
          {MEDIA_TYPES.map((item) => (
            <button
              type="button"
              key={item.value}
              className={type === item.value ? "active" : ""}
              onClick={() => handleTypeChange(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <label className="field-label" htmlFor="custom-title">
          Title
        </label>
        <input
          id="custom-title"
          className="glass-input"
          required
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={`e.g. ${
            type === "BOOK"
              ? "The Name of the Wind"
              : type === "MOVIE"
                ? "Interstellar"
                : type === "TV"
                  ? "Severance"
                  : "Frieren: Beyond Journey's End"
          }`}
        />

        <div className="custom-field-row">
          <div>
            <label className="field-label" htmlFor="custom-creator">
              {type === "BOOK" ? "Author" : type === "MOVIE" ? "Director" : "Creator / Studio"}
            </label>
            <input
              id="custom-creator"
              className="glass-input"
              value={creator}
              onChange={(e) => setCreator(e.target.value)}
              placeholder={type === "BOOK" ? "Author name" : "Optional"}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="custom-year">
              Release year
            </label>
            <input
              id="custom-year"
              className="glass-input"
              type="number"
              min="1800"
              max={new Date().getFullYear() + 5}
              value={year}
              onChange={(e) => setYear(e.target.value)}
              placeholder="2025"
            />
          </div>
        </div>

        <div className="custom-field-row">
          <div>
            <label className="field-label" htmlFor="custom-format">
              Format
            </label>
            <select
              id="custom-format"
              className="glass-input"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
            >
              {meta.formats.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="custom-total">
              Total {meta.unit}
            </label>
            <input
              id="custom-total"
              className="glass-input"
              type="number"
              min="1"
              value={total}
              onChange={(e) => setTotal(e.target.value)}
              placeholder={type === "MOVIE" ? "120" : type === "BOOK" ? "350" : "12"}
            />
          </div>
        </div>

        <div className="custom-field-row three-up">
          <div>
            <label className="field-label" htmlFor="custom-status">
              Status
            </label>
            <select
              id="custom-status"
              className="glass-input"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.value === "CURRENT" ? meta.currentLabel : opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="custom-progress">
              Progress ({meta.unitShort})
            </label>
            <input
              id="custom-progress"
              className="glass-input"
              type="number"
              min="0"
              value={progress}
              onChange={(e) => setProgress(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="custom-score">
              Score
            </label>
            <select
              id="custom-score"
              className="glass-input"
              value={score}
              onChange={(e) => setScore(e.target.value)}
            >
              <option value="">—</option>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n} / 10
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="field-label" htmlFor="custom-genres">
          Genres (comma separated)
        </label>
        <input
          id="custom-genres"
          className="glass-input"
          value={genres}
          onChange={(e) => setGenres(e.target.value)}
          placeholder="Sci-Fi, Drama, Mystery"
        />

        <label className="field-label" htmlFor="custom-cover">
          Cover artwork URL
        </label>
        <input
          id="custom-cover"
          className="glass-input"
          type="url"
          value={coverUrl}
          onChange={(e) => setCoverUrl(e.target.value)}
          placeholder="https://..."
        />

        <label className="field-label" htmlFor="custom-synopsis">
          Notes or synopsis
        </label>
        <textarea
          id="custom-synopsis"
          className="glass-input glass-textarea"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Optional notes..."
        />

        <div className="modal-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={!title.trim() || saving}>
            <Plus size={15} />
            {saving ? "Saving…" : "Save to library"}
          </button>
        </div>
      </form>
    </div>
  );
}

const CATALOG_PROVIDERS = [
  {
    id: "anilist",
    name: "AniList GraphQL",
    scope: "Anime & Manga",
    status: "Live",
    description: "Live search, trending feeds, studio catalogs, season grouping, characters, and staff credits.",
    targetType: "ANIME",
    icon: Compass
  },
  {
    id: "tvmaze",
    name: "TVMaze API",
    scope: "TV Shows",
    status: "Live",
    description: "Live TV search, series posters, episode/season breakdown, and full cast credits.",
    targetType: "TV",
    icon: Tv
  },
  {
    id: "itunes",
    name: "Apple Movies (iTunes)",
    scope: "Movies",
    status: "Live",
    description: "Live box-office charts, theatrical search, posters, runtime, directors, and ratings.",
    targetType: "MOVIE",
    icon: Film
  },
  {
    id: "openlibrary",
    name: "Open Library",
    scope: "Books",
    status: "Live",
    description: "Live weekly trending books, author search, cover artwork, page counts, and synopses.",
    targetType: "BOOK",
    icon: BookOpen
  },
  {
    id: "supplemental",
    name: "Kitsu & Shikimori",
    scope: "Supplemental Anime/Manga",
    status: "Live",
    description: "Cross-source descriptions, ratings, and character rosters merged into Anime & Manga profiles.",
    targetType: "ANIME",
    icon: Layers
  }
];

export function IntegrationsModal({ activeMediaType, onSelectMediaType, onOpenCustomAdd, onClose }) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="glass-modal integrations-modal">
        <div className="modal-header-row">
          <div>
            <h2>Connected catalog APIs</h2>
            <p>Every medium is backed by a live public API with instant library tracking.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="provider-list">
          {CATALOG_PROVIDERS.map((provider) => {
            const Icon = provider.icon;
            return (
              <div
                key={provider.id}
                className={`provider-row ${activeMediaType === provider.targetType ? "is-current" : ""}`}
              >
                <div className="provider-row-icon">
                  <Icon size={17} />
                </div>
                <div className="provider-row-copy">
                  <div className="provider-row-top">
                    <strong>{provider.name}</strong>
                    <span className="provider-status connected">
                      <Check size={12} />
                      {provider.status}
                    </span>
                  </div>
                  <div className="provider-row-meta">{provider.scope}</div>
                  <p>{provider.description}</p>
                </div>
                <button
                  type="button"
                  className="btn-ghost provider-browse-btn"
                  onClick={() => {
                    onSelectMediaType(provider.targetType);
                    onClose();
                  }}
                >
                  Browse
                </button>
              </div>
            );
          })}
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              onClose();
              onOpenCustomAdd();
            }}
          >
            <Plus size={15} /> Add custom title
          </button>
          <button type="button" className="btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </section>
    </div>
  );
}
