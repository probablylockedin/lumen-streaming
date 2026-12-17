import React, { useMemo, useState } from "react";
import { Check, FileUp, Import, LoaderCircle, UserRound, X } from "lucide-react";
import { fetchAniListUserLibrary, parseAniListExportFile, splitImportEntries } from "../lib/anilistImport.js";

const titleOf = (entry) => entry.title?.english || entry.title?.romaji || entry.title?.native || "Untitled";
const countOf = (entries, type) => entries.filter((entry) => entry.type === type).length;

export default function AniListImportModal({ existingIds = [], onImport, onClose }) {
  const [method, setMethod] = useState("username");
  const [username, setUsername] = useState("");
  const [entries, setEntries] = useState([]);
  const [fileName, setFileName] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [error, setError] = useState("");
  const [resultMessage, setResultMessage] = useState("");

  const split = useMemo(() => splitImportEntries(entries, existingIds), [entries, existingIds]);
  const animeCount = countOf(entries, "ANIME");
  const mangaCount = countOf(entries, "MANGA");
  const readyAnime = countOf(split.ready, "ANIME");
  const readyManga = countOf(split.ready, "MANGA");

  async function loadByUsername(event) {
    event.preventDefault();
    if (!username.trim() || loading) return;
    setLoading(true);
    setError("");
    setResultMessage("");
    setEntries([]);
    try {
      const loaded = await fetchAniListUserLibrary(username, setProgressLabel);
      setEntries(loaded);
      if (!loaded.length) setError("No anime or manga entries were found on that public AniList profile.");
    } catch (err) {
      setError(err.message || "Could not read that AniList list.");
    } finally {
      setLoading(false);
      setProgressLabel("");
    }
  }

  async function loadFile(file) {
    if (!file || loading) return;
    setLoading(true);
    setError("");
    setResultMessage("");
    setEntries([]);
    setFileName(file.name);
    try {
      const loaded = await parseAniListExportFile(file);
      setEntries(loaded);
    } catch (err) {
      setError(err.message || "Could not read this export file.");
    } finally {
      setLoading(false);
    }
  }

  async function confirmImport() {
    if (!split.ready.length || saving) return;
    setSaving(true);
    setError("");
    try {
      const result = await onImport(split.ready);
      setResultMessage(result?.message || `Imported ${split.ready.length.toLocaleString()} titles successfully.`);
      setEntries([]);
    } catch (err) {
      setError(err.message || "The import could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !loading && !saving) onClose();
    }}>
      <section className="glass-modal anilist-import-modal">
        <div className="modal-header-row">
          <div>
            <h2>Import from AniList</h2>
            <p>Bring your anime and manga tracking history into LumenLists.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} disabled={loading || saving} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="segmented-tabs anilist-import-methods" role="tablist" aria-label="Import method">
          <button type="button" className={method === "username" ? "active" : ""} onClick={() => { setMethod("username"); setEntries([]); setError(""); setResultMessage(""); }}>
            <UserRound size={14} /> AniList username
          </button>
          <button type="button" className={method === "file" ? "active" : ""} onClick={() => { setMethod("file"); setEntries([]); setError(""); setResultMessage(""); }}>
            <FileUp size={14} /> Export file
          </button>
        </div>

        {method === "username" ? (
          <form className="anilist-import-source" onSubmit={loadByUsername}>
            <label className="field-label" htmlFor="anilist-import-username">AniList username</label>
            <div className="anilist-import-input-row">
              <input id="anilist-import-username" className="glass-input" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Enter your AniList username" autoComplete="off" />
              <button className="btn-primary" type="submit" disabled={!username.trim() || loading}>
                {loading ? <LoaderCircle className="admin-spin" size={15} /> : <UserRound size={15} />}
                {loading ? "Fetching…" : "Fetch list"}
              </button>
            </div>
            <p className="muted-copy">Your AniList profile and lists must be public. No AniList password or access token is needed.</p>
          </form>
        ) : (
          <div className="anilist-import-source">
            <label className="field-label" htmlFor="anilist-import-file">AniList export file</label>
            <label className="anilist-file-drop" htmlFor="anilist-import-file">
              <FileUp size={22} />
              <strong>{fileName || "Choose a JSON or CSV file"}</strong>
              <span>Up to 20 MB · Anime and manga lists</span>
              <input id="anilist-import-file" type="file" accept=".json,.csv,application/json,text/csv" onChange={(event) => loadFile(event.target.files?.[0])} disabled={loading} />
            </label>
            <p className="muted-copy">Supports AniList-style JSON backups and CSV exports containing AniList IDs, titles, statuses, progress, and scores.</p>
          </div>
        )}

        {loading && <div className="anilist-import-loading"><LoaderCircle className="admin-spin" size={17} /> {progressLabel || "Reading your export…"}</div>}
        {error && <div className="anilist-import-error">{error}</div>}
        {resultMessage && <div className="anilist-import-success"><Check size={15} /> {resultMessage}</div>}

        {!!entries.length && (
          <div className="anilist-import-review">
            <div className="anilist-import-review-head">
              <div>
                <strong>Review import</strong>
                <span>{entries.length.toLocaleString()} unique titles found</span>
              </div>
              <div className="anilist-import-counts">
                <span>{animeCount} anime</span>
                <span>{mangaCount} manga</span>
              </div>
            </div>
            <div className="anilist-import-summary">
              <div><strong>{split.ready.length.toLocaleString()}</strong><span>Ready to import</span></div>
              <div><strong>{split.duplicates.length.toLocaleString()}</strong><span>Already in library</span></div>
            </div>
            {split.duplicates.length > 0 && <p className="muted-copy">Existing titles will be skipped. Your current library entries will not be overwritten.</p>}
            <div className="anilist-import-preview">
              {entries.slice(0, 7).map((entry) => (
                <div className="anilist-import-preview-row" key={`${entry.type}:${entry.id}`}>
                  {entry.coverImage?.medium || entry.coverImage?.large ? <img src={entry.coverImage.medium || entry.coverImage.large} alt="" referrerPolicy="no-referrer" /> : <span className="anilist-import-preview-placeholder">{entry.type === "ANIME" ? "A" : "M"}</span>}
                  <div><strong>{titleOf(entry)}</strong><small>{entry.type === "ANIME" ? "Anime" : "Manga"} · {entry.status.toLowerCase().replaceAll("_", " ")}{entry.score ? ` · ${entry.score}/10` : ""}</small></div>
                  {split.duplicates.some((item) => item.type === entry.type && String(item.id) === String(entry.id)) && <span className="anilist-import-existing">In library</span>}
                </div>
              ))}
              {entries.length > 7 && <div className="anilist-import-more">And {(entries.length - 7).toLocaleString()} more titles…</div>}
            </div>
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="btn-ghost" onClick={onClose} disabled={loading || saving}>Cancel</button>
          <button type="button" className="btn-primary" onClick={confirmImport} disabled={!split.ready.length || saving || loading}>
            {saving ? <LoaderCircle className="admin-spin" size={15} /> : <Import size={15} />}
            {saving ? "Importing…" : `Import ${split.ready.length.toLocaleString()} titles`}
          </button>
        </div>
        {saving && <p className="muted-copy anilist-import-saving-note">Saving your list to your LumenLists account. Keep this window open.</p>}
      </section>
    </div>
  );
}
