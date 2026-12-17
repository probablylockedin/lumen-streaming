import React, { useEffect, useMemo, useState } from "react";
import {
  Aperture,
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Bell,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clapperboard,
  Compass,
  ExternalLink,
  Film,
  Flag,
  Gamepad2,
  Grid2X2,
  Import,
  Layers,
  LayoutList,
  Library,
  LogOut,
  Maximize2,
  Menu,
  Minus,
  Play,
  Plus,
  PlusCircle,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Tv,
  UserRound,
  Users,
  X
} from "lucide-react";
import {
  searchCatalog,
  resolveAnimeSeries,
  fetchStudioDetails,
  fetchExternalMediaDetails
} from "./lib/catalog.js";
import { fetchSupplementalCatalog } from "./lib/supplementalCatalog.js";
import { supabase } from "./lib/supabase";
import { APP_VERSION } from "./lib/version.js";
import {
  MEDIA_TYPES,
  getMediaCreator,
  getMediaDisplayTitle,
  getMediaMeta,
  getMediaProgressTotal,
  getMediaProgressUnit,
  getStatusLabel
} from "./lib/mediaTypes.js";
import AuthScreen from "./components/AuthScreen.jsx";
import AdminPanel from "./components/AdminPanel.jsx";
import { CommunityPages } from "./components/CommunityPages.jsx";
import { MediaPosterArt } from "./components/MediaPosterArt.jsx";
import { CustomMediaModal, IntegrationsModal } from "./components/CatalogModals.jsx";
import AniListImportModal from "./components/AniListImportModal.jsx";
import { loadWorkspace, toDatabase, fromDatabase, signOutEverywhere } from "./lib/backend.js";
import {
  rememberAccount,
  saveAccountSession,
  listSavedAccounts,
  switchToSavedAccount,
  removeSavedAccount,
  getPendingAccountClient
} from "./lib/accountManager.js";

const STATUSES = [
  { value: "PLANNING", label: "Planning" },
  { value: "CURRENT", label: "In progress" },
  { value: "COMPLETED", label: "Completed" },
  { value: "PAUSED", label: "Paused" },
  { value: "DROPPED", label: "Dropped" }
];

function MediaTypeIcon({ type, size = 15 }) {
  if (type === "MANGA") return <Clapperboard size={size} />;
  if (type === "TV") return <Tv size={size} />;
  if (type === "MOVIE") return <Film size={size} />;
  if (type === "BOOK") return <BookOpen size={size} />;
  if (type === "GAME") return <Gamepad2 size={size} />;
  return <Aperture size={size} />;
}

function App() {
  const [page, setPage] = useState("discover");
  const [communityUsername, setCommunityUsername] = useState("");
  const [editingCollection, setEditingCollection] = useState(null);
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogMoreLoading, setCatalogMoreLoading] = useState(false);
  const [canLoadMore, setCanLoadMore] = useState(false);
  const [mediaType, setMediaType] = useState("ANIME");
  const [query, setQuery] = useState("");
  const [catalogGenre, setCatalogGenre] = useState("");
  const [catalogYear, setCatalogYear] = useState("");
  const [catalogFormat, setCatalogFormat] = useState("");
  const [results, setResults] = useState([]);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [library, setLibrary] = useState([]);
  const [collections, setCollections] = useState([]);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [adminAccess, setAdminAccess] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [communityTab, setCommunityTab] = useState("activity");
  const [notificationMenuOpen, setNotificationMenuOpen] = useState(false);
  const [accountPickerOpen, setAccountPickerOpen] = useState(false);
  const [accountAddOpen, setAccountAddOpen] = useState(false);
  const [accountManageOpen, setAccountManageOpen] = useState(false);
  const [savedAccounts, setSavedAccounts] = useState([]);
  const [trackingItem, setTrackingItem] = useState(null);
  const [trackingStatus, setTrackingStatus] = useState("PLANNING");
  const [trackingProgress, setTrackingProgress] = useState(0);
  const [trackingSeasonProgress, setTrackingSeasonProgress] = useState({});
  const [trackingCollectionIds, setTrackingCollectionIds] = useState([]);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [libraryMediaFilter, setLibraryMediaFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [libraryQuery, setLibraryQuery] = useState("");
  const [libraryViewMode, setLibraryViewMode] = useState("list");
  const [sortBy, setSortBy] = useState("UPDATED");
  const [selectedItem, setSelectedItem] = useState(null);
  const [fullPageItem, setFullPageItem] = useState(null);
  const [selectedStudio, setSelectedStudio] = useState(null);
  const [customMediaOpen, setCustomMediaOpen] = useState(false);
  const [integrationsOpen, setIntegrationsOpen] = useState(false);
  const [anilistImportOpen, setAnilistImportOpen] = useState(false);
  const [collectionModal, setCollectionModal] = useState(false);
  const [collectionName, setCollectionName] = useState("");
  const [collectionDescription, setCollectionDescription] = useState("");
  const [toast, setToast] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeCollection, setActiveCollection] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [reportReason, setReportReason] = useState("Incorrect information");
  const [reportDetails, setReportDetails] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const [platformConfig, setPlatformConfig] = useState({
    registrationEnabled: true,
    announcementEnabled: false,
    announcementText: "",
    anilistEnabled: true,
    catalogSearchEnabled: true,
    catalogTrendingEnabled: true,
    seasonGroupingEnabled: true
  });

  const activeMediaMeta = getMediaMeta(mediaType);

  useEffect(() => {
    let active = true;
    supabase.functions
      .invoke("platform-public-config", { method: "GET" })
      .then(({ data, error }) => {
        if (active && !error && data) setPlatformConfig(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) {
          setUser(data.session?.user || null);
          if (data.session?.user) rememberAccount(data.session.user);
          setAuthReady(true);
        }
      })
      .catch(() => {
        if (active) setAuthReady(true);
      });
    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user || null);
      if (session?.user) rememberAccount(session.user);
      if (event === "PASSWORD_RECOVERY") setPage("settings");
      if (event === "SIGNED_IN" && session?.access_token) {
        setTimeout(() => {
          supabase.functions
            .invoke("user-security-event", { body: { eventType: "sign_in" } })
            .catch(() => {});
        }, 0);
      }
      setAuthReady(true);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) {
      document.documentElement.dataset.theme = "dark";
      return;
    }
    supabase
      .from("user_settings")
      .select("theme")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.theme) document.documentElement.dataset.theme = data.theme;
      });
  }, [user?.id]);

  useEffect(() => {
    if (!user) {
      setLibrary([]);
      setCollections([]);
      setProfile(null);
      return;
    }
    let active = true;
    setWorkspaceLoading(true);
    Promise.all([
      loadWorkspace(user.id),
      supabase.from("profiles").select("*").eq("id", user.id).single()
    ])
      .then(([workspace, profileResult]) => {
        if (!active) return;
        setLibrary(workspace.library);
        setCollections(workspace.collections);
        if (!profileResult.error) setProfile(profileResult.data);
      })
      .catch((err) => {
        if (active) notify(err.message || "Unable to load your account data.");
      })
      .finally(() => {
        if (active) setWorkspaceLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    setAdminAccess(false);
    if (!user) return () => { active = false; };
    supabase
      .rpc("staff_has_permission", { permission_key: "dashboard.view" })
      .then(({ data, error }) => {
        if (active) setAdminAccess(!error && data === true);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(
      async () => {
        setLoading(true);
        setError("");
        try {
          const data = await searchCatalog({
            search: query.trim(),
            type: mediaType,
            page: 1,
            genres: catalogGenre ? [catalogGenre] : [],
            year: catalogYear || null,
            format: catalogFormat || null,
            anilistEnabled: platformConfig.anilistEnabled !== false,
            searchEnabled: platformConfig.catalogSearchEnabled !== false,
            trendingEnabled: platformConfig.catalogTrendingEnabled !== false
          });
          if (!cancelled) {
            setResults(data);
            setSpotlightIndex(0);
            setCatalogPage(1);
            setCanLoadMore(data.length === 20);
          }
        } catch (err) {
          if (!cancelled) setError(err.message || "The catalog couldn't be reached. Please try again.");
        } finally {
          if (!cancelled) setLoading(false);
        }
      },
      query.trim() ? 360 : 60
    );
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    query,
    mediaType,
    catalogGenre,
    catalogYear,
    catalogFormat,
    platformConfig.anilistEnabled,
    platformConfig.catalogSearchEnabled,
    platformConfig.catalogTrendingEnabled
  ]);

  function handleMediaTypeChange(nextType) {
    setMediaType(nextType);
    setPage(nextType === "GAME" ? "games" : "discover");
    setCatalogGenre("");
    setCatalogFormat("");
    setCatalogYear("");
    setSpotlightIndex(0);
  }

  async function loadMoreCatalog() {
    if (catalogMoreLoading || !canLoadMore) return;
    setCatalogMoreLoading(true);
    try {
      const nextPage = catalogPage + 1;
      const data = await searchCatalog({
        search: query.trim(),
        type: mediaType,
        page: nextPage,
        genres: catalogGenre ? [catalogGenre] : [],
        year: catalogYear || null,
        format: catalogFormat || null,
        anilistEnabled: platformConfig.anilistEnabled !== false,
        searchEnabled: platformConfig.catalogSearchEnabled !== false,
        trendingEnabled: platformConfig.catalogTrendingEnabled !== false
      });
      setResults((current) => [
        ...current,
        ...data.filter((item) => !current.some((existing) => existing.id === item.id))
      ]);
      setCatalogPage(nextPage);
      setCanLoadMore(data.length === 20);
    } catch (err) {
      notify(err.message || "Could not load more titles.");
    } finally {
      setCatalogMoreLoading(false);
    }
  }

  const spotlightPool = useMemo(() => {
    if (query.trim() || catalogGenre || catalogYear || catalogFormat) return [];
    return results.slice(0, 5);
  }, [results, query, catalogGenre, catalogYear, catalogFormat]);

  const spotlightItem = spotlightPool[spotlightIndex % Math.max(1, spotlightPool.length)] || null;

  const collectionLibrary = useMemo(
    () =>
      library.filter(
        (entry) => !activeCollection || (entry.collectionIds || []).includes(activeCollection)
      ),
    [library, activeCollection]
  );

  const mediaFilteredLibrary = useMemo(
    () =>
      collectionLibrary.filter(
        (entry) => libraryMediaFilter === "ALL" || entry.type === libraryMediaFilter
      ),
    [collectionLibrary, libraryMediaFilter]
  );

  const libraryItems = useMemo(() => {
    const q = libraryQuery.trim().toLowerCase();
    return mediaFilteredLibrary
      .filter((entry) => statusFilter === "ALL" || entry.status === statusFilter)
      .filter(
        (entry) =>
          !q ||
          (entry.title?.english || entry.title?.romaji || "").toLowerCase().includes(q) ||
          (entry.title?.native || "").toLowerCase().includes(q) ||
          (entry.creator || "").toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (sortBy === "TITLE") {
          return getMediaDisplayTitle(a).localeCompare(getMediaDisplayTitle(b));
        }
        if (sortBy === "SCORE") {
          return (Number(b.score) || 0) - (Number(a.score) || 0);
        }
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });
  }, [mediaFilteredLibrary, libraryQuery, statusFilter, sortBy]);

  const libraryStats = useMemo(() => {
    const scored = library.filter((entry) => Number(entry.score) > 0);
    const meanScore = scored.length
      ? (scored.reduce((sum, entry) => sum + Number(entry.score), 0) / scored.length).toFixed(1)
      : "—";
    const byType = Object.fromEntries(
      MEDIA_TYPES.map((t) => [t.value, library.filter((entry) => entry.type === t.value).length])
    );
    return {
      total: library.length,
      completed: library.filter((entry) => entry.status === "COMPLETED").length,
      meanScore,
      byType
    };
  }, [library]);

  const addedIds = useMemo(
    () =>
      new Set(
        library.flatMap((entry) => [
          entry.anilistId,
          String(entry.anilistId),
          ...(entry.seasonData || []).flatMap((season) => [season.id, String(season.id)])
        ])
      ),
    [library]
  );

  function notify(message) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2400);
  }

  async function addToLibrary(
    media,
    status = "COMPLETED",
    progress,
    seasonDataOverride,
    collectionIds = []
  ) {
    try {
      const prepared =
        (media.type === "ANIME" || media.type === "TV") &&
        !(media.seriesKey && media.seasonData?.length)
          ? await resolveAnimeSeries(media, {
              anilistEnabled: platformConfig.anilistEnabled !== false,
              seasonGroupingEnabled: platformConfig.seasonGroupingEnabled !== false
            })
          : media;
      const seasonData =
        seasonDataOverride ||
        (prepared.type === "ANIME" || prepared.type === "TV"
          ? (prepared.seasonData || []).map((season) => ({
              ...season,
              progress:
                status === "COMPLETED"
                  ? Number(season.episodes) || 0
                  : Number(season.progress) || 0
            }))
          : []);
      const completedTotal =
        prepared.type === "MANGA"
          ? prepared.chapters || 0
          : prepared.type === "BOOK"
            ? prepared.pages || prepared.chapters || 0
            : prepared.type === "MOVIE"
              ? prepared.duration || 1
              : seasonData.length
                ? seasonData.reduce((sum, season) => sum + (Number(season.episodes) || 0), 0)
                : prepared.episodes || 0;
      const savedProgress = progress ?? (status === "COMPLETED" ? completedTotal : 0);
      const source = prepared.primarySource || "anilist";
      const seriesKey = prepared.seriesKey || `${source}:${prepared.id}`;
      const alreadySaved = library.some(
        (entry) =>
          entry.seriesKey === seriesKey ||
          String(entry.anilistId) === String(prepared.id) ||
          (entry.seasonData || []).some((season) => String(season.id) === String(prepared.id))
      );
      if (alreadySaved) {
        setPage("library");
        notify("Already in your library");
        return;
      }
      const payload = toDatabase(prepared, user.id, status, savedProgress, seasonData);
      const { data, error } = await supabase
        .from("library_items")
        .insert(payload)
        .select("*")
        .single();
      if (error) throw error;
      if (collectionIds.length) {
        const links = collectionIds.map((collectionId) => ({
          collection_id: collectionId,
          library_item_id: data.id,
          user_id: user.id
        }));
        const { error: linkError } = await supabase.from("collection_items").insert(links);
        if (linkError) {
          await supabase.from("library_items").delete().eq("id", data.id);
          throw linkError;
        }
      }
      setLibrary((current) => [fromDatabase({ ...data, collection_ids: collectionIds }), ...current]);
      await supabase.from("activity_events").insert({
        user_id: user.id,
        event_type: "added",
        library_item_id: data.id,
        payload: { title: data.title, media_type: data.media_type }
      });
      notify(status === "COMPLETED" ? "Added as completed" : "Added to library");
    } catch (err) {
      notify(err.message || "Could not add this title.");
    }
  }

  async function importAniListEntries(entries) {
    const existing = new Set(
      library
        .filter((entry) => (entry.primarySource || "anilist") === "anilist")
        .map((entry) => String(entry.anilistId ?? entry.id))
    );
    const pending = entries.filter((entry) => !existing.has(String(entry.id)));
    if (!pending.length) return { message: "All of those titles are already in your library." };

    const importedRows = [];
    for (let offset = 0; offset < pending.length; offset += 50) {
      const batch = pending.slice(offset, offset + 50).map((entry) =>
        toDatabase(
          { ...entry, primarySource: "anilist", seriesKey: `anilist:${entry.id}` },
          user.id,
          entry.status || "PLANNING",
          Number(entry.progress) || 0,
          []
        )
      );
      const { data, error } = await supabase
        .from("library_items")
        .insert(batch)
        .select("*");
      if (error) {
        if (importedRows.length) {
          setLibrary((current) => [...importedRows.map((row) => fromDatabase(row)), ...current]);
          throw new Error(`Imported ${importedRows.length} titles before the next batch failed: ${error.message}`);
        }
        throw error;
      }
      importedRows.push(...(data || []));
    }

    setLibrary((current) => [
      ...importedRows.map((row) => fromDatabase({ ...row, collection_ids: [] })),
      ...current
    ]);
    await supabase.from("activity_events").insert({
      user_id: user.id,
      event_type: "added",
      payload: {
        source: "anilist_import",
        count: importedRows.length,
        title: `Imported ${importedRows.length} AniList titles`
      }
    });
    return { message: `Imported ${importedRows.length.toLocaleString()} titles into your library.` };
  }

  async function updateEntry(id, updates) {
    const entry = library.find((item) => String(item.anilistId) === String(id));
    if (!entry?.dbId) return;
    const dbUpdates = { ...updates };
    if (Object.prototype.hasOwnProperty.call(dbUpdates, "seasonData")) {
      dbUpdates.season_data = dbUpdates.seasonData;
      delete dbUpdates.seasonData;
    }
    const { error } = await supabase.from("library_items").update(dbUpdates).eq("id", entry.dbId);
    if (error) {
      notify(error.message);
      return;
    }
    setLibrary((current) =>
      current.map((item) =>
        String(item.anilistId) === String(id)
          ? { ...item, ...updates, updatedAt: Date.now() }
          : item
      )
    );
  }

  async function removeEntry(id) {
    const entry = library.find((item) => String(item.anilistId) === String(id));
    if (entry?.dbId) {
      const { error } = await supabase.from("library_items").delete().eq("id", entry.dbId);
      if (error) {
        notify(error.message);
        return;
      }
    }
    setLibrary((current) => current.filter((item) => String(item.anilistId) !== String(id)));
    setSelectedItem(null);
    notify("Removed from library");
  }

  async function openTracking(media) {
    setTrackingLoading(true);
    try {
      const prepared =
        media.type === "ANIME" || media.type === "TV"
          ? await resolveAnimeSeries(media, {
              anilistEnabled: platformConfig.anilistEnabled !== false,
              seasonGroupingEnabled: platformConfig.seasonGroupingEnabled !== false
            })
          : media.primarySource && media.primarySource !== "anilist" && media.primarySource !== "custom"
            ? await fetchExternalMediaDetails(media)
            : media;
      setTrackingItem(prepared);
      setTrackingStatus("PLANNING");
      setTrackingProgress(0);
      setTrackingSeasonProgress(
        Object.fromEntries((prepared.seasonData || []).map((season) => [season.id, 0]))
      );
      setTrackingCollectionIds([]);
    } catch (err) {
      notify(err.message || "Could not load title information.");
    } finally {
      setTrackingLoading(false);
    }
  }

  async function saveTracking(event) {
    event.preventDefault();
    const isSeasonSeries =
      (trackingItem.type === "ANIME" && ["TV", "TV_SHORT"].includes(trackingItem.format)) ||
      (trackingItem.type === "TV" && (trackingItem.seasonData || []).length > 0);
    const seasonData = isSeasonSeries
      ? (trackingItem.seasonData || []).map((season) => ({
          ...season,
          progress: Math.min(
            Number(season.episodes) || Infinity,
            Math.max(0, Number(trackingSeasonProgress[season.id]) || 0)
          )
        }))
      : [];
    const progress = isSeasonSeries
      ? seasonData.reduce((sum, season) => sum + (Number(season.progress) || 0), 0)
      : Math.max(0, Number(trackingProgress) || 0);
    await addToLibrary(trackingItem, trackingStatus, progress, seasonData, trackingCollectionIds);
    setTrackingItem(null);
  }

  async function signOut() {
    const { error } = await signOutEverywhere();
    if (error) {
      notify(error.message);
      return;
    }
    setAccountMenuOpen(false);
  }

  async function addAnotherAccount(session) {
    const { data, error: currentError } = await supabase.auth.getSession();
    if (currentError) {
      notify(currentError.message);
      return;
    }
    if (data.session && !(await saveAccountSession(data.session))) {
      notify("Couldn't save the current login on this device.");
      return;
    }
    if (!(await saveAccountSession(session))) {
      notify("Couldn't save this account on the device.");
      return;
    }
    const { error } = await supabase.auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token
    });
    const pendingClient = getPendingAccountClient();
    await pendingClient.auth.signOut({ scope: "local" });
    if (error) {
      notify(error.message);
      return;
    }
    setAccountAddOpen(false);
    notify("Account saved on this device");
  }

  async function openAccountPicker() {
    const accounts = await listSavedAccounts(user);
    setSavedAccounts(accounts);
    setAccountPickerOpen(true);
    setAccountMenuOpen(false);
  }

  async function chooseAccount(account) {
    if (account.userId === user.id) {
      setAccountPickerOpen(false);
      return;
    }
    const { error } = await switchToSavedAccount(account.userId);
    if (error) {
      notify(error.message || "This account needs you to sign in again.");
      return;
    }
    setAccountPickerOpen(false);
    notify("Account switched");
  }

  async function forgetAccount(account) {
    const { error } = await removeSavedAccount(account.userId);
    if (error) {
      notify(error.message);
      return;
    }
    setSavedAccounts(await listSavedAccounts(user));
  }

  async function submitContentReport(event) {
    event.preventDefault();
    if (!reportTarget || reportBusy) return;
    setReportBusy(true);
    const { data, error } = await supabase.functions.invoke("submit-content-report", {
      body: { ...reportTarget, reason: reportReason, details: reportDetails.trim() }
    });
    setReportBusy(false);
    if (error || data?.error) {
      notify(data?.error || error?.message || "Could not submit your report.");
      return;
    }
    setReportTarget(null);
    setReportDetails("");
    setReportReason("Incorrect information");
    notify("Report submitted");
  }

  async function createCollection(event) {
    event.preventDefault();
    if (!collectionName.trim()) return;
    if (editingCollection) {
      const { data, error } = await supabase
        .from("collections")
        .update({ name: collectionName.trim(), description: collectionDescription.trim() })
        .eq("id", editingCollection.id)
        .select("*")
        .single();
      if (error) {
        notify(error.message);
        return;
      }
      setCollections((current) =>
        current.map((item) => (item.id === data.id ? { ...item, ...data } : item))
      );
      setEditingCollection(null);
      setCollectionModal(false);
      setCollectionName("");
      setCollectionDescription("");
      notify("Collection updated");
      return;
    }
    const { data: collection, error } = await supabase
      .from("collections")
      .insert({
        user_id: user.id,
        name: collectionName.trim(),
        description: collectionDescription.trim(),
        visibility: "private"
      })
      .select("*")
      .single();
    if (error) {
      notify(error.message);
      return;
    }
    setCollections((current) => [{ ...collection, createdAt: Date.now() }, ...current]);
    await supabase.from("activity_events").insert({
      user_id: user.id,
      event_type: "collection_created",
      collection_id: collection.id,
      payload: { name: collection.name }
    });
    setCollectionName("");
    setCollectionDescription("");
    setCollectionModal(false);
    setActiveCollection(collection.id);
    setPage("library");
    notify("Collection created");
  }

  async function deleteCollection(collection) {
    if (!window.confirm("Delete this collection? Titles in your library will not be deleted.")) return;
    const { error } = await supabase.from("collections").delete().eq("id", collection.id);
    if (error) {
      notify(error.message);
      return;
    }
    setCollections((current) => current.filter((item) => item.id !== collection.id));
    setLibrary((current) =>
      current.map((item) => ({
        ...item,
        collectionIds: (item.collectionIds || []).filter((id) => id !== collection.id)
      }))
    );
    if (activeCollection === collection.id) setActiveCollection(null);
    notify("Collection deleted");
  }

  async function updateCollectionVisibility(collection, visibility) {
    const { error } = await supabase
      .from("collections")
      .update({ visibility })
      .eq("id", collection.id);
    if (error) {
      notify(error.message);
      return;
    }
    setCollections((current) =>
      current.map((item) => (item.id === collection.id ? { ...item, visibility } : item))
    );
    notify("Collection visibility updated");
  }

  function editCollection(collection) {
    setEditingCollection(collection);
    setCollectionName(collection.name);
    setCollectionDescription(collection.description || "");
    setCollectionModal(true);
  }

  async function toggleCollection(entry, collectionId) {
    if (!entry.dbId) return;
    const ids = entry.collectionIds || [];
    if (ids.includes(collectionId)) {
      const { error } = await supabase
        .from("collection_items")
        .delete()
        .eq("collection_id", collectionId)
        .eq("library_item_id", entry.dbId);
      if (error) {
        notify(error.message);
        return;
      }
    } else {
      const { error } = await supabase
        .from("collection_items")
        .insert({ collection_id: collectionId, library_item_id: entry.dbId, user_id: user.id });
      if (error) {
        notify(error.message);
        return;
      }
    }
    setLibrary((current) =>
      current.map((item) =>
        String(item.anilistId) === String(entry.anilistId)
          ? {
              ...item,
              collectionIds: ids.includes(collectionId)
                ? ids.filter((id) => id !== collectionId)
                : [...ids, collectionId]
            }
          : item
      )
    );
  }

  const navItems = [
    { id: "discover", label: "Discover", icon: Compass },
    { id: "games", label: "Games", icon: Gamepad2 },
    { id: "library", label: "My Library", icon: Library },
    { id: "collections", label: "Collections", icon: Grid2X2 },
    { id: "members", label: "Members", icon: Users }
  ];
  if (adminAccess) navItems.push({ id: "admin", label: "Admin", icon: ShieldCheck });

  if (!authReady) {
    return (
      <main className="auth-screen">
        <div className="glass-card auth-loading">Loading LumenLists…</div>
      </main>
    );
  }
  if (!user) return <AuthScreen allowSignups={platformConfig.registrationEnabled} />;

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="site-header-inner">
          <a
            className="brand"
            href="#"
            onClick={(e) => {
              e.preventDefault();
              setPage("discover");
              setActiveCollection(null);
            }}
            aria-label="LumenLists home"
          >
            <span className="brand-mark">
              <Aperture size={18} strokeWidth={1.8} />
            </span>
            <span className="brand-word">
              lumen<span>lists</span>
            </span>
          </a>

          <nav className={`main-nav ${mobileMenuOpen ? "main-nav-open" : ""}`}>
            {navItems.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className={`main-nav-link ${page === id ? "active" : ""}`}
                onClick={() => {
                  setPage(id);
                  if (id === "games") {
                    setMediaType("GAME");
                    setQuery("");
                    setCatalogGenre("");
                    setCatalogYear("");
                    setCatalogFormat("");
                  } else if (id === "discover" && mediaType === "GAME") {
                    setMediaType("ANIME");
                  }
                  setActiveCollection(null);
                  setMobileMenuOpen(false);
                  setNotificationMenuOpen(false);
                }}
              >
                <Icon size={15} />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="btn-primary header-add-btn"
              onClick={() => setCustomMediaOpen(true)}
              title="Add custom title"
            >
              <Plus size={15} />
              <span>Add title</span>
            </button>

            <div className="notification-menu-wrap">
              <button
                className={`icon-btn ${notificationMenuOpen ? "is-open" : ""}`}
                aria-label="Updates and notifications"
                title="Updates"
                aria-expanded={notificationMenuOpen}
                onClick={() => {
                  setNotificationMenuOpen((v) => !v);
                  setAccountMenuOpen(false);
                }}
              >
                <Bell size={18} />
              </button>
              {notificationMenuOpen && (
                <div className="glass-popover notification-dropdown">
                  <div className="popover-head">
                    <div>
                      <strong>Updates</strong>
                      <small>Activity and account notices</small>
                    </div>
                    <button
                      className="icon-btn"
                      aria-label="Close updates"
                      onClick={() => setNotificationMenuOpen(false)}
                    >
                      <X size={15} />
                    </button>
                  </div>
                  <div className="segmented-tabs notification-tabs" role="tablist" aria-label="Updates">
                    <button
                      className={communityTab === "activity" ? "active" : ""}
                      role="tab"
                      aria-selected={communityTab === "activity"}
                      onClick={() => setCommunityTab("activity")}
                    >
                      <Sparkles size={13} /> Activity
                    </button>
                    <button
                      className={communityTab === "notifications" ? "active" : ""}
                      role="tab"
                      aria-selected={communityTab === "notifications"}
                      onClick={() => setCommunityTab("notifications")}
                    >
                      <Bell size={13} /> Alerts
                    </button>
                  </div>
                  <div className="notification-dropdown-body">
                    {communityTab === "activity" ? (
                      <CommunityPages
                        page="feed"
                        embedded
                        user={user}
                        profile={profile}
                        library={library}
                        collections={collections}
                        onNotify={notify}
                        onProfileUpdate={setProfile}
                        onNavigate={(nextPage, nextUsername) => {
                          setCommunityUsername(nextUsername || "");
                          setPage(nextPage);
                          setNotificationMenuOpen(false);
                        }}
                      />
                    ) : (
                      <p className="muted-copy">You're all caught up.</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="account-menu-wrap">
              <button
                className={`icon-btn ${accountMenuOpen ? "is-open" : ""}`}
                aria-label="Account menu"
                title="Account"
                onClick={() => {
                  setAccountMenuOpen((v) => !v);
                  setNotificationMenuOpen(false);
                }}
              >
                <UserRound size={18} />
              </button>
              {accountMenuOpen && (
                <div className="glass-popover account-menu">
                  <div className="account-menu-identity">
                    <strong>{profile?.display_name || profile?.username || user.email}</strong>
                    <small>@{profile?.username || "member"}</small>
                  </div>
                  <button
                    onClick={() => {
                      setPage("profile");
                      setAccountMenuOpen(false);
                    }}
                  >
                    <UserRound size={14} /> Profile
                  </button>
                  <button
                    onClick={() => {
                      setPage("settings");
                      setAccountMenuOpen(false);
                    }}
                  >
                    <Settings2 size={14} /> Settings
                  </button>
                  <button
                    onClick={() => {
                      setAccountMenuOpen(false);
                      setIntegrationsOpen(true);
                    }}
                  >
                    <Layers size={14} /> Catalog APIs
                  </button>
                  <button
                    onClick={() => {
                      setAccountMenuOpen(false);
                      setAnilistImportOpen(true);
                    }}
                  >
                    <Import size={14} /> Import from AniList
                  </button>
                  <button
                    onClick={() => {
                      setAccountMenuOpen(false);
                      setReportTarget({ targetType: "platform" });
                    }}
                  >
                    <Flag size={14} /> Report a problem
                  </button>
                  <div className="popover-divider" />
                  <button onClick={openAccountPicker}>
                    <ArrowLeftRight size={14} /> Switch account
                  </button>
                  <button className="danger-link" onClick={signOut}>
                    <LogOut size={14} /> Sign out
                  </button>
                </div>
              )}
            </div>

            <button
              className="icon-btn mobile-nav-toggle"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {platformConfig.announcementEnabled && platformConfig.announcementText && (
          <div className="glass-card platform-announcement">
            <strong>Notice</strong>
            <p>{platformConfig.announcementText}</p>
          </div>
        )}

        {page === "admin" && <AdminPanel user={user} onNotify={notify} />}

        {(page === "discover" || page === "games") && (
          <section className="page-section discover-page">
            {spotlightItem && !loading && !error && (
              <section className="discover-spotlight" aria-label="Featured title">
                {resolveMediaBanner(spotlightItem, spotlightItem) ? (
                  <img
                    className="discover-spotlight-banner"
                    src={resolveMediaBanner(spotlightItem, spotlightItem)}
                    alt=""
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div
                    className="discover-spotlight-banner"
                    style={{
                      background: spotlightItem.coverPalette
                        ? `radial-gradient(ellipse at 72% 24%, ${spotlightItem.coverPalette[1]}, transparent 58%), linear-gradient(125deg, ${spotlightItem.coverPalette[1]} 0%, #0d1624 58%, #090f18 100%)`
                        : undefined
                    }}
                  />
                )}
                <div className="discover-spotlight-shade" aria-hidden="true" />

                <div className="discover-spotlight-inner">
                  <button
                    type="button"
                    className="discover-spotlight-poster-btn"
                    onClick={() => setFullPageItem(spotlightItem)}
                    aria-label={`Open ${getMediaDisplayTitle(spotlightItem)}`}
                  >
                    <MediaPosterArt media={spotlightItem} className="discover-spotlight-poster" />
                  </button>

                  <div className="discover-spotlight-copy">
                    <div className="spotlight-meta-line">
                      <span>{activeMediaMeta.singular}</span>
                      <span>·</span>
                      <span>{activeMediaMeta.sourceLabel}</span>
                      {spotlightItem.seasonYear && (
                        <>
                          <span>·</span>
                          <span>{spotlightItem.seasonYear}</span>
                        </>
                      )}
                      {spotlightItem.averageScore && (
                        <>
                          <span>·</span>
                          <span>★ {(spotlightItem.averageScore / 10).toFixed(1)}</span>
                        </>
                      )}
                    </div>
                    <h1>{getMediaDisplayTitle(spotlightItem)}</h1>
                    {spotlightItem.title?.native && (
                      <div className="spotlight-native">{spotlightItem.title.native}</div>
                    )}
                    {spotlightItem.description && (
                      <p className="spotlight-desc">
                        {cleanMediaText(spotlightItem.description)}
                      </p>
                    )}
                    <div className="spotlight-actions">
                      {addedIds.has(spotlightItem.id) || addedIds.has(String(spotlightItem.id)) ? (
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => setPage("library")}
                        >
                          <Check size={16} /> In library
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => openTracking(spotlightItem)}
                        >
                          <Plus size={16} /> Add to list
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => setFullPageItem(spotlightItem)}
                      >
                        <Maximize2 size={14} /> Details
                      </button>

                      {spotlightPool.length > 1 && (
                        <div className="spotlight-pager" aria-label="Featured pager">
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label="Previous featured"
                            onClick={() =>
                              setSpotlightIndex(
                                (i) => (i - 1 + spotlightPool.length) % spotlightPool.length
                              )
                            }
                          >
                            <ChevronLeft size={16} />
                          </button>
                          <span>
                            {spotlightIndex + 1} / {spotlightPool.length}
                          </span>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label="Next featured"
                            onClick={() =>
                              setSpotlightIndex((i) => (i + 1) % spotlightPool.length)
                            }
                          >
                            <ChevronRight size={16} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}

            <section className="glass-card discover-controls-card">
              <div className="discover-top-row">
                <div className="segmented-tabs media-switch" role="tablist" aria-label="Media type">
                  {MEDIA_TYPES.map((type) => (
                    <button
                      key={type.value}
                      role="tab"
                      aria-selected={mediaType === type.value}
                      className={mediaType === type.value ? "active" : ""}
                      onClick={() => handleMediaTypeChange(type.value)}
                    >
                      <MediaTypeIcon type={type.value} size={14} />
                      <span>{type.label}</span>
                    </button>
                  ))}
                </div>

                <div className="discover-source-actions">
                  <button
                    type="button"
                    className="btn-ghost compact-btn"
                    onClick={() => setIntegrationsOpen(true)}
                  >
                    <Layers size={14} />
                    <span>{activeMediaMeta.sourceLabel} API</span>
                  </button>
                </div>
              </div>

              <div className="discover-filter-bar">
                <div className="search-field discover-search-field">
                  <Search size={17} />
                  <input
                    id="catalog-search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={`Search ${activeMediaMeta.label.toLowerCase()}…`}
                  />
                  {query && (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setQuery("")}
                      aria-label="Clear search"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                <select
                  className="glass-input filter-select"
                  aria-label="Filter by genre"
                  value={catalogGenre}
                  onChange={(e) => setCatalogGenre(e.target.value)}
                >
                  <option value="">All genres</option>
                  {activeMediaMeta.genres.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>

                <input
                  className="glass-input filter-year"
                  type="number"
                  aria-label="Filter by year"
                  min="1800"
                  max={new Date().getFullYear() + 2}
                  placeholder="Year"
                  value={catalogYear}
                  onChange={(e) => setCatalogYear(e.target.value)}
                />

                <select
                  className="glass-input filter-select"
                  aria-label="Filter by format"
                  value={catalogFormat}
                  onChange={(e) => setCatalogFormat(e.target.value)}
                >
                  <option value="">All formats</option>
                  {activeMediaMeta.formats.map((v) => (
                    <option key={v} value={v}>
                      {v.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>

                {(catalogGenre || catalogYear || catalogFormat) && (
                  <button
                    type="button"
                    className="btn-ghost compact-btn"
                    onClick={() => {
                      setCatalogGenre("");
                      setCatalogYear("");
                      setCatalogFormat("");
                    }}
                  >
                    Reset
                  </button>
                )}
              </div>
            </section>

            <div className="section-head-row">
              <div>
                <h2>
                  {query.trim()
                    ? `Results for “${query.trim()}”`
                    : `Trending ${activeMediaMeta.label.toLowerCase()}`}
                </h2>
              </div>
              <span className="header-meta-count">
                {loading ? "Loading…" : `${results.length} titles`}
              </span>
            </div>

            {error && (
              <div className="glass-card empty-state-card">
                <CircleHelp size={20} />
                <strong>Catalog unavailable</strong>
                <p className="muted-copy">{error}</p>
                <button className="btn-ghost" onClick={() => setQuery((q) => q + " ")}>
                  Retry
                </button>
              </div>
            )}

            {loading && (
              <div className="media-grid">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div className="media-skeleton" key={i}>
                    <div />
                    <span />
                    <small />
                  </div>
                ))}
              </div>
            )}

            {!loading && !error && results.length === 0 && (
              <div className="glass-card empty-state-card">
                <Search size={22} />
                <strong>No titles found</strong>
                <p className="muted-copy">
                  Adjust your filters or add a custom {activeMediaMeta.singular.toLowerCase()} directly
                  to your library.
                </p>
                <button className="btn-primary" onClick={() => setCustomMediaOpen(true)}>
                  <Plus size={15} /> Add custom title
                </button>
              </div>
            )}

            {!loading && !error && results.length > 0 && (
              <div className="media-grid">
                {results.map((media) => (
                  <MediaCard
                    key={`${media.type}:${media.id}`}
                    media={media}
                    added={addedIds.has(media.id) || addedIds.has(String(media.id))}
                    onAdd={() => addToLibrary(media, media.type === "GAME" ? "PLANNING" : "COMPLETED")}
                    onOpen={() => setSelectedItem(media)}
                  />
                ))}
              </div>
            )}

            {canLoadMore && !loading && (
              <div className="load-more-wrap">
                <button
                  className="btn-ghost"
                  onClick={loadMoreCatalog}
                  disabled={catalogMoreLoading}
                >
                  {catalogMoreLoading ? "Loading…" : "Load more"}
                  <ArrowDown size={15} />
                </button>
              </div>
            )}
          </section>
        )}

        {page === "library" && (
          <section className="page-section library-page">
            <div className="page-header-bar">
              <div>
                <h1>My Library</h1>
                <p>Track progress, scores, and personal collections across all six media types.</p>
              </div>
              <div className="header-btn-group">
                <div className="segmented-tabs view-mode-toggle" aria-label="Library view mode">
                  <button
                    type="button"
                    className={libraryViewMode === "list" ? "active" : ""}
                    onClick={() => setLibraryViewMode("list")}
                    title="List view"
                  >
                    <LayoutList size={15} /> List
                  </button>
                  <button
                    type="button"
                    className={libraryViewMode === "grid" ? "active" : ""}
                    onClick={() => setLibraryViewMode("grid")}
                    title="Poster grid view"
                  >
                    <Grid2X2 size={15} /> Grid
                  </button>
                </div>
                <button className="btn-primary" onClick={() => setCustomMediaOpen(true)}>
                  <Plus size={15} /> Add custom
                </button>
              </div>
            </div>

            <div className="library-stats-grid">
              <div className="glass-card stat-tile">
                <span>Total entries</span>
                <strong>{libraryStats.total}</strong>
              </div>
              <div className="glass-card stat-tile">
                <span>Completed</span>
                <strong>{libraryStats.completed}</strong>
              </div>
              <div className="glass-card stat-tile">
                <span>Mean score</span>
                <strong>{libraryStats.meanScore}</strong>
              </div>
              {MEDIA_TYPES.map((type) => (
                <button
                  key={type.value}
                  type="button"
                  className={`glass-card stat-tile stat-tile-filter ${
                    libraryMediaFilter === type.value ? "active" : ""
                  }`}
                  onClick={() =>
                    setLibraryMediaFilter((current) =>
                      current === type.value ? "ALL" : type.value
                    )
                  }
                >
                  <span>{type.label}</span>
                  <strong>{libraryStats.byType[type.value] || 0}</strong>
                </button>
              ))}
            </div>

            <section className="glass-card panel-block">
              {activeCollection && (
                <div className="collection-context-bar">
                  <button className="btn-ghost compact-btn" onClick={() => setActiveCollection(null)}>
                    <ChevronLeft size={14} /> All titles
                  </button>
                  <span>
                    Collection:{" "}
                    <strong>
                      {collections.find((c) => c.id === activeCollection)?.name || "Selected list"}
                    </strong>
                  </span>
                </div>
              )}

              <div className="library-toolbar-row">
                <div className="search-field library-search-field">
                  <Search size={16} />
                  <input
                    value={libraryQuery}
                    onChange={(e) => setLibraryQuery(e.target.value)}
                    placeholder={
                      activeCollection ? "Search this collection…" : "Filter library by title or creator…"
                    }
                  />
                  {libraryQuery && (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setLibraryQuery("")}
                      aria-label="Clear filter"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                <select
                  className="glass-input filter-select"
                  aria-label="Sort library"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="UPDATED">Recently updated</option>
                  <option value="TITLE">Title A–Z</option>
                  <option value="SCORE">Highest score</option>
                </select>
              </div>

              <div className="library-filter-strips">
                <div className="segmented-tabs" role="tablist" aria-label="Filter by medium">
                  <button
                    role="tab"
                    aria-selected={libraryMediaFilter === "ALL"}
                    className={libraryMediaFilter === "ALL" ? "active" : ""}
                    onClick={() => setLibraryMediaFilter("ALL")}
                  >
                    All ({collectionLibrary.length})
                  </button>
                  {MEDIA_TYPES.map((type) => {
                    const count = collectionLibrary.filter((x) => x.type === type.value).length;
                    return (
                      <button
                        key={type.value}
                        role="tab"
                        aria-selected={libraryMediaFilter === type.value}
                        className={libraryMediaFilter === type.value ? "active" : ""}
                        onClick={() => setLibraryMediaFilter(type.value)}
                      >
                        {type.label} ({count})
                      </button>
                    );
                  })}
                </div>

                <div className="tab-bar status-tabs">
                  {[
                    { value: "ALL", label: "All", count: mediaFilteredLibrary.length },
                    ...STATUSES.map((s) => ({
                      ...s,
                      count: mediaFilteredLibrary.filter((x) => x.status === s.value).length
                    }))
                  ].map((s) => (
                    <button
                      key={s.value}
                      className={statusFilter === s.value ? "active" : ""}
                      onClick={() => setStatusFilter(s.value)}
                    >
                      {s.label} · {s.count}
                    </button>
                  ))}
                </div>
              </div>

              {workspaceLoading ? (
                <div className="empty-state-inline">Loading your saved titles…</div>
              ) : libraryItems.length === 0 ? (
                <div className="empty-state-inline">
                  <Library size={22} />
                  <h3>{library.length ? "Nothing matches this filter" : "Your library is empty"}</h3>
                  <p className="muted-copy">
                    {library.length
                      ? "Try switching status or medium filters."
                      : "Discover anime, manga, TV shows, movies, and books to start building your list."}
                  </p>
                  <div className="header-btn-group">
                    <button className="btn-primary" onClick={() => setPage("discover")}>
                      <Compass size={15} /> Discover catalog
                    </button>
                    <button className="btn-ghost" onClick={() => setCustomMediaOpen(true)}>
                      <Plus size={15} /> Add custom
                    </button>
                  </div>
                </div>
              ) : libraryViewMode === "grid" ? (
                <div className="media-grid library-poster-grid">
                  {libraryItems.map((entry) => {
                    const total = getMediaProgressTotal(entry);
                    const pct = total ? Math.min(100, Math.round(((entry.progress || 0) / total) * 100)) : 0;
                    return (
                      <article className="media-card library-grid-card" key={`${entry.type}:${entry.anilistId}`}>
                        <div className="poster-wrap">
                          <button
                            className="media-poster-button"
                            onClick={() => setSelectedItem(entry)}
                            aria-label={`Open ${getMediaDisplayTitle(entry)}`}
                          >
                            <MediaPosterArt media={entry} className="media-poster" />
                            {entry.score && (
                              <span className="poster-score">
                                <Star size={11} fill="currentColor" /> {entry.score}
                              </span>
                            )}
                            {total > 0 && (
                              <span className="poster-progress-bar">
                                <i style={{ width: `${pct}%` }} />
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            className="quick-add poster-quick-add"
                            title="Increment progress"
                            onClick={() => {
                              const next = total
                                ? Math.min(total, (entry.progress || 0) + 1)
                                : (entry.progress || 0) + 1;
                              updateEntry(entry.anilistId, { progress: next });
                            }}
                          >
                            <Plus size={16} />
                          </button>
                        </div>
                        <div className="media-card-info">
                          <button className="media-title" onClick={() => setSelectedItem(entry)}>
                            {getMediaDisplayTitle(entry)}
                          </button>
                          <div className="media-subtitle">
                            {getStatusLabel(entry.status, entry.type)} · {entry.progress || 0}
                            {total ? ` / ${total}` : ""} {getMediaMeta(entry.type).unitShort}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="library-list">
                  {libraryItems.map((entry) => (
                    <LibraryRow
                      key={`${entry.type}:${entry.anilistId}`}
                      entry={entry}
                      collections={collections}
                      onUpdate={(updates) => updateEntry(entry.anilistId, updates)}
                      onOpen={() => setSelectedItem(entry)}
                      onRemove={() => removeEntry(entry.anilistId)}
                      onToggleCollection={(id) => toggleCollection(entry, id)}
                    />
                  ))}
                </div>
              )}
            </section>
          </section>
        )}

        {page === "collections" && (
          <section className="page-section collections-page">
            <div className="page-header-bar">
              <div>
                <h1>Collections</h1>
                <p>Curate cross-media lists combining anime, manga, TV shows, movies, and books.</p>
              </div>
              <button
                className="btn-primary"
                onClick={() => {
                  setEditingCollection(null);
                  setCollectionName("");
                  setCollectionDescription("");
                  setCollectionModal(true);
                }}
              >
                <Plus size={15} /> New collection
              </button>
            </div>

            {collections.length === 0 ? (
              <div className="glass-card empty-state-card">
                <Grid2X2 size={22} />
                <strong>No collections yet</strong>
                <p className="muted-copy">
                  Create your first custom list to organize favorites across any medium.
                </p>
                <button className="btn-primary" onClick={() => setCollectionModal(true)}>
                  <Plus size={15} /> Create collection
                </button>
              </div>
            ) : (
              <div className="collections-grid">
                {collections.map((collection) => {
                  const entries = library.filter((entry) =>
                    (entry.collectionIds || []).includes(collection.id)
                  );
                  const count = entries.length;
                  const mediaLabels = Array.from(
                    new Set(entries.map((entry) => getMediaMeta(entry.type).label))
                  );
                  return (
                    <article className="glass-card collection-card" key={collection.id}>
                      <button
                        className="collection-card-open"
                        onClick={() => {
                          setActiveCollection(collection.id);
                          setPage("library");
                        }}
                      >
                        <div className="collection-mosaic" aria-hidden="true">
                          {[0, 1, 2, 3].map((slot) => {
                            const item = entries[slot];
                            return (
                              <div className="collection-mosaic-cell" key={slot}>
                                {item ? (
                                  <MediaPosterArt media={item} variant="thumb" />
                                ) : (
                                  <Bookmark size={14} />
                                )}
                              </div>
                            );
                          })}
                        </div>
                        <div className="collection-card-body">
                          <div className="collection-card-top">
                            <strong>{collection.name}</strong>
                            <ArrowUpRight size={16} />
                          </div>
                          <p>{collection.description || "Personal collection"}</p>
                          <small>
                            {count} {count === 1 ? "title" : "titles"}
                            {mediaLabels.length ? ` · ${mediaLabels.slice(0, 3).join(", ")}` : ""}
                          </small>
                        </div>
                      </button>

                      <div className="collection-card-footer">
                        <select
                          className="glass-input compact-select"
                          aria-label="Collection visibility"
                          value={collection.visibility || "private"}
                          onChange={(e) => updateCollectionVisibility(collection, e.target.value)}
                        >
                          <option value="private">Private</option>
                          <option value="unlisted">Unlisted</option>
                          <option value="public">Public</option>
                        </select>
                        <div className="header-btn-group">
                          <button
                            type="button"
                            className="btn-ghost compact-btn"
                            onClick={() => editCollection(collection)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-ghost compact-btn danger-btn"
                            onClick={() => deleteCollection(collection)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {["profile", "profile-edit", "members", "member-profile", "settings"].includes(page) && (
          <CommunityPages
            page={page}
            username={communityUsername}
            user={user}
            profile={profile}
            library={library}
            collections={collections}
            onNotify={notify}
            onProfileUpdate={setProfile}
            onOpenLibraryCollection={(id) => {
              setActiveCollection(id);
              setPage("library");
            }}
            onReportMember={(targetProfile) =>
              setReportTarget({
                targetType: "profile",
                targetId: targetProfile.id,
                targetUserId: targetProfile.id,
                title: targetProfile.display_name || targetProfile.username
              })
            }
            onNavigate={(nextPage, nextUsername) => {
              setCommunityUsername(nextUsername || "");
              setPage(nextPage);
            }}
          />
        )}

        <footer className="site-footer">
          <span className="footer-brand">
            <Aperture size={14} /> LumenLists
          </span>
          <span>Anime, manga, TV shows, movies, books & games · v{APP_VERSION}</span>
          <div className="footer-links">
            <button type="button" className="text-link-btn" onClick={() => setIntegrationsOpen(true)}>
              Connected APIs
            </button>
            {adminAccess && (
              <button type="button" className="text-link-btn" onClick={() => setPage("admin")}>
                <ShieldCheck size={13} /> Admin
              </button>
            )}
          </div>
        </footer>
      </main>

      {customMediaOpen && (
        <CustomMediaModal
          defaultType={mediaType}
          onClose={() => setCustomMediaOpen(false)}
          onSave={(media, status, progress) =>
            addToLibrary(media, status, progress, media.seasonData || [], [])
          }
        />
      )}

      {integrationsOpen && (
        <IntegrationsModal
          activeMediaType={mediaType}
          onSelectMediaType={(nextType) => {
            handleMediaTypeChange(nextType);
          }}
          onOpenCustomAdd={() => setCustomMediaOpen(true)}
          onClose={() => setIntegrationsOpen(false)}
        />
      )}

      {anilistImportOpen && (
        <AniListImportModal
          existingIds={library.filter((entry) => (entry.primarySource || "anilist") === "anilist").map((entry) => String(entry.anilistId ?? entry.id))}
          onImport={importAniListEntries}
          onClose={() => setAnilistImportOpen(false)}
        />
      )}

      {reportTarget && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !reportBusy) setReportTarget(null);
          }}
        >
          <form className="glass-modal" onSubmit={submitContentReport}>
            <div className="modal-header-row">
              <div>
                <h2>{reportTarget.targetType === "platform" ? "Report a problem" : "Submit report"}</h2>
                <p>
                  {reportTarget.title
                    ? `Reporting: ${reportTarget.title}`
                    : "Let us know what needs attention."}
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setReportTarget(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <label className="field-label" htmlFor="report-reason">
              Reason
            </label>
            <select
              id="report-reason"
              className="glass-input"
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
            >
              <option>Incorrect information</option>
              <option>Bug or technical issue</option>
              <option>Harassment or abuse</option>
              <option>Spam or misleading</option>
              <option>Inappropriate content</option>
              <option>Copyright concern</option>
              <option>Safety concern</option>
              <option>Other</option>
            </select>
            <label className="field-label" htmlFor="report-details">
              Details (optional)
            </label>
            <textarea
              id="report-details"
              className="glass-input glass-textarea"
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              maxLength={1000}
              rows={4}
              placeholder="Describe what happened or what needs fixing…"
            />
            <div className="modal-actions">
              <button type="button" className="btn-ghost" onClick={() => setReportTarget(null)}>
                Cancel
              </button>
              <button className="btn-primary" disabled={reportBusy}>
                <CheckCircle2 size={15} /> {reportBusy ? "Submitting…" : "Submit report"}
              </button>
            </div>
          </form>
        </div>
      )}

      {trackingLoading && (
        <div className="modal-backdrop">
          <div className="glass-modal compact-modal">
            <h2>Loading title details…</h2>
            <p className="muted-copy">Fetching episodes, seasons, and metadata.</p>
          </div>
        </div>
      )}

      {selectedStudio && (
        <StudioDetail
          studio={selectedStudio}
          onClose={() => setSelectedStudio(null)}
          onOpenMedia={(media) => {
            setSelectedStudio(null);
            setSelectedItem(media);
          }}
        />
      )}

      {selectedItem && (
        <MediaDetail
          media={selectedItem}
          inLibrary={
            addedIds.has(selectedItem.id) ||
            addedIds.has(String(selectedItem.id || selectedItem.anilistId))
          }
          onClose={() => setSelectedItem(null)}
          onFullPage={() => setFullPageItem(selectedItem)}
          onStudioClick={(studio) => setSelectedStudio(studio)}
          onAdd={() => openTracking(selectedItem)}
          onReport={() => {
            const target = selectedItem.dbId
              ? { targetType: "library_item", targetId: selectedItem.dbId }
              : {
                  targetType: "catalog_entry",
                  targetExternalId: `${selectedItem.type || "ANIME"}:${selectedItem.id}`
                };
            setSelectedItem(null);
            setReportTarget({
              ...target,
              title: getMediaDisplayTitle(selectedItem) || "Selected catalog entry"
            });
          }}
        />
      )}

      {fullPageItem && (
        <MediaFullPage
          media={fullPageItem}
          inLibrary={
            addedIds.has(fullPageItem.id) ||
            addedIds.has(String(fullPageItem.id || fullPageItem.anilistId))
          }
          onClose={() => setFullPageItem(null)}
          onAdd={() => openTracking(fullPageItem)}
          onReport={() => {
            const target = fullPageItem.dbId
              ? { targetType: "library_item", targetId: fullPageItem.dbId }
              : {
                  targetType: "catalog_entry",
                  targetExternalId: `${fullPageItem.type || "ANIME"}:${fullPageItem.id}`
                };
            setFullPageItem(null);
            setSelectedItem(null);
            setReportTarget({
              ...target,
              title: getMediaDisplayTitle(fullPageItem) || "Selected catalog entry"
            });
          }}
        />
      )}

      {trackingItem && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setTrackingItem(null);
          }}
        >
          <form className="glass-modal tracking-modal" onSubmit={saveTracking}>
            <div className="tracking-modal-head">
              <div className="tracking-modal-art">
                <MediaPosterArt media={trackingItem} variant="thumb" />
              </div>
              <div className="tracking-modal-title">
                <h2>{getMediaDisplayTitle(trackingItem)}</h2>
                <span>
                  {[
                    getMediaMeta(trackingItem.type).singular,
                    trackingItem.seasonYear,
                    trackingItem.format?.replaceAll("_", " ")
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setTrackingItem(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <label className="field-label">Status</label>
            <div className="status-choice-grid">
              {STATUSES.map((s) => (
                <button
                  type="button"
                  key={s.value}
                  className={trackingStatus === s.value ? "selected" : ""}
                  onClick={() => {
                    setTrackingStatus(s.value);
                    if (s.value === "COMPLETED") {
                      if (
                        (trackingItem.type === "ANIME" || trackingItem.type === "TV") &&
                        trackingItem.seasonData?.length
                      ) {
                        setTrackingSeasonProgress(
                          Object.fromEntries(
                            trackingItem.seasonData.map((season) => [
                              season.id,
                              season.episodes || 0
                            ])
                          )
                        );
                      } else {
                        setTrackingProgress(getMediaProgressTotal(trackingItem) || 0);
                      }
                    }
                  }}
                >
                  <span>
                    {s.value === "CURRENT"
                      ? getMediaMeta(trackingItem.type).currentLabel
                      : s.label}
                  </span>
                  {trackingStatus === s.value && <Check size={14} />}
                </button>
              ))}
            </div>

            {((trackingItem.type === "ANIME" && ["TV", "TV_SHORT"].includes(trackingItem.format)) ||
              trackingItem.type === "TV") &&
            trackingItem.seasonData?.length > 0 ? (
              <div className="tracking-block">
                <div className="panel-head-row">
                  <label className="field-label">Season progress</label>
                  <span className="muted-copy">{trackingItem.seasonData.length} seasons</span>
                </div>
                <div className="season-tracking-list">
                  {trackingItem.seasonData.map((season, index) => (
                    <div className="season-tracking-row" key={season.id}>
                      <div className="season-tracking-name">
                        <strong>
                          {season.title?.english ||
                            season.title?.romaji ||
                            `Season ${index + 1}`}
                        </strong>
                        <small>
                          {season.seasonYear || "—"} · {season.episodes || "?"} episodes
                        </small>
                      </div>
                      <div className="season-tracking-input">
                        <input
                          className="glass-input"
                          aria-label={`Episodes watched for season ${index + 1}`}
                          type="number"
                          min="0"
                          max={season.episodes || undefined}
                          value={trackingSeasonProgress[season.id] ?? 0}
                          onChange={(e) =>
                            setTrackingSeasonProgress((current) => ({
                              ...current,
                              [season.id]: e.target.value
                            }))
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="tracking-block">
                <div className="panel-head-row">
                  <label className="field-label" htmlFor="tracking-progress-input">
                    Progress ({getMediaProgressUnit(trackingItem)})
                  </label>
                  <span className="muted-copy">
                    {getMediaProgressTotal(trackingItem)
                      ? `of ${getMediaProgressTotal(trackingItem)}`
                      : "Total unknown"}
                  </span>
                </div>
                <input
                  id="tracking-progress-input"
                  className="glass-input"
                  type="number"
                  min="0"
                  max={getMediaProgressTotal(trackingItem) || undefined}
                  value={trackingProgress}
                  onChange={(e) => setTrackingProgress(e.target.value)}
                />
              </div>
            )}

            {collections.length > 0 && (
              <div className="tracking-block">
                <label className="field-label">Add to collections</label>
                <div className="tracking-collection-options">
                  {collections.map((collection) => (
                    <label key={collection.id}>
                      <input
                        type="checkbox"
                        checked={trackingCollectionIds.includes(collection.id)}
                        onChange={(e) =>
                          setTrackingCollectionIds((current) =>
                            e.target.checked
                              ? [...current, collection.id]
                              : current.filter((id) => id !== collection.id)
                          )
                        }
                      />
                      <span>{collection.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setTrackingItem(null)}
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                <Plus size={15} /> Save to library
              </button>
            </div>
          </form>
        </div>
      )}

      {accountPickerOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setAccountPickerOpen(false);
          }}
        >
          <section className="glass-modal compact-modal">
            <div className="modal-header-row">
              <div>
                <h2>Switch account</h2>
                <p>Select an account saved on this device.</p>
              </div>
              <button
                className="icon-btn"
                onClick={() => setAccountPickerOpen(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="saved-account-list">
              {savedAccounts.map((account) => (
                <button
                  key={account.userId}
                  className={`saved-account-row ${account.userId === user.id ? "current" : ""}`}
                  onClick={() => chooseAccount(account)}
                >
                  <span className="saved-account-avatar">
                    <UserRound size={16} />
                  </span>
                  <span className="saved-account-copy">
                    <strong>
                      {account.displayName || account.username || account.email || "LumenLists account"}
                    </strong>
                    <small>
                      {account.email || (account.username ? `@${account.username}` : "Account")}
                    </small>
                  </span>
                  {account.userId === user.id ? (
                    <span className="saved-account-badge">Current</span>
                  ) : (
                    <ArrowLeftRight size={15} />
                  )}
                </button>
              ))}
              {!savedAccounts.length && (
                <p className="muted-copy">No other accounts saved on this device.</p>
              )}
            </div>
            <div className="modal-actions">
              <button
                className="btn-ghost"
                onClick={() => {
                  setAccountPickerOpen(false);
                  setAccountAddOpen(true);
                }}
              >
                <PlusCircle size={15} /> Add account
              </button>
              <button
                className="btn-ghost"
                onClick={() => {
                  setAccountPickerOpen(false);
                  setAccountManageOpen(true);
                }}
              >
                <Settings2 size={15} /> Manage
              </button>
            </div>
          </section>
        </div>
      )}

      {accountAddOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setAccountAddOpen(false);
          }}
        >
          <div className="account-auth-modal">
            <button
              className="icon-btn account-auth-close"
              onClick={() => setAccountAddOpen(false)}
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <AuthScreen authClient={getPendingAccountClient()} onComplete={addAnotherAccount} />
          </div>
        </div>
      )}

      {accountManageOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setAccountManageOpen(false);
          }}
        >
          <section className="glass-modal compact-modal">
            <div className="modal-header-row">
              <div>
                <h2>Manage accounts</h2>
                <p>Remove saved logins from this browser.</p>
              </div>
              <button
                className="icon-btn"
                onClick={() => setAccountManageOpen(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="saved-account-list">
              {savedAccounts.map((account) => (
                <div className="saved-account-row" key={account.userId}>
                  <span className="saved-account-avatar">
                    <UserRound size={16} />
                  </span>
                  <span className="saved-account-copy">
                    <strong>
                      {account.displayName || account.username || account.email || "Account"}
                    </strong>
                    <small>{account.email || "Saved on device"}</small>
                  </span>
                  {account.userId === user.id ? (
                    <span className="saved-account-badge">Current</span>
                  ) : (
                    <button
                      className="icon-btn danger-btn"
                      onClick={() => forgetAccount(account)}
                      aria-label="Remove saved login"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="modal-actions">
              <button
                className="btn-ghost"
                onClick={() => {
                  setAccountManageOpen(false);
                  openAccountPicker();
                }}
              >
                Back
              </button>
              <button className="btn-primary" onClick={() => setAccountManageOpen(false)}>
                Done
              </button>
            </div>
          </section>
        </div>
      )}

      {collectionModal && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCollectionModal(false);
          }}
        >
          <form className="glass-modal compact-modal" onSubmit={createCollection}>
            <div className="modal-header-row">
              <div>
                <h2>{editingCollection ? "Edit collection" : "New collection"}</h2>
                <p>Group titles across anime, manga, TV shows, movies, and books.</p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setCollectionModal(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <label className="field-label" htmlFor="collection-name">
              Collection name
            </label>
            <input
              id="collection-name"
              className="glass-input"
              autoFocus
              placeholder="e.g. Weekend Watchlist"
              value={collectionName}
              onChange={(e) => setCollectionName(e.target.value)}
              maxLength={48}
            />
            <label className="field-label" htmlFor="collection-description">
              Description (optional)
            </label>
            <textarea
              id="collection-description"
              className="glass-input glass-textarea"
              placeholder="What brings these titles together?"
              value={collectionDescription}
              onChange={(e) => setCollectionDescription(e.target.value)}
              maxLength={120}
            />
            <div className="modal-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setCollectionModal(false);
                  setEditingCollection(null);
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={!collectionName.trim()}
              >
                {editingCollection ? "Save changes" : "Create"}
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div className="toast">
          <Check size={15} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

function MediaCard({ media, added, onAdd, onOpen }) {
  const title = getMediaDisplayTitle(media);
  const meta = getMediaMeta(media.type);
  const line = [
    media.seasonYear,
    media.format?.replaceAll("_", " ") || meta.singular,
    getMediaCreator(media) || media.genres?.[0]
  ]
    .filter(Boolean)
    .slice(0, 3)
    .join(" · ");

  return (
    <article className="media-card">
      <div className="poster-wrap">
        <button className="media-poster-button" onClick={onOpen} aria-label={`View ${title}`}>
          <MediaPosterArt media={media} className="media-poster" />
          {media.averageScore && (
            <span className="poster-score">
              <Star size={11} fill="currentColor" /> {(media.averageScore / 10).toFixed(1)}
            </span>
          )}
        </button>
        <button
          className={`quick-add poster-quick-add ${added ? "is-added" : ""}`}
          onClick={onAdd}
          aria-label={added ? "In library" : `Add ${title}`}
          title={added ? "In library" : "Quick add as completed"}
        >
          {added ? <Check size={15} /> : <Plus size={16} />}
        </button>
      </div>
      <div className="media-card-info">
        <button className="media-title" onClick={onOpen}>
          {title}
        </button>
        <div className="media-subtitle">{line || meta.singular}</div>
      </div>
    </article>
  );
}

function LibraryRow({ entry, collections, onUpdate, onOpen, onRemove, onToggleCollection }) {
  const [assignOpen, setAssignOpen] = useState(false);
  const [seasonBreakdownOpen, setSeasonBreakdownOpen] = useState(false);
  const title = getMediaDisplayTitle(entry);
  const meta = getMediaMeta(entry.type);
  const seasonData = entry.seasonData || [];
  const progressTotal = getMediaProgressTotal(entry);
  const progressUnit = getMediaProgressUnit(entry, true);

  function changeOverallProgress(value) {
    const clamped = progressTotal
      ? Math.min(progressTotal, Math.max(0, Number(value) || 0))
      : Math.max(0, Number(value) || 0);
    if ((entry.type === "ANIME" || entry.type === "TV") && seasonData.length) {
      let remaining = clamped;
      const updated = seasonData.map((season) => {
        const total = Number(season.episodes) || remaining;
        const next = Math.min(total, remaining);
        remaining = Math.max(0, remaining - next);
        return { ...season, progress: next };
      });
      onUpdate({ progress: clamped, seasonData: updated });
    } else {
      onUpdate({ progress: clamped });
    }
  }

  function changeStatus(status) {
    if (status === "COMPLETED" && (entry.type === "ANIME" || entry.type === "TV") && seasonData.length) {
      const completedSeasons = seasonData.map((season) => ({
        ...season,
        progress: Number(season.episodes) || 0
      }));
      onUpdate({
        status,
        seasonData: completedSeasons,
        progress: completedSeasons.reduce((sum, season) => sum + (Number(season.progress) || 0), 0)
      });
    } else if (status === "COMPLETED" && progressTotal) {
      onUpdate({ status, progress: progressTotal });
    } else {
      onUpdate({ status });
    }
  }

  function changeSeasonProgress(seasonId, value) {
    const updated = seasonData.map((season) =>
      season.id === seasonId
        ? {
            ...season,
            progress: Math.min(Number(season.episodes) || Infinity, Math.max(0, Number(value) || 0))
          }
        : season
    );
    onUpdate({
      seasonData: updated,
      progress: updated.reduce((sum, season) => sum + (Number(season.progress) || 0), 0)
    });
  }

  const metaFacts = [
    meta.singular,
    entry.seasonYear,
    seasonData.length > 1
      ? `${seasonData.length} seasons`
      : entry.format?.replaceAll("_", " ")
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className="library-row">
      <button className="library-poster" onClick={onOpen} aria-label={`Open ${title}`}>
        <MediaPosterArt media={entry} variant="thumb" />
      </button>

      <div className="library-title-block">
        <button onClick={onOpen} className="library-title">
          {title}
        </button>
        <span className="library-row-meta">{metaFacts}</span>
        {(entry.type === "ANIME" || entry.type === "TV") && seasonData.length > 1 && (
          <button
            type="button"
            className="text-link-btn season-toggle-btn"
            onClick={() => setSeasonBreakdownOpen((v) => !v)}
          >
            {seasonBreakdownOpen ? "Hide seasons" : `${seasonData.length} seasons`}
            <ChevronDown size={13} />
          </button>
        )}
        {seasonBreakdownOpen && (
          <div className="season-breakdown-editor">
            {seasonData.map((season, index) => (
              <label key={season.id}>
                <span>{season.title?.english || season.title?.romaji || `Season ${index + 1}`}</span>
                <div>
                  <input
                    className="glass-input"
                    type="number"
                    min="0"
                    max={season.episodes || undefined}
                    value={season.progress || 0}
                    onChange={(e) => changeSeasonProgress(season.id, e.target.value)}
                  />
                  <small>/ {season.episodes || "?"}</small>
                </div>
              </label>
            ))}
          </div>
        )}
      </div>

      <div className="entry-tracking-controls">
        <select
          className="glass-input compact-select"
          aria-label="Status"
          value={entry.status}
          onChange={(e) => changeStatus(e.target.value)}
        >
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.value === "CURRENT" ? meta.currentLabel : s.label}
            </option>
          ))}
        </select>

        <div className="progress-stepper">
          <button
            type="button"
            className="stepper-btn"
            aria-label="Decrease progress"
            onClick={() => changeOverallProgress((entry.progress || 0) - 1)}
          >
            <Minus size={13} />
          </button>
          <input
            aria-label={`${getMediaProgressUnit(entry)} progress`}
            type="number"
            min="0"
            max={progressTotal || undefined}
            value={entry.progress || 0}
            onChange={(e) => changeOverallProgress(e.target.value)}
          />
          <span className="stepper-total">
            {progressTotal ? `/ ${progressTotal}` : progressUnit}
          </span>
          <button
            type="button"
            className="stepper-btn"
            aria-label="Increase progress"
            onClick={() => changeOverallProgress((entry.progress || 0) + 1)}
          >
            <Plus size={13} />
          </button>
        </div>

        <select
          className="glass-input compact-select score-select"
          aria-label="Score"
          value={entry.score ?? ""}
          onChange={(e) =>
            onUpdate({ score: e.target.value ? Number(e.target.value) : null })
          }
        >
          <option value="">Score</option>
          {Array.from({ length: 10 }, (_, i) => 10 - i).map((n) => (
            <option key={n} value={n}>
              ★ {n}/10
            </option>
          ))}
        </select>
      </div>

      <div className="library-row-actions">
        <div className="entry-collections">
          <button
            className="icon-btn"
            onClick={() => setAssignOpen((v) => !v)}
            aria-label="Assign to collections"
            title="Collections"
          >
            <Bookmark size={15} fill={(entry.collectionIds || []).length ? "currentColor" : "none"} />
          </button>
          {assignOpen && (
            <div className="glass-popover assignment-menu">
              {collections.length ? (
                collections.map((collection) => (
                  <label key={collection.id}>
                    <input
                      type="checkbox"
                      checked={(entry.collectionIds || []).includes(collection.id)}
                      onChange={() => onToggleCollection(collection.id)}
                    />
                    <span>{collection.name}</span>
                  </label>
                ))
              ) : (
                <small className="muted-copy">No collections yet.</small>
              )}
            </div>
          )}
        </div>
        <button
          className="icon-btn danger-btn"
          onClick={onRemove}
          aria-label={`Remove ${title}`}
          title="Remove"
        >
          <X size={15} />
        </button>
      </div>
    </article>
  );
}

function StudioDetail({ studio, onClose, onOpenMedia }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    fetchStudioDetails(studio.id)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err) => {
        if (active) setError(err.message || "Unable to load studio details.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [studio.id]);
  const works = data?.media?.nodes || [];

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="glass-modal studio-modal">
        <div className="modal-header-row">
          <div>
            <h2>{data?.name || studio.name}</h2>
            <p>
              {data?.isAnimationStudio ? "Animation studio" : "Studio"}
              {data?.favourites ? ` · ${data.favourites.toLocaleString()} favourites` : ""}
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {loading ? (
          <p className="muted-copy">Loading studio works…</p>
        ) : error ? (
          <p className="muted-copy">{error}</p>
        ) : (
          <div className="studio-work-grid">
            {works.map((work) => (
              <button
                key={work.id}
                className="studio-work"
                onClick={() =>
                  onOpenMedia({
                    ...work,
                    studios: { nodes: [{ id: data.id, name: data.name }] }
                  })
                }
              >
                <img
                  src={work.coverImage?.large || work.coverImage?.extraLarge}
                  alt=""
                  referrerPolicy="no-referrer"
                />
                <span>{getMediaDisplayTitle(work)}</span>
                <small>
                  {[work.format?.replaceAll("_", " "), work.seasonYear].filter(Boolean).join(" · ")}
                </small>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function MediaDetail({
  media,
  inLibrary,
  onClose,
  onAdd,
  onReport,
  onStudioClick,
  onFullPage
}) {
  const [hydrated, setHydrated] = useState(media);
  const isAnilistSource =
    (media.type === "ANIME" || media.type === "MANGA") &&
    (!media.primarySource || media.primarySource === "anilist") &&
    Number.isFinite(Number(media.id));

  useEffect(() => {
    setHydrated(media);
    if (isAnilistSource || !media.primarySource || media.primarySource === "custom") return;
    let active = true;
    fetchExternalMediaDetails(media).then((next) => {
      if (active && next) setHydrated(next);
    });
    return () => {
      active = false;
    };
  }, [media, isAnilistSource]);

  const title = getMediaDisplayTitle(hydrated);
  const meta = getMediaMeta(hydrated.type);
  const creator = getMediaCreator(hydrated);
  const banner = resolveMediaBanner(hydrated, hydrated);
  const facts = [
    hydrated.seasonYear,
    hydrated.format?.replaceAll("_", " "),
    hydrated.type === "MANGA" && hydrated.chapters ? `${hydrated.chapters} chs` : null,
    hydrated.type === "BOOK" && (hydrated.pages || hydrated.chapters)
      ? `${hydrated.pages || hydrated.chapters} pages`
      : null,
    hydrated.type === "MOVIE" && hydrated.duration ? `${hydrated.duration} min` : null,
    (hydrated.type === "ANIME" || hydrated.type === "TV") &&
    (hydrated.seriesEpisodes || hydrated.episodes)
      ? `${hydrated.seriesEpisodes || hydrated.episodes} eps`
      : null,
    hydrated.contentRating || null
  ].filter(Boolean);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="glass-modal detail-modal">
        <div
          className={`detail-banner${banner ? "" : " detail-banner-empty"}`}
          style={banner ? { backgroundImage: `url("${banner}")` } : undefined}
          aria-hidden="true"
        />
        <button className="icon-btn detail-close-btn" onClick={onClose} aria-label="Close details">
          <X size={18} />
        </button>

        <div className="detail-content">
          <aside className="detail-art-column">
            <MediaPosterArt media={hydrated} className="detail-poster" />
          </aside>

          <div className="detail-copy">
            <div className="detail-kicker">
              {meta.singular} · {meta.sourceLabel}
            </div>
            <h2>{title}</h2>
            {hydrated.title?.native && <div className="native-title">{hydrated.title.native}</div>}

            <div className="detail-facts">
              {facts.map((fact, index) => (
                <span key={index}>{fact}</span>
              ))}
              {hydrated.averageScore && <span>★ {(hydrated.averageScore / 10).toFixed(1)}</span>}
              {hydrated.studios?.nodes?.[0]?.name ? (
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={() => onStudioClick?.(hydrated.studios.nodes[0])}
                >
                  {hydrated.studios.nodes[0].name} <ArrowUpRight size={12} />
                </button>
              ) : (
                creator && <span>{creator}</span>
              )}
            </div>

            {!!hydrated.genres?.length && (
              <div className="detail-genres">
                {hydrated.genres.slice(0, 6).map((genre) => (
                  <span key={genre}>{genre}</span>
                ))}
              </div>
            )}

            <p className="detail-description">
              {cleanMediaText(hydrated.description) || "No synopsis is available for this title."}
            </p>

            <div className="detail-actions">
              {inLibrary ? (
                <span className="btn-ghost detail-added-badge">
                  <Check size={15} /> In library
                </span>
              ) : (
                <button className="btn-primary" onClick={onAdd}>
                  <Plus size={16} /> Add to list
                </button>
              )}
              {onFullPage && (
                <button className="btn-ghost" onClick={onFullPage}>
                  <Maximize2 size={14} /> Full profile
                </button>
              )}
              {onReport && (
                <button
                  className="icon-btn"
                  onClick={onReport}
                  title="Report entry"
                  aria-label="Report entry"
                >
                  <Flag size={15} />
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

const MEDIA_FULL_QUERY =
  'query ($id: Int!) { Media(id: $id) { id idMal type format status season seasonYear startDate { year month day } endDate { year month day } nextAiringEpisode { airingAt timeUntilAiring episode } episodes duration chapters volumes countryOfOrigin source averageScore meanScore popularity favourites trending rankings { rank type context year season allTime } stats { scoreDistribution { score amount } statusDistribution { status amount } } genres synonyms tags { id name description category rank isMediaSpoiler isGeneralSpoiler } description(asHtml: false) siteUrl bannerImage title { english romaji native userPreferred } coverImage { extraLarge large medium color } trailer { id site thumbnail } streamingEpisodes { title thumbnail url site } externalLinks { id url site type language } studios { nodes { id name isAnimationStudio favourites siteUrl } } relations { edges { relationType node { id idMal type format status season seasonYear startDate { year month day } episodes chapters averageScore genres title { english romaji native } coverImage { extraLarge large medium } bannerImage siteUrl } } } recommendations(page: 1, perPage: 50, sort: RATING) { pageInfo { total currentPage hasNextPage } nodes { rating userRating mediaRecommendation { id idMal type format title { english romaji native } coverImage { extraLarge large medium } averageScore popularity siteUrl } } } } }';
const MEDIA_RECOMMENDATIONS_PAGE_QUERY =
  'query ($id: Int!, $page: Int!) { Media(id: $id) { recommendations(page: $page, perPage: 50, sort: RATING) { pageInfo { total currentPage hasNextPage } nodes { rating userRating mediaRecommendation { id idMal type format title { english romaji native } coverImage { extraLarge large medium } averageScore popularity siteUrl } } } } }';

async function loadMediaRecommendationsPage(id, page) {
  const response = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: MEDIA_RECOMMENDATIONS_PAGE_QUERY, variables: { id: Number(id), page } })
  });
  if (!response.ok) throw new Error("Could not load more recommendations.");
  const payload = await response.json();
  if (payload.errors?.length) throw new Error(payload.errors[0].message);
  return payload.data.Media.recommendations;
}

const MEDIA_PEOPLE_PAGE_QUERY =
  'query ($id: Int!, $page: Int!) { Media(id: $id) { staff(page: $page, perPage: 25, sort: [RELEVANCE, ID]) { pageInfo { total currentPage hasNextPage } edges { role node { id name { full } image { large medium } } } } characters(page: $page, perPage: 25, sort: [ROLE, FAVOURITES_DESC]) { pageInfo { total currentPage hasNextPage } edges { role node { id name { full } image { large medium } } } } } }';

async function loadMediaPeoplePage(id, page) {
  const response = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: MEDIA_PEOPLE_PAGE_QUERY, variables: { id: Number(id), page } })
  });
  if (!response.ok) throw new Error("Could not load more credits.");
  const payload = await response.json();
  if (payload.errors?.length) throw new Error(payload.errors[0].message);
  return payload.data.Media;
}

const mediaDetailCache = new Map();
async function loadFullMedia(id) {
  if (mediaDetailCache.has(Number(id))) return mediaDetailCache.get(Number(id));
  const response = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: MEDIA_FULL_QUERY, variables: { id: Number(id) } })
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || payload?.errors?.length || !payload?.data?.Media) {
    throw new Error(payload?.errors?.[0]?.message || "Unable to load title details.");
  }
  let mediaData = payload.data.Media;
  try {
    const people = await loadMediaPeoplePage(id, 1);
    mediaData = { ...mediaData, staff: people.staff, characters: people.characters };
  } catch {
    mediaData = {
      ...mediaData,
      staff: { edges: [], pageInfo: { hasNextPage: false, total: 0 } },
      characters: { edges: [], pageInfo: { hasNextPage: false, total: 0 } }
    };
  }
  mediaDetailCache.set(Number(id), mediaData);
  return mediaData;
}

function cleanMediaText(value) {
  return (value || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#039;/g, "'")
    .replace(/&quot;/g, '"')
    .trim();
}

const MEDIA_BANNER_OVERRIDES = {
  203651:
    "https://assets.anime.com/updates-media/news-hero/code-geass-star-chaser-aspal-teaser-trailer-2027-90ead1047215bfd4.jpg"
};

function resolveMediaBanner(detail, fallback) {
  return (
    detail?.bannerImage ||
    fallback?.bannerImage ||
    MEDIA_BANNER_OVERRIDES[Number(detail?.id || fallback?.id)] ||
    null
  );
}

function MediaFullPage({ media, inLibrary, onClose, onAdd, onReport }) {
  const isAnilistSource =
    (media.type === "ANIME" || media.type === "MANGA") &&
    (!media.primarySource || media.primarySource === "anilist") &&
    Number.isFinite(Number(media.id));

  const [data, setData] = useState(media);
  const [loading, setLoading] = useState(isAnilistSource || (media.primarySource && media.primarySource !== "custom"));
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [charPage, setCharPage] = useState(1);
  const [staffPage, setStaffPage] = useState(1);
  const [moreLoading, setMoreLoading] = useState("");
  const [peopleError, setPeopleError] = useState("");
  const [recommendationPage, setRecommendationPage] = useState(1);
  const [supplemental, setSupplemental] = useState(null);
  const [supplementalLoading, setSupplementalLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setError("");
    if (isAnilistSource) {
      setLoading(true);
      loadFullMedia(media.id)
        .then((v) => {
          if (active) setData(v);
        })
        .catch((e) => {
          if (active) setError(e.message || "Could not load more information.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else if (media.primarySource && media.primarySource !== "custom") {
      setLoading(true);
      fetchExternalMediaDetails(media)
        .then((v) => {
          if (active && v) setData(v);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      setData(media);
      setLoading(false);
    }
    return () => {
      active = false;
    };
  }, [media, isAnilistSource]);

  useEffect(() => {
    if (!isAnilistSource) return;
    let active = true;
    setSupplementalLoading(true);
    fetchSupplementalCatalog(media)
      .then((v) => {
        if (active) setSupplemental(v);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setSupplementalLoading(false);
      });
    return () => {
      active = false;
    };
  }, [media.id, isAnilistSource]);

  const loadMoreRecommendations = async () => {
    setMoreLoading("recommendations");
    setPeopleError("");
    try {
      const next = recommendationPage + 1;
      const pageData = await loadMediaRecommendationsPage(media.id, next);
      setData((prev) => ({
        ...prev,
        recommendations: {
          ...pageData,
          nodes: [...(prev.recommendations?.nodes || []), ...(pageData.nodes || [])]
        }
      }));
      setRecommendationPage(next);
    } catch (e) {
      setPeopleError(e.message || "Could not load more recommendations.");
    } finally {
      setMoreLoading("");
    }
  };

  const loadMorePeople = async (kind) => {
    const next = kind === "characters" ? charPage + 1 : staffPage + 1;
    setMoreLoading(kind);
    setPeopleError("");
    try {
      const pageData = await loadMediaPeoplePage(media.id, next);
      if (kind === "characters") {
        setData((prev) => ({
          ...prev,
          characters: {
            ...pageData.characters,
            edges: [...(prev.characters?.edges || []), ...(pageData.characters?.edges || [])]
          }
        }));
        setCharPage(next);
      } else {
        setData((prev) => ({
          ...prev,
          staff: {
            ...pageData.staff,
            edges: [...(prev.staff?.edges || []), ...(pageData.staff?.edges || [])]
          }
        }));
        setStaffPage(next);
      }
    } catch (e) {
      setPeopleError(e.message || "Could not load more credits.");
    } finally {
      setMoreLoading("");
    }
  };

  const meta = getMediaMeta(data.type || media.type);
  const title = getMediaDisplayTitle(data);
  const manga = data.type === "MANGA";
  const banner = resolveMediaBanner(data, media);
  const people = data.characters?.edges || [];
  const staff = data.staff?.edges || [];
  const related = data.relations?.edges || [];
  const recommendations = (data.recommendations?.nodes || [])
    .map((x) => x.mediaRecommendation)
    .filter(Boolean);
  const date = (d) => (d?.year ? [d.year, d.month, d.day].filter(Boolean).join("-") : null);
  const facts = [
    ["Medium", meta.singular],
    ["Format", data.format?.replaceAll("_", " ")],
    ["Status", data.status?.replaceAll("_", " ")],
    ["Creator", getMediaCreator(data) || getMediaCreator(media) || null],
    ["Developer", data.type === "GAME" ? data.developers?.join(", ") : null],
    ["Publisher", data.type === "GAME" ? data.publishers?.join(", ") : null],
    ["Platforms", data.type === "GAME" ? data.platforms?.join(", ") : null],
    ["Game modes", data.type === "GAME" ? data.gameModes?.join(", ") : null],
    ["Release", date(data.startDate) || data.seasonYear],
    ["IGDB rating", data.type === "GAME" && data.averageScore ? `${(data.averageScore / 10).toFixed(1)}/10` : null],
    ["Finished", date(data.endDate)],
    ["Seasons", data.seasonData?.length > 1 ? data.seasonData.length : null],
    ["Episodes", data.seriesEpisodes || data.episodes],
    ["Runtime", data.duration ? `${data.duration} min` : null],
    ["Pages", data.pages],
    ["Chapters", data.chapters],
    ["Volumes", data.volumes],
    ["Rating", data.contentRating],
    ["Country", data.countryOfOrigin],
    ["Popularity", data.popularity?.toLocaleString()],
    ["Favourites", data.favourites?.toLocaleString()]
  ].filter((x) => x[1] !== null && x[1] !== undefined && x[1] !== "");

  return (
    <div className="media-full-backdrop">
      <main className="media-full-page">
        <div className="media-full-topbar">
          <button className="btn-ghost compact-btn" onClick={onClose}>
            <ArrowLeft size={15} /> Back
          </button>
          <span>{meta.singular}</span>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <section className="media-hero">
          {banner ? (
            <img
              className="media-hero-banner"
              src={banner}
              alt=""
              referrerPolicy="no-referrer"
            />
          ) : (
            <div
              className="media-hero-banner"
              style={
                media.coverPalette
                  ? {
                      background: `radial-gradient(ellipse at 72% 20%, ${media.coverPalette[1]}, transparent 46%), linear-gradient(115deg, ${media.coverPalette[1]}, #101a29 55%, #0b121d)`
                    }
                  : undefined
              }
            />
          )}
          <div className="media-hero-shade" />
          <div className="media-hero-content">
            <MediaPosterArt media={data} className="media-hero-cover" />
            <div className="media-hero-copy">
              <div className="spotlight-meta-line">
                <span>{meta.singular}</span>
                <span>·</span>
                <span>{meta.sourceLabel}</span>
                {data.seasonYear && (
                  <>
                    <span>·</span>
                    <span>{data.seasonYear}</span>
                  </>
                )}
                {data.averageScore && (
                  <>
                    <span>·</span>
                    <span>★ {(data.averageScore / 10).toFixed(1)}/10</span>
                  </>
                )}
              </div>
              <h1>{title}</h1>
              {data.title?.native && <div className="media-hero-native">{data.title.native}</div>}
              <div className="media-hero-actions">
                {inLibrary ? (
                  <span className="btn-ghost detail-added-badge">
                    <Check size={15} /> In library
                  </span>
                ) : (
                  <button className="btn-primary" onClick={onAdd}>
                    <Plus size={16} /> Add to list
                  </button>
                )}
                <button
                  className="icon-btn"
                  onClick={onReport}
                  title="Report entry"
                  aria-label="Report entry"
                >
                  <Flag size={16} />
                </button>
              </div>
            </div>
          </div>
        </section>

        {loading && <div className="media-full-notice">Loading full title profile…</div>}
        {error && <div className="media-full-notice error">{error}</div>}

        <div className="media-full-content">
          <div className="media-full-main">
            <nav className="tab-bar media-profile-tabs" aria-label="Title sections">
              <button
                type="button"
                className={activeTab === "overview" ? "active" : ""}
                onClick={() => setActiveTab("overview")}
              >
                Overview
              </button>
              {!!(related.length || recommendations.length) && (
                <button
                  type="button"
                  className={activeTab === "relations" ? "active" : ""}
                  onClick={() => setActiveTab("relations")}
                >
                  Relations
                </button>
              )}
              {!!(
                data.synonyms?.length ||
                data.stats ||
                data.streamingEpisodes?.length ||
                data.seasonData?.length > 1 ||
                supplemental
              ) && (
                <button
                  type="button"
                  className={activeTab === "details" ? "active" : ""}
                  onClick={() => setActiveTab("details")}
                >
                  Details
                </button>
              )}
              {!!(supplemental?.kitsu || supplemental?.shikimori || supplementalLoading) && (
                <button
                  type="button"
                  className={activeTab === "sources" ? "active" : ""}
                  onClick={() => setActiveTab("sources")}
                >
                  More sources
                </button>
              )}
              {!!people.length && (
                <button
                  type="button"
                  className={activeTab === "characters" ? "active" : ""}
                  onClick={() => setActiveTab("characters")}
                >
                  {data.type === "TV" ? "Cast" : "Characters"} ({data.characters?.pageInfo?.total || people.length})
                </button>
              )}
              {!!staff.length && (
                <button
                  type="button"
                  className={activeTab === "staff" ? "active" : ""}
                  onClick={() => setActiveTab("staff")}
                >
                  Staff ({data.staff?.pageInfo?.total || staff.length})
                </button>
              )}
            </nav>

            <div className="media-profile-tab-panel" key={activeTab}>
              {activeTab === "overview" && (
                <>
                  <section className="glass-card panel-block">
                    <h3 className="section-label">Synopsis</h3>
                    <p className="media-synopsis">
                      {cleanMediaText(data.description || media.description) ||
                        "No synopsis is available for this title."}
                    </p>
                  </section>

                  {!!data.genres?.length && (
                    <section className="glass-card panel-block">
                      <h3 className="section-label">Genres & subjects</h3>
                      <div className="media-chip-list">
                        {data.genres.map((g) => (
                          <span key={g}>{g}</span>
                        ))}
                      </div>
                    </section>
                  )}

                  {data.type === "GAME" && (
                    <section className="glass-card panel-block">
                      <h3 className="section-label">Game details</h3>
                      {[
                        ["Platforms", data.platforms],
                        ["Game modes", data.gameModes],
                        ["Themes", data.themes],
                        ["Developers", data.developers],
                        ["Publishers", data.publishers]
                      ].filter(([, values]) => values?.length).map(([label, values]) => (
                        <div className="media-data-group" key={label}>
                          <h4>{label}</h4>
                          <div className="media-chip-list">
                            {values.map((value) => <span key={value}>{value}</span>)}
                          </div>
                        </div>
                      ))}
                    </section>
                  )}
                  {!!data.tags?.filter((t) => !t.isMediaSpoiler).length && (
                    <section className="glass-card panel-block">
                      <h3 className="section-label">Tags</h3>
                      <div className="media-chip-list">
                        {data.tags
                          .filter((t) => !t.isMediaSpoiler)
                          .map((t) => (
                            <span key={t.id || t.name} title={t.description || t.category || ""}>
                              {t.name}
                            </span>
                          ))}
                      </div>
                    </section>
                  )}
                </>
              )}

              {activeTab === "relations" && (
                <>
                  {!!related.length && (
                    <section className="glass-card panel-block">
                      <h3 className="section-label">Related titles</h3>
                      <div className="media-poster-row">
                        {related.map(({ relationType, node }) => (
                          <article className="media-poster-item" key={node.id}>
                            <img src={node.coverImage?.large} alt="" referrerPolicy="no-referrer" />
                            <div>
                              <b>{node.title?.english || node.title?.romaji || "Untitled"}</b>
                              <small>
                                {relationType?.replaceAll("_", " ").toLowerCase()} ·{" "}
                                {node.format?.replaceAll("_", " ") || node.type}
                              </small>
                            </div>
                          </article>
                        ))}
                      </div>
                    </section>
                  )}
                  {!!recommendations.length && (
                    <section className="glass-card panel-block">
                      <h3 className="section-label">Recommendations</h3>
                      <div className="media-poster-row">
                        {recommendations.map((item) => (
                          <article className="media-poster-item" key={item.id}>
                            <img src={item.coverImage?.large} alt="" referrerPolicy="no-referrer" />
                            <div>
                              <b>{item.title?.english || item.title?.romaji || "Untitled"}</b>
                              <small>
                                {item.averageScore
                                  ? `★ ${(item.averageScore / 10).toFixed(1)}`
                                  : "Recommended"}
                              </small>
                            </div>
                          </article>
                        ))}
                      </div>
                      {data.recommendations?.pageInfo?.hasNextPage && (
                        <button
                          className="btn-ghost"
                          onClick={loadMoreRecommendations}
                          disabled={!!moreLoading}
                        >
                          {moreLoading === "recommendations" ? "Loading…" : "Load more"}
                        </button>
                      )}
                      {peopleError && <p className="muted-copy">{peopleError}</p>}
                    </section>
                  )}
                </>
              )}

              {activeTab === "details" && (
                <section className="glass-card panel-block">
                  {!!data.seasonData?.length && (
                    <div className="media-data-group">
                      <h3 className="section-label">Seasons</h3>
                      <div className="media-chip-list">
                        {data.seasonData.map((s, idx) => (
                          <span key={s.id || idx}>
                            {s.title?.english || `Season ${idx + 1}`} · {s.episodes || "?"} eps
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {!!data.synonyms?.length && (
                    <div className="media-data-group">
                      <h3 className="section-label">Alternative titles</h3>
                      <div className="media-chip-list">
                        {data.synonyms.map((s, i) => (
                          <span key={i}>{s}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {!!data.streamingEpisodes?.length && (
                    <div className="media-data-group">
                      <h3 className="section-label">Streaming episodes</h3>
                      <div className="media-streaming-list">
                        {data.streamingEpisodes.map((ep, i) => (
                          <a key={i} href={ep.url} target="_blank" rel="noreferrer">
                            {ep.thumbnail && (
                              <img src={ep.thumbnail} alt="" referrerPolicy="no-referrer" />
                            )}
                            <span>
                              {ep.title || `Episode ${i + 1}`}
                              <small>{ep.site}</small>
                            </span>
                            <ExternalLink size={13} />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                  {!!data.stats?.scoreDistribution?.length && (
                    <div className="media-data-group">
                      <h3 className="section-label">Score distribution</h3>
                      <div className="media-score-distribution">
                        {data.stats.scoreDistribution.map((s) => (
                          <div key={s.score} title={`${s.score}/100 · ${s.amount} votes`}>
                            <span>{s.score}</span>
                            <i
                              style={{
                                height: `${Math.max(
                                  4,
                                  Math.round(
                                    (s.amount /
                                      Math.max(...data.stats.scoreDistribution.map((x) => x.amount))) *
                                      100
                                  )
                                )}%`
                              }}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {activeTab === "sources" && (
                <section className="glass-card panel-block">
                  <h3 className="section-label">Additional catalogs</h3>
                  {supplementalLoading && <p className="muted-copy">Checking Kitsu & Shikimori…</p>}
                  {supplemental?.kitsu && (
                    <div className="media-data-group">
                      <h4>Kitsu</h4>
                      <p className="media-synopsis">
                        {supplemental.kitsu.data?.attributes?.synopsis ||
                          "No additional synopsis available."}
                      </p>
                      <a
                        className="text-link-btn"
                        href={`https://kitsu.io/${manga ? "manga/" : "anime/"}${supplemental.kitsu.data.id}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open on Kitsu <ExternalLink size={12} />
                      </a>
                    </div>
                  )}
                  {supplemental?.shikimori && (
                    <div className="media-data-group">
                      <h4>Shikimori</h4>
                      <p className="media-synopsis">
                        {cleanMediaText(supplemental.shikimori.description) ||
                          "No additional description available."}
                      </p>
                      <a
                        className="text-link-btn"
                        href={`https://shikimori.one/${supplemental.shikimori.url?.replace(/^\//, "")}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open on Shikimori <ExternalLink size={12} />
                      </a>
                    </div>
                  )}
                  {!supplementalLoading && !supplemental?.kitsu && !supplemental?.shikimori && (
                    <p className="muted-copy">No supplemental matches found.</p>
                  )}
                </section>
              )}

              {activeTab === "characters" && (
                <section className="glass-card panel-block">
                  <h3 className="section-label">{data.type === "TV" ? "Cast" : "Characters"}</h3>
                  <div className="media-people-grid">
                    {people.map(({ node, role }, i) => (
                      <article className="media-person" key={node.id || i}>
                        {(node.image?.large || node.image?.medium) && (
                          <img
                            src={node.image?.large || node.image?.medium}
                            alt=""
                            referrerPolicy="no-referrer"
                          />
                        )}
                        <div>
                          <b>{node.name?.full}</b>
                          <small>{role}</small>
                          {node.voiceActors?.[0]?.name?.full && (
                            <small>VA: {node.voiceActors[0].name.full}</small>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                  {data.characters?.pageInfo?.hasNextPage && (
                    <button
                      className="btn-ghost"
                      onClick={() => loadMorePeople("characters")}
                      disabled={!!moreLoading}
                    >
                      {moreLoading === "characters" ? "Loading…" : "Load more"}
                    </button>
                  )}
                </section>
              )}

              {activeTab === "staff" && (
                <section className="glass-card panel-block">
                  <h3 className="section-label">Staff</h3>
                  <div className="media-people-grid">
                    {staff.map(({ node, role }, i) => (
                      <article className="media-person" key={node.id || i}>
                        {(node.image?.large || node.image?.medium) && (
                          <img
                            src={node.image?.large || node.image?.medium}
                            alt=""
                            referrerPolicy="no-referrer"
                          />
                        )}
                        <div>
                          <b>{node.name?.full}</b>
                          <small>{role}</small>
                        </div>
                      </article>
                    ))}
                  </div>
                  {data.staff?.pageInfo?.hasNextPage && (
                    <button
                      className="btn-ghost"
                      onClick={() => loadMorePeople("staff")}
                      disabled={!!moreLoading}
                    >
                      {moreLoading === "staff" ? "Loading…" : "Load more"}
                    </button>
                  )}
                </section>
              )}
            </div>
          </div>

          <aside className="media-full-sidebar">
            <section className="glass-card panel-block">
              <h3 className="section-label">Information</h3>
              <dl className="facts-dl">
                {facts.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            {data.trailer?.site === "youtube" && (
              <section className="glass-card panel-block">
                <h3 className="section-label">Trailer</h3>
                <a
                  className="media-trailer-link"
                  href={`https://www.youtube.com/watch?v=${data.trailer.id}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <img src={data.trailer.thumbnail} alt="" referrerPolicy="no-referrer" />
                  <span>
                    <Play size={14} /> Watch trailer
                  </span>
                </a>
              </section>
            )}

            <section className="glass-card panel-block">
              <h3 className="section-label">Catalog source</h3>
              <div className="media-external-links">
                {data.siteUrl && (
                  <a href={data.siteUrl} target="_blank" rel="noreferrer">
                    {meta.sourceLabel} <ExternalLink size={12} />
                  </a>
                )}
                {isAnilistSource && data.idMal && (
                  <a
                    href={`https://myanimelist.net/${manga ? "manga" : "anime"}/${data.idMal}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    MyAnimeList <ExternalLink size={12} />
                  </a>
                )}
                {(data.externalLinks || []).slice(0, 4).map((link) => (
                  <a key={link.id} href={link.url} target="_blank" rel="noreferrer">
                    {link.site} <ExternalLink size={12} />
                  </a>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default App;
