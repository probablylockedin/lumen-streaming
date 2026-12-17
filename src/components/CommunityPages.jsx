import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ExternalLink,
  Flag,
  Globe2,
  Search,
  Settings2,
  ShieldCheck,
  UserPlus,
  UserRound,
  UserRoundCheck,
  X
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { MEDIA_TYPES, getMediaDisplayTitle, getMediaMeta, getStatusLabel } from "../lib/mediaTypes.js";
import { MediaPosterArt } from "./MediaPosterArt.jsx";

function avatarUrl(path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  return supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
}

function displayName(profile) {
  return profile?.display_name || profile?.username || "LumenLists member";
}

function Avatar({ profile, size = "large" }) {
  const url = avatarUrl(profile?.avatar_path);
  return (
    <span className={`community-avatar community-avatar-${size}`}>
      {url ? <img src={url} alt="" /> : <UserRound size={size === "small" ? 16 : 28} />}
    </span>
  );
}

function MediumBreakdown({ entries = [] }) {
  const total = entries.length;
  const segments = MEDIA_TYPES.map((t) => ({
    ...t,
    count: entries.filter((item) => (item.type || item.media_type) === t.value).length
  })).filter((s) => s.count > 0);

  if (!total) {
    return <p className="muted-copy">No entries logged yet across your media lists.</p>;
  }

  return (
    <div className="medium-breakdown">
      <div className="medium-bar" aria-label="Library distribution by medium">
        {segments.map((seg) => (
          <div
            key={seg.value}
            className={`medium-bar-seg tone-${seg.value.toLowerCase()}`}
            style={{ width: `${Math.max(4, (seg.count / total) * 100)}%` }}
            title={`${seg.label}: ${seg.count}`}
          />
        ))}
      </div>
      <div className="medium-legend">
        {segments.map((seg) => (
          <div className="medium-legend-item" key={seg.value}>
            <span className={`medium-swatch tone-${seg.value.toLowerCase()}`} />
            <span>{seg.label}</span>
            <strong>{seg.count}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CommunityPages({
  page,
  username: routeUsername,
  user,
  profile,
  library = [],
  collections = [],
  onNotify,
  onProfileUpdate,
  onNavigate,
  onReportMember,
  onOpenLibraryCollection,
  embedded = false
}) {
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(profile || {});
  const [search, setSearch] = useState("");
  const [members, setMembers] = useState([]);
  const [following, setFollowing] = useState([]);
  const [profileTab, setProfileTab] = useState("overview");
  const [targetProfile, setTargetProfile] = useState(null);
  const [targetLibrary, setTargetLibrary] = useState([]);
  const [targetCollections, setTargetCollections] = useState([]);
  const [targetActivity, setTargetActivity] = useState([]);
  const [feedItems, setFeedItems] = useState([]);
  const [feedProfiles, setFeedProfiles] = useState([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followCounts, setFollowCounts] = useState({ followers: 0, following: 0 });
  const [settings, setSettings] = useState({ theme: "dark", show_activity: true });
  const [accountEmail, setAccountEmail] = useState(user?.email || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [username, setUsername] = useState(routeUsername || "");

  useEffect(() => {
    if (routeUsername) setUsername(routeUsername);
  }, [routeUsername]);

  useEffect(() => {
    setProfileTab("overview");
  }, [page, routeUsername]);

  useEffect(() => {
    const theme = settings.theme || "dark";
    document.documentElement.dataset.theme = theme;
  }, [settings.theme]);

  useEffect(() => {
    setDraft(profile || {});
  }, [profile]);

  useEffect(() => {
    setAccountEmail(user?.email || "");
  }, [user?.email]);

  useEffect(() => {
    if (page !== "members") return;
    let active = true;
    (async () => {
      const [people, follows] = await Promise.all([
        supabase
          .from("profiles")
          .select("id,username,display_name,bio,avatar_path,is_profile_public")
          .neq("id", user.id)
          .eq("is_profile_public", true)
          .order("username")
          .limit(60),
        supabase.from("user_follows").select("following_id").eq("follower_id", user.id)
      ]);
      if (!active) return;
      if (people.error) onNotify?.(people.error.message);
      else setMembers(people.data || []);
      setFollowing((follows.data || []).map((x) => x.following_id));
    })();
    return () => {
      active = false;
    };
  }, [page, user?.id]);

  useEffect(() => {
    if (page !== "feed") return;
    let active = true;
    (async () => {
      const { data: relations } = await supabase
        .from("user_follows")
        .select("following_id")
        .eq("follower_id", user.id);
      const ids = [user.id, ...(relations || []).map((row) => row.following_id)];
      const [events, people] = await Promise.all([
        supabase
          .from("activity_events")
          .select("id,user_id,event_type,payload,created_at")
          .in("user_id", ids)
          .order("created_at", { ascending: false })
          .limit(40),
        supabase
          .from("profiles")
          .select("id,username,display_name,avatar_path")
          .in("id", ids)
      ]);
      if (!active) return;
      setFeedItems(events.data || []);
      setFeedProfiles(people.data || []);
    })();
    return () => {
      active = false;
    };
  }, [page, user?.id]);

  useEffect(() => {
    if (page !== "settings") return;
    let active = true;
    supabase
      .from("user_settings")
      .select("theme,show_activity")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (active && data) setSettings(data);
      });
    return () => {
      active = false;
    };
  }, [page, user?.id]);

  useEffect(() => {
    if (page !== "profile") return;
    let active = true;
    (async () => {
      const [followerRows, followingRows, feed] = await Promise.all([
        supabase.from("user_follows").select("follower_id").eq("following_id", user.id),
        supabase.from("user_follows").select("following_id").eq("follower_id", user.id),
        supabase
          .from("activity_events")
          .select("id,event_type,payload,created_at,library_item_id,collection_id")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(12)
      ]);
      if (!active) return;
      setFollowCounts({
        followers: followerRows.data?.length || 0,
        following: followingRows.data?.length || 0
      });
      setTargetActivity(feed.data || []);
    })();
    return () => {
      active = false;
    };
  }, [page, user?.id]);

  useEffect(() => {
    if (page !== "member-profile" || !username) return;
    let active = true;
    (async () => {
      setBusy(true);
      const { data: person, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("username", username)
        .eq("is_profile_public", true)
        .maybeSingle();
      if (!active) return;
      if (error || !person) {
        setTargetProfile(null);
        setBusy(false);
        return;
      }
      setTargetProfile(person);
      const [lib, cols, relation, followers, follows, activity] = await Promise.all([
        person.library_visibility === "public"
          ? supabase
              .from("library_items")
              .select("id,title,media_type,cover_image,status,progress,total_episodes,total_chapters,score,updated_at")
              .eq("user_id", person.id)
              .order("updated_at", { ascending: false })
              .limit(24)
          : Promise.resolve({ data: [] }),
        supabase
          .from("collections")
          .select("id,name,description,visibility,created_at")
          .eq("user_id", person.id)
          .eq("visibility", "public")
          .order("created_at", { ascending: false })
          .limit(16),
        supabase
          .from("user_follows")
          .select("following_id")
          .eq("follower_id", user.id)
          .eq("following_id", person.id)
          .maybeSingle(),
        supabase.from("user_follows").select("follower_id").eq("following_id", person.id),
        supabase.from("user_follows").select("following_id").eq("follower_id", person.id),
        person.show_activity === false
          ? Promise.resolve({ data: [] })
          : supabase
              .from("activity_events")
              .select("id,event_type,payload,created_at")
              .eq("user_id", person.id)
              .order("created_at", { ascending: false })
              .limit(12)
      ]);
      if (!active) return;
      setTargetLibrary(lib.data || []);
      setTargetCollections(cols.data || []);
      setIsFollowing(!!relation.data);
      setFollowCounts({
        followers: followers.data?.length || 0,
        following: follows.data?.length || 0
      });
      setTargetActivity(activity.data || []);
      setBusy(false);
    })();
    return () => {
      active = false;
    };
  }, [page, username, user?.id]);

  const filteredMembers = useMemo(
    () =>
      members.filter((person) => {
        const q = search.trim().toLowerCase();
        return (
          !q ||
          [person.username, person.display_name, person.bio].some((value) =>
            (value || "").toLowerCase().includes(q)
          )
        );
      }),
    [members, search]
  );

  const ownStats = useMemo(() => {
    const scored = library.filter((x) => Number(x.score) > 0);
    return {
      total: library.length,
      completed: library.filter((x) => x.status === "COMPLETED").length,
      mean: scored.length
        ? (scored.reduce((s, x) => s + Number(x.score), 0) / scored.length).toFixed(1)
        : "—"
    };
  }, [library]);

  const targetStats = useMemo(() => {
    const scored = targetLibrary.filter((x) => Number(x.score) > 0);
    return {
      total: targetLibrary.length,
      completed: targetLibrary.filter((x) => x.status === "COMPLETED").length,
      mean: scored.length
        ? (scored.reduce((s, x) => s + Number(x.score), 0) / scored.length).toFixed(1)
        : "—"
    };
  }, [targetLibrary]);

  async function saveProfile(event) {
    event.preventDefault();
    setBusy(true);
    const changes = {
      username: String(draft.username || "").trim().toLowerCase(),
      display_name: String(draft.display_name || "").trim(),
      bio: String(draft.bio || "").trim(),
      website: String(draft.website || "").trim() || null,
      is_profile_public: !!draft.is_profile_public,
      library_visibility: draft.library_visibility || "private"
    };
    const { data, error } = await supabase
      .from("profiles")
      .update(changes)
      .eq("id", user.id)
      .select("*")
      .single();
    setBusy(false);
    if (error) {
      onNotify?.(error.message);
      return;
    }
    onProfileUpdate?.(data);
    setDraft(data);
    onNotify?.("Profile updated");
  }

  async function uploadAvatar(file) {
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type) ||
      file.size > 2 * 1024 * 1024
    ) {
      onNotify?.("Choose a JPG, PNG, WebP or AVIF image under 2 MB.");
      return;
    }
    setBusy(true);
    const ext = file.name.split(".").pop()?.toLowerCase() || "png";
    const path = `${user.id}/avatar.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(path, file, { upsert: true, contentType: file.type });
    if (uploadError) {
      setBusy(false);
      onNotify?.(uploadError.message);
      return;
    }
    const { data, error } = await supabase
      .from("profiles")
      .update({ avatar_path: path })
      .eq("id", user.id)
      .select("*")
      .single();
    setBusy(false);
    if (error) {
      onNotify?.(error.message);
      return;
    }
    onProfileUpdate?.(data);
    setDraft(data);
    onNotify?.("Profile photo updated");
  }

  async function toggleFollow(person) {
    setBusy(true);
    const exists = following.includes(person.id);
    const result = exists
      ? await supabase
          .from("user_follows")
          .delete()
          .eq("follower_id", user.id)
          .eq("following_id", person.id)
      : await supabase.from("user_follows").insert({ follower_id: user.id, following_id: person.id });
    setBusy(false);
    if (result.error) {
      onNotify?.(result.error.message);
      return;
    }
    setFollowing((current) =>
      exists ? current.filter((id) => id !== person.id) : [...current, person.id]
    );
    onNotify?.(exists ? "Unfollowed member" : "Following member");
  }

  async function toggleTargetFollow() {
    if (!targetProfile) return;
    setBusy(true);
    const result = isFollowing
      ? await supabase
          .from("user_follows")
          .delete()
          .eq("follower_id", user.id)
          .eq("following_id", targetProfile.id)
      : await supabase
          .from("user_follows")
          .insert({ follower_id: user.id, following_id: targetProfile.id });
    setBusy(false);
    if (result.error) {
      onNotify?.(result.error.message);
      return;
    }
    setIsFollowing(!isFollowing);
    setFollowCounts((c) => ({
      ...c,
      followers: Math.max(0, c.followers + (isFollowing ? -1 : 1))
    }));
  }

  async function saveSettings(next) {
    const merged = { ...settings, ...next };
    setSettings(merged);
    const { error } = await supabase
      .from("user_settings")
      .upsert({ user_id: user.id, ...merged }, { onConflict: "user_id" });
    if (error) {
      onNotify?.(error.message);
      return;
    }
    if (Object.prototype.hasOwnProperty.call(next, "show_activity")) {
      const { error: profileError } = await supabase
        .from("profiles")
        .update({ show_activity: merged.show_activity })
        .eq("id", user.id);
      if (profileError) {
        onNotify?.(profileError.message);
        return;
      }
    }
    onNotify?.("Preferences saved");
  }

  async function updateEmail(event) {
    event.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ email: accountEmail.trim() });
    setBusy(false);
    onNotify?.(
      error
        ? error.message
        : "Email change requested. Complete confirmation if required."
    );
  }

  async function updatePassword(event) {
    event.preventDefault();
    if (newPassword.length < 8 || newPassword !== confirmPassword) {
      onNotify?.("Use at least 8 characters and make sure both passwords match.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setBusy(false);
    if (error) onNotify?.(error.message);
    else {
      setNewPassword("");
      setConfirmPassword("");
      onNotify?.("Password updated");
    }
  }

  if (page === "feed" && embedded) {
    return (
      <div className="notification-activity-feed">
        {feedItems.length ? (
          <ActivityList events={feedItems} profiles={feedProfiles} showAuthors />
        ) : (
          <p className="muted-copy">Follow members to see their public updates here.</p>
        )}
      </div>
    );
  }
  if (page === "feed") return null;

  if (page === "profile") {
    return (
      <section className="page-section community-page">
        <div className="glass-card profile-hero-card">
          <div className="profile-banner" aria-hidden="true" />
          <div className="profile-hero-body">
            <div className="profile-identity-row">
              <Avatar profile={profile} size="xl" />
              <div className="profile-identity-copy">
                <div className="profile-name-line">
                  <h1>{displayName(profile)}</h1>
                  <span className="profile-handle">@{profile?.username || "member"}</span>
                </div>
                <p className="profile-bio">{profile?.bio || "No bio added yet."}</p>
                {profile?.website && (
                  <a
                    className="profile-website"
                    href={profile.website}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Globe2 size={14} /> {profile.website.replace(/^https?:\/\//i, "")}
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>
              <div className="profile-hero-actions">
                <button className="btn-ghost" onClick={() => onNavigate?.("settings")}>
                  <Settings2 size={15} /> Settings
                </button>
                <button className="btn-primary" onClick={() => onNavigate?.("profile-edit")}>
                  Edit profile
                </button>
              </div>
            </div>

            <div className="profile-stats-strip">
              <div>
                <strong>{ownStats.total}</strong>
                <span>Titles</span>
              </div>
              <div>
                <strong>{ownStats.completed}</strong>
                <span>Completed</span>
              </div>
              <div>
                <strong>{ownStats.mean}</strong>
                <span>Mean score</span>
              </div>
              <div>
                <strong>{collections.length}</strong>
                <span>Collections</span>
              </div>
              <div>
                <strong>{followCounts.followers}</strong>
                <span>Followers</span>
              </div>
              <div>
                <strong>{followCounts.following}</strong>
                <span>Following</span>
              </div>
            </div>

            <nav className="tab-bar profile-tabs" aria-label="Profile sections">
              {[
                ["overview", "Overview"],
                ["library", `Library (${library.length})`],
                ["collections", `Collections (${collections.length})`],
                ["activity", "Activity"]
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={profileTab === id ? "active" : ""}
                  onClick={() => setProfileTab(id)}
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>
        </div>

        {profileTab === "overview" && (
          <div className="profile-overview-grid">
            <div className="glass-card panel-block">
              <div className="panel-head-row">
                <h2>Library breakdown</h2>
                <button className="text-link-btn" onClick={() => onNavigate?.("library")}>
                  Open full library <ArrowUpRight size={14} />
                </button>
              </div>
              <MediumBreakdown entries={library} />

              <div className="profile-subhead">
                <h3>Recently updated</h3>
              </div>
              {library.length ? (
                <div className="poster-strip-grid">
                  {library.slice(0, 6).map((item) => (
                    <button
                      type="button"
                      className="poster-mini-card"
                      key={item.dbId || `${item.type}:${item.anilistId}`}
                      onClick={() => onNavigate?.("library")}
                    >
                      <MediaPosterArt media={item} className="poster-mini-art" />
                      <strong>{getMediaDisplayTitle(item)}</strong>
                      <small>
                        {getMediaMeta(item.type).singular} · {getStatusLabel(item.status, item.type)}
                      </small>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="muted-copy">Your library is ready for its first title.</p>
              )}
            </div>

            <div className="glass-card panel-block">
              <div className="panel-head-row">
                <h2>Recent activity</h2>
              </div>
              <ActivityList events={targetActivity} />
            </div>
          </div>
        )}

        {profileTab === "library" && (
          <div className="glass-card panel-block">
            <div className="panel-head-row">
              <h2>Saved titles</h2>
              <button className="btn-ghost" onClick={() => onNavigate?.("library")}>
                Manage in My Library <ArrowUpRight size={14} />
              </button>
            </div>
            {library.length ? (
              <div className="poster-strip-grid poster-strip-wide">
                {library.slice(0, 18).map((item) => (
                  <button
                    type="button"
                    className="poster-mini-card"
                    key={item.dbId || `${item.type}:${item.anilistId}`}
                    onClick={() => onNavigate?.("library")}
                  >
                    <MediaPosterArt media={item} className="poster-mini-art" />
                    <strong>{getMediaDisplayTitle(item)}</strong>
                    <small>
                      {getStatusLabel(item.status, item.type)} · {item.progress || 0}{" "}
                      {getMediaMeta(item.type).unitShort}
                    </small>
                  </button>
                ))}
              </div>
            ) : (
              <p className="muted-copy">No saved titles yet.</p>
            )}
          </div>
        )}

        {profileTab === "collections" && (
          <div className="glass-card panel-block">
            <div className="panel-head-row">
              <h2>Your collections</h2>
              <button className="btn-ghost" onClick={() => onNavigate?.("collections")}>
                Manage collections <ArrowUpRight size={14} />
              </button>
            </div>
            {collections.length ? (
              <div className="public-collection-grid">
                {collections.map((c) => {
                  const count = library.filter((entry) =>
                    (entry.collectionIds || []).includes(c.id)
                  ).length;
                  return (
                    <button
                      type="button"
                      className="collection-mini-card"
                      key={c.id}
                      onClick={() => {
                        onOpenLibraryCollection?.(c.id);
                      }}
                    >
                      <strong>{c.name}</strong>
                      <span>{c.description || "Personal collection"}</span>
                      <small>
                        {count} {count === 1 ? "title" : "titles"} · {c.visibility || "private"}
                      </small>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="muted-copy">You haven’t created any collections yet.</p>
            )}
          </div>
        )}

        {profileTab === "activity" && (
          <div className="glass-card panel-block">
            <div className="panel-head-row">
              <h2>Activity history</h2>
            </div>
            <ActivityList events={targetActivity} />
          </div>
        )}
      </section>
    );
  }

  if (page === "profile-edit") {
    return (
      <section className="page-section community-page">
        <div className="page-header-bar">
          <div>
            <h1>Edit profile</h1>
            <p>Update your photo, public details, and library visibility.</p>
          </div>
          <button className="btn-ghost" onClick={() => onNavigate?.("profile")}>
            <ArrowLeft size={15} /> Back to profile
          </button>
        </div>

        <form className="glass-card panel-block profile-editor" onSubmit={saveProfile}>
          <div className="avatar-editor">
            <Avatar profile={draft} />
            <div>
              <strong>Profile photo</strong>
              <small>JPG, PNG, WebP or AVIF · 2 MB max</small>
              <label className="btn-ghost upload-label">
                Upload photo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/avif"
                  onChange={(e) => uploadAvatar(e.target.files?.[0])}
                />
              </label>
            </div>
          </div>

          <div className="settings-grid">
            <div>
              <label className="field-label" htmlFor="edit-username">
                Username
              </label>
              <input
                id="edit-username"
                className="glass-input"
                required
                minLength="3"
                maxLength="24"
                pattern="[A-Za-z0-9_]+"
                value={draft.username || ""}
                onChange={(e) => setDraft((d) => ({ ...d, username: e.target.value }))}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="edit-display">
                Display name
              </label>
              <input
                id="edit-display"
                className="glass-input"
                maxLength="40"
                value={draft.display_name || ""}
                onChange={(e) => setDraft((d) => ({ ...d, display_name: e.target.value }))}
              />
            </div>
            <div className="span-two">
              <label className="field-label" htmlFor="edit-website">
                Website
              </label>
              <input
                id="edit-website"
                className="glass-input"
                type="url"
                maxLength="200"
                placeholder="https://example.com"
                value={draft.website || ""}
                onChange={(e) => setDraft((d) => ({ ...d, website: e.target.value }))}
              />
            </div>
            <div className="span-two">
              <label className="field-label" htmlFor="edit-bio">
                Bio
              </label>
              <textarea
                id="edit-bio"
                className="glass-input glass-textarea"
                maxLength="240"
                rows="4"
                value={draft.bio || ""}
                onChange={(e) => setDraft((d) => ({ ...d, bio: e.target.value }))}
              />
              <small className="char-counter">{(draft.bio || "").length}/240</small>
            </div>
          </div>

          <div className="privacy-row">
            <div>
              <strong>Public profile</strong>
              <small>Allow other members to find and view your profile.</small>
            </div>
            <input
              type="checkbox"
              checked={!!draft.is_profile_public}
              onChange={(e) => setDraft((d) => ({ ...d, is_profile_public: e.target.checked }))}
            />
          </div>

          <div className="privacy-row">
            <div>
              <strong>Library visibility</strong>
              <small>Choose whether your saved lists appear on your public profile.</small>
            </div>
            <select
              className="glass-input compact-select"
              value={draft.library_visibility || "private"}
              onChange={(e) => setDraft((d) => ({ ...d, library_visibility: e.target.value }))}
            >
              <option value="private">Private — only you</option>
              <option value="public">Public — visible on profile</option>
            </select>
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setDraft(profile || {})}
            >
              Discard
            </button>
            <button className="btn-primary" disabled={busy}>
              <Check size={15} /> {busy ? "Saving…" : "Save profile"}
            </button>
          </div>
        </form>
      </section>
    );
  }

  if (page === "members") {
    return (
      <section className="page-section community-page">
        <div className="page-header-bar">
          <div>
            <h1>Members</h1>
            <p>Browse public profiles and follow fellow collectors.</p>
          </div>
          <span className="header-meta-count">{filteredMembers.length} members</span>
        </div>

        <div className="glass-card toolbar-panel">
          <div className="search-field">
            <Search size={17} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search members by name or @username…"
            />
            {search && (
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        {filteredMembers.length ? (
          <div className="member-grid">
            {filteredMembers.map((person) => {
              const isFollowed = following.includes(person.id);
              return (
                <article className="glass-card member-card" key={person.id}>
                  <button
                    className="member-card-main"
                    onClick={() => {
                      setUsername(person.username);
                      onNavigate?.("member-profile", person.username);
                    }}
                  >
                    <Avatar profile={person} />
                    <div className="member-card-copy">
                      <strong>{displayName(person)}</strong>
                      <span className="member-handle">@{person.username}</span>
                      <p>{person.bio || "LumenLists member"}</p>
                    </div>
                  </button>
                  <button
                    className={isFollowed ? "btn-ghost is-following" : "btn-primary"}
                    disabled={busy}
                    onClick={() => toggleFollow(person)}
                  >
                    {isFollowed ? (
                      <>
                        <UserRoundCheck size={14} /> Following
                      </>
                    ) : (
                      <>
                        <UserPlus size={14} /> Follow
                      </>
                    )}
                  </button>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="glass-card panel-block">
            <p className="muted-copy">No public members matched that search.</p>
          </div>
        )}
      </section>
    );
  }

  if (page === "member-profile") {
    return (
      <section className="page-section community-page">
        <button className="btn-ghost back-link-btn" onClick={() => onNavigate?.("members")}>
          <ArrowLeft size={14} /> Back to members
        </button>

        {busy ? (
          <div className="glass-card panel-block">Loading member profile…</div>
        ) : !targetProfile ? (
          <div className="glass-card panel-block">
            <h2>Profile unavailable</h2>
            <p className="muted-copy">
              This member may have made their profile private or changed their username.
            </p>
          </div>
        ) : (
          <>
            <div className="glass-card profile-hero-card">
              <div className="profile-banner" aria-hidden="true" />
              <div className="profile-hero-body">
                <div className="profile-identity-row">
                  <Avatar profile={targetProfile} size="xl" />
                  <div className="profile-identity-copy">
                    <div className="profile-name-line">
                      <h1>{displayName(targetProfile)}</h1>
                      <span className="profile-handle">@{targetProfile.username}</span>
                    </div>
                    <p className="profile-bio">{targetProfile.bio || "No bio added yet."}</p>
                    {targetProfile.website && (
                      <a
                        className="profile-website"
                        href={targetProfile.website}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Globe2 size={14} /> {targetProfile.website.replace(/^https?:\/\//i, "")}
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                  <div className="profile-hero-actions">
                    <button
                      className="btn-ghost"
                      onClick={() => onReportMember?.(targetProfile)}
                      title="Report member"
                    >
                      <Flag size={14} /> Report
                    </button>
                    <button
                      className={isFollowing ? "btn-ghost" : "btn-primary"}
                      disabled={busy}
                      onClick={toggleTargetFollow}
                    >
                      {isFollowing ? (
                        <>
                          <UserRoundCheck size={15} /> Following
                        </>
                      ) : (
                        <>
                          <UserPlus size={15} /> Follow
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="profile-stats-strip">
                  {targetProfile.library_visibility === "public" && (
                    <>
                      <div>
                        <strong>{targetStats.total}</strong>
                        <span>Public titles</span>
                      </div>
                      <div>
                        <strong>{targetStats.completed}</strong>
                        <span>Completed</span>
                      </div>
                      <div>
                        <strong>{targetStats.mean}</strong>
                        <span>Mean score</span>
                      </div>
                    </>
                  )}
                  <div>
                    <strong>{targetCollections.length}</strong>
                    <span>Collections</span>
                  </div>
                  <div>
                    <strong>{followCounts.followers}</strong>
                    <span>Followers</span>
                  </div>
                  <div>
                    <strong>{followCounts.following}</strong>
                    <span>Following</span>
                  </div>
                </div>
              </div>
            </div>

            {targetProfile.library_visibility === "public" && (
              <div className="glass-card panel-block">
                <div className="panel-head-row">
                  <h2>Shared library</h2>
                </div>
                {targetLibrary.length ? (
                  <>
                    <MediumBreakdown entries={targetLibrary} />
                    <div className="poster-strip-grid poster-strip-wide">
                      {targetLibrary.map((item) => (
                        <div className="poster-mini-card" key={item.id}>
                          <MediaPosterArt
                            media={{
                              id: item.id,
                              type: item.media_type,
                              title: { english: item.title },
                              coverImage: item.cover_image ? { large: item.cover_image } : null
                            }}
                            className="poster-mini-art"
                          />
                          <strong>{item.title}</strong>
                          <small>
                            {getMediaMeta(item.media_type).singular} ·{" "}
                            {getStatusLabel(item.status, item.media_type)}
                          </small>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="muted-copy">No public titles to show yet.</p>
                )}
              </div>
            )}

            <div className="profile-overview-grid">
              <div className="glass-card panel-block">
                <div className="panel-head-row">
                  <h2>Public collections</h2>
                </div>
                {targetCollections.length ? (
                  <div className="public-collection-grid">
                    {targetCollections.map((c) => (
                      <div className="collection-mini-card" key={c.id}>
                        <strong>{c.name}</strong>
                        <span>{c.description || "Shared collection"}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted-copy">No public collections yet.</p>
                )}
              </div>

              <div className="glass-card panel-block">
                <div className="panel-head-row">
                  <h2>Recent activity</h2>
                </div>
                <ActivityList events={targetActivity} />
              </div>
            </div>
          </>
        )}
      </section>
    );
  }

  if (page === "settings") {
    return (
      <section className="page-section community-page">
        <div className="page-header-bar">
          <div>
            <h1>Account settings</h1>
            <p>Manage login credentials, theme preferences, and activity privacy.</p>
          </div>
        </div>

        <div className="settings-layout">
          <div className="glass-card panel-block">
            <div className="panel-head-row">
              <h2>Account security</h2>
              <ShieldCheck size={18} />
            </div>

            <form className="settings-stack" onSubmit={updateEmail}>
              <div>
                <label className="field-label" htmlFor="settings-email">
                  Email address
                </label>
                <input
                  id="settings-email"
                  className="glass-input"
                  type="email"
                  required
                  value={accountEmail}
                  onChange={(e) => setAccountEmail(e.target.value)}
                />
              </div>
              <div className="modal-actions">
                <button className="btn-primary" disabled={busy || accountEmail === user.email}>
                  Update email
                </button>
              </div>
            </form>

            <form className="settings-stack password-form" onSubmit={updatePassword}>
              <div>
                <label className="field-label" htmlFor="settings-password">
                  New password
                </label>
                <input
                  id="settings-password"
                  className="glass-input"
                  type="password"
                  minLength="8"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                />
              </div>
              <div>
                <label className="field-label" htmlFor="settings-password-confirm">
                  Confirm password
                </label>
                <input
                  id="settings-password-confirm"
                  className="glass-input"
                  type="password"
                  minLength="8"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                />
              </div>
              <div className="modal-actions">
                <button className="btn-primary" disabled={busy || !newPassword}>
                  Change password
                </button>
              </div>
            </form>
          </div>

          <div className="glass-card panel-block">
            <div className="panel-head-row">
              <h2>Preferences</h2>
              <Settings2 size={18} />
            </div>

            <div className="privacy-row">
              <div>
                <strong>Appearance theme</strong>
                <small>Choose dark obsidian, light slate, or follow your OS theme.</small>
              </div>
              <select
                className="glass-input compact-select"
                value={settings.theme}
                onChange={(e) => saveSettings({ theme: e.target.value })}
              >
                <option value="dark">Obsidian Dark</option>
                <option value="light">Clean Light</option>
                <option value="system">System</option>
              </select>
            </div>

            <div className="privacy-row">
              <div>
                <strong>Show public activity</strong>
                <small>Allow followers to see your library additions and new collections.</small>
              </div>
              <input
                type="checkbox"
                checked={settings.show_activity}
                onChange={(e) => saveSettings({ show_activity: e.target.checked })}
              />
            </div>

            <p className="settings-note">
              Email verification and recovery links require a configured SMTP sender in Supabase Auth.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return null;
}

function ActivityList({ events = [], profiles = [], showAuthors = false }) {
  if (!events.length) return <p className="muted-copy">No recent activity to show.</p>;
  return (
    <div className="activity-list">
      {events.map((event) => {
        const author = showAuthors
          ? (profiles.find((p) => p.id === event.user_id)?.display_name ||
              profiles.find((p) => p.id === event.user_id)?.username ||
              "Member") + " "
          : "";
        const action =
          event.event_type === "added"
            ? "added to library"
            : event.event_type === "collection_created"
              ? "created a collection"
              : (event.event_type || "update").replaceAll("_", " ");
        const subject = event.payload?.title || event.payload?.name;
        return (
          <div className="activity-row" key={event.id}>
            <div className="activity-copy">
              <strong>
                {author}
                {action}
              </strong>
              <small>
                {subject ? `${subject} · ` : ""}
                {new Date(event.created_at).toLocaleDateString()}
              </small>
            </div>
          </div>
        );
      })}
    </div>
  );
}
