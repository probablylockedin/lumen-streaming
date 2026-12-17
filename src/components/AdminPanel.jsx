import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Ban,
  BarChart3,
  Crown,
  Fingerprint,
  Flag,
  Globe,
  KeyRound,
  LockKeyhole,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserX,
  Users,
  X
} from "lucide-react";
import { supabase } from "../lib/supabase";

const groups = [
  { title: "Dashboard", keys: ["dashboard.view"] },
  { title: "Member directory", keys: ["users.view", "users.profile.view", "users.profile.edit"] },
  {
    title: "Private account information",
    keys: [
      "users.email.view",
      "users.phone.view",
      "users.auth_status.view",
      "users.security.view",
      "users.ip.view",
      "users.sessions.view"
    ]
  },
  { title: "Account controls", keys: ["users.sessions.revoke", "users.ban", "users.delete"] },
  { title: "Saved library", keys: ["users.library.view", "users.library.edit", "users.library.delete"] },
  { title: "Personal collections", keys: ["users.collections.view", "users.collections.edit", "users.collections.delete"] },
  { title: "Social & activity", keys: ["users.follows.view", "users.activity.view"] },
  { title: "Global catalog", keys: ["catalog.view", "catalog.create", "catalog.edit", "catalog.delete", "content.view"] },
  { title: "Platform moderation", keys: ["collections.view", "collections.moderate", "content.moderate", "reports.view", "reports.manage"] },
  { title: "Staff management", keys: ["staff.view", "staff.manage_roles", "staff.manage_members", "staff.manage_individual_permissions"] },
  { title: "Audit & security", keys: ["audit.view", "audit.security.view", "audit.data_access.view"] },
  { title: "Platform settings", keys: ["settings.view", "settings.edit"] }
];

const dateLabel = (value) =>
  value
    ? new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(
        new Date(value)
      )
    : "—";

const initials = (member) =>
  (member?.display_name || member?.username || "?")
    .split(/\s+/)
    .map((x) => x[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

const slugify = (value) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export default function AdminPanel({ user, onNotify }) {
  const [tab, setTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState({
    members: null,
    library: null,
    collections: null,
    activity: null,
    follows: null
  });
  const [members, setMembers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [rolePermissions, setRolePermissions] = useState([]);
  const [staff, setStaff] = useState([]);
  const [overrides, setOverrides] = useState([]);
  const [audit, setAudit] = useState([]);
  const [events, setEvents] = useState([]);
  const [inspect, setInspect] = useState(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [globalContent, setGlobalContent] = useState({
    libraryItems: [],
    collections: [],
    reports: []
  });
  const [contentLoading, setContentLoading] = useState(false);

  const [canCatalog, setCanCatalog] = useState(false);
  const [canCollections, setCanCollections] = useState(false);
  const [canModerateCollections, setCanModerateCollections] = useState(false);
  const [canDeleteCatalog, setCanDeleteCatalog] = useState(false);
  const [canReports, setCanReports] = useState(false);
  const [canManageReports, setCanManageReports] = useState(false);
  const [canRevokeSessions, setCanRevokeSessions] = useState(false);
  const [canBanUsers, setCanBanUsers] = useState(false);
  const [canDeleteUsers, setCanDeleteUsers] = useState(false);
  const [canSettingsView, setCanSettingsView] = useState(false);
  const [canSettingsEdit, setCanSettingsEdit] = useState(false);

  const [platformSettings, setPlatformSettings] = useState({
    registration_enabled: true,
    announcement_enabled: false,
    announcement_text: "",
    reports_enabled: true,
    anilist_enabled: true,
    catalog_search_enabled: true,
    catalog_trending_enabled: true,
    season_grouping_enabled: true
  });
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedMember, setSelectedMember] = useState(null);
  const [selectedRole, setSelectedRole] = useState(null);
  const [selectedCollection, setSelectedCollection] = useState(null);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDescription, setNewRoleDescription] = useState("");
  const [roleSaving, setRoleSaving] = useState(false);
  const [canRoles, setCanRoles] = useState(false);
  const [canMembers, setCanMembers] = useState(false);
  const [canOverrides, setCanOverrides] = useState(false);
  const [canAudit, setCanAudit] = useState(false);
  const [canViewStaff, setCanViewStaff] = useState(false);
  const [canViewUsers, setCanViewUsers] = useState(false);
  const [denied, setDenied] = useState(false);

  const load = useCallback(async (quiet) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    const permissionKeys = [
      "dashboard.view",
      "staff.manage_roles",
      "staff.manage_members",
      "staff.manage_individual_permissions",
      "audit.view",
      "staff.view",
      "users.view",
      "catalog.view",
      "collections.view",
      "collections.moderate",
      "catalog.delete",
      "reports.view",
      "reports.manage",
      "users.sessions.revoke",
      "users.ban",
      "users.delete",
      "settings.view",
      "settings.edit"
    ];
    const checks = await Promise.all(
      permissionKeys.map((permission_key) => supabase.rpc("staff_has_permission", { permission_key }))
    );
    if (checks[0].error || checks[0].data !== true) {
      setDenied(true);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    setDenied(false);
    setCanRoles(checks[1].data === true);
    setCanMembers(checks[2].data === true);
    setCanOverrides(checks[3].data === true);
    setCanAudit(checks[4].data === true);
    setCanViewStaff(checks[5].data === true);
    setCanViewUsers(checks[6].data === true);
    setCanCatalog(checks[7].data === true);
    setCanCollections(checks[8].data === true);
    setCanModerateCollections(checks[9].data === true);
    setCanDeleteCatalog(checks[10].data === true);
    setCanReports(checks[11].data === true);
    setCanManageReports(checks[12].data === true);
    setCanRevokeSessions(checks[13].data === true);
    setCanBanUsers(checks[14].data === true);
    setCanDeleteUsers(checks[15].data === true);
    setCanSettingsView(checks[16].data === true);
    setCanSettingsEdit(checks[17].data === true);

    const [m, r, p, rp, s, o, a, e, mc, lc, cc, ac, fc] = await Promise.all([
      checks[6].data === true
        ? supabase.from("profiles").select("id,username,display_name,created_at,avatar_path").order("created_at", { ascending: false }).limit(500)
        : Promise.resolve({ data: [] }),
      checks[5].data === true
        ? supabase.from("staff_roles").select("*").order("is_system", { ascending: false }).order("name")
        : Promise.resolve({ data: [] }),
      checks[5].data === true
        ? supabase.from("staff_permissions").select("*").order("category").order("label")
        : Promise.resolve({ data: [] }),
      checks[5].data === true ? supabase.from("staff_role_permissions").select("*") : Promise.resolve({ data: [] }),
      checks[5].data === true ? supabase.from("staff_members").select("*") : Promise.resolve({ data: [] }),
      checks[5].data === true ? supabase.from("staff_user_permissions").select("*") : Promise.resolve({ data: [] }),
      checks[4].data === true
        ? supabase.from("staff_audit_log").select("*").order("created_at", { ascending: false }).limit(40)
        : Promise.resolve({ data: [] }),
      checks[4].data === true
        ? supabase.from("activity_events").select("id,user_id,event_type,payload,created_at").order("created_at", { ascending: false }).limit(40)
        : Promise.resolve({ data: [] }),
      checks[6].data === true ? supabase.from("profiles").select("id", { count: "exact", head: true }) : Promise.resolve({ count: null }),
      checks[7].data === true ? supabase.from("library_items").select("id", { count: "exact", head: true }) : Promise.resolve({ count: null }),
      checks[8].data === true ? supabase.from("collections").select("id", { count: "exact", head: true }) : Promise.resolve({ count: null }),
      checks[4].data === true ? supabase.from("activity_events").select("id", { count: "exact", head: true }) : Promise.resolve({ count: null }),
      checks[6].data === true ? supabase.from("user_follows").select("follower_id", { count: "exact", head: true }) : Promise.resolve({ count: null })
    ]);

    setMembers(m.data || []);
    setRoles(r.data || []);
    setPermissions(p.data || []);
    setRolePermissions(rp.data || []);
    setStaff(s.data || []);
    setOverrides(o.data || []);
    setAudit(a.data || []);
    setEvents(e.data || []);
    setStats({
      members: mc.error ? null : mc.count,
      library: lc.error ? null : lc.count,
      collections: cc.error ? null : cc.count,
      activity: ac.error ? null : ac.count,
      follows: fc.error ? null : fc.count
    });

    if (checks[7].data === true || checks[8].data === true || checks[11].data === true) {
      setContentLoading(true);
      const { data, error } = await supabase.functions.invoke("admin-platform-control", {
        body: { action: "load_content" }
      });
      if (!error && !data?.error) {
        setGlobalContent({
          libraryItems: data.libraryItems || [],
          collections: data.collections || [],
          reports: data.reports || []
        });
      }
      setContentLoading(false);
    }

    if (checks[16].data === true) {
      setSettingsLoading(true);
      const { data, error } = await supabase.functions.invoke("admin-platform-control", {
        body: { action: "get_settings" }
      });
      if (!error && data?.settings) setPlatformSettings((current) => ({ ...current, ...data.settings }));
      setSettingsLoading(false);
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  useEffect(() => {
    if (!selectedRole && roles.length) {
      setSelectedRole((roles.find((r) => r.slug === "admin") || roles[0]).id);
    }
  }, [roles, selectedRole]);

  useEffect(() => {
    let live = true;
    async function inspectMember() {
      if (!selectedMember) {
        setInspect(null);
        return;
      }
      setInspectLoading(true);
      setInspect(null);
      const { data, error } = await supabase.functions.invoke("admin-user-inspector", {
        body: { targetUserId: selectedMember.id }
      });
      if (live) {
        setInspect(error ? { error: error.message } : data);
        setInspectLoading(false);
      }
    }
    inspectMember();
    return () => {
      live = false;
    };
  }, [selectedMember]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? members.filter(
          (m) =>
            (m.username || "").toLowerCase().includes(q) ||
            (m.display_name || "").toLowerCase().includes(q)
        )
      : members;
  }, [members, search]);

  const roleFor = (id) => {
    const assignment = staff.find((x) => x.user_id === id && x.is_active);
    return roles.find((r) => r.id === assignment?.role_id) || null;
  };
  const roleHas = (roleId, key) =>
    rolePermissions.find((x) => x.role_id === roleId && x.permission_key === key)?.enabled === true;
  const overrideFor = (id, key) =>
    overrides.find((x) => x.user_id === id && x.permission_key === key);
  const owner = (member) => member?.id === "f856c8c8-aad2-454b-b6b3-8e781da0ddc8";
  const isOwner = user?.id === "f856c8c8-aad2-454b-b6b3-8e781da0ddc8";
  const roleControlsPermission = (key) =>
    rolePermissions.some(
      (x) => x.permission_key === key && roles.some((r) => r.id === x.role_id && r.is_system)
    );
  const activeRole = roles.find((r) => r.id === selectedRole) || roles[0];

  async function createRole(event) {
    event.preventDefault();
    const name = newRoleName.trim();
    const slug = slugify(name);
    if (!name || !slug) return;
    if (roles.some((r) => r.slug === slug)) {
      onNotify("A role with that name already exists.");
      return;
    }
    setRoleSaving(true);
    const { data, error } = await supabase
      .from("staff_roles")
      .insert({ name, slug, description: newRoleDescription.trim(), is_system: false })
      .select("*")
      .single();
    if (error) onNotify(error.message);
    else {
      setRoles((list) => list.concat(data));
      setSelectedRole(data.id);
      setNewRoleName("");
      setNewRoleDescription("");
      onNotify("Staff role created.");
    }
    setRoleSaving(false);
  }

  async function setRolePermission(role, permission, enabled) {
    if (
      !canRoles ||
      (role.is_system && !isOwner) ||
      (permission.permission_key === "staff.manage_individual_permissions" && !isOwner)
    ) {
      return;
    }
    const { error } = await supabase
      .from("staff_role_permissions")
      .upsert(
        { role_id: role.id, permission_key: permission.permission_key, enabled },
        { onConflict: "role_id,permission_key" }
      );
    if (error) {
      onNotify(error.message);
      return;
    }
    setRolePermissions((list) =>
      list.some((x) => x.role_id === role.id && x.permission_key === permission.permission_key)
        ? list.map((x) =>
            x.role_id === role.id && x.permission_key === permission.permission_key
              ? { ...x, enabled }
              : x
          )
        : list.concat({ role_id: role.id, permission_key: permission.permission_key, enabled })
    );
  }

  async function assign(member, roleId) {
    if (!canMembers || owner(member)) return;
    const current = staff.find((x) => x.user_id === member.id);
    if (!roleId) {
      if (!current) return;
      const { error } = await supabase.from("staff_members").delete().eq("user_id", member.id);
      if (error) {
        onNotify(error.message);
        return;
      }
      setStaff((list) => list.filter((x) => x.user_id !== member.id));
      onNotify("Staff role removed.");
      return;
    }
    const role = roles.find((r) => r.id === roleId);
    if (!role || role.slug === "owner") return;
    const { error } = await supabase
      .from("staff_members")
      .upsert(
        { user_id: member.id, role_id: roleId, is_active: true, assigned_by: user.id },
        { onConflict: "user_id" }
      );
    if (error) {
      onNotify(error.message);
      return;
    }
    await load(true);
    onNotify("Staff role updated.");
  }

  async function setOverride(member, permission, enabled) {
    if (!canOverrides || owner(member)) return;
    const { error } = await supabase.from("staff_user_permissions").upsert(
      {
        user_id: member.id,
        permission_key: permission.permission_key,
        enabled,
        updated_by: user.id
      },
      { onConflict: "user_id,permission_key" }
    );
    if (error) {
      onNotify(error.message);
      return;
    }
    setOverrides((list) =>
      list
        .filter((x) => !(x.user_id === member.id && x.permission_key === permission.permission_key))
        .concat({
          user_id: member.id,
          permission_key: permission.permission_key,
          enabled,
          updated_by: user.id
        })
    );
  }

  async function clearOverride(member, permission) {
    const { error } = await supabase
      .from("staff_user_permissions")
      .delete()
      .eq("user_id", member.id)
      .eq("permission_key", permission.permission_key);
    if (error) {
      onNotify(error.message);
      return;
    }
    setOverrides((list) =>
      list.filter((x) => !(x.user_id === member.id && x.permission_key === permission.permission_key))
    );
  }

  async function platformAction(action, payload = {}, successMessage = "Action completed.") {
    const { data, error } = await supabase.functions.invoke("admin-platform-control", {
      body: { action, ...payload }
    });
    if (error || data?.error) {
      onNotify(data?.error || error?.message || "The action failed.");
      return false;
    }
    onNotify(successMessage);
    if (action === "delete_user") setSelectedMember(null);
    await load(true);
    if (["ban_user", "unban_user", "revoke_sessions"].includes(action) && selectedMember) {
      const refreshed = await supabase.functions.invoke("admin-user-inspector", {
        body: { targetUserId: selectedMember.id }
      });
      if (!refreshed.error) setInspect(refreshed.data);
    }
    return true;
  }

  async function savePlatformSettings(event) {
    event.preventDefault();
    if (!canSettingsEdit || settingsSaving) return;
    setSettingsSaving(true);
    const { data, error } = await supabase.functions.invoke("admin-platform-control", {
      body: { action: "update_settings", settings: platformSettings }
    });
    setSettingsSaving(false);
    if (error || data?.error) {
      onNotify(data?.error || error?.message || "Could not save platform settings.");
      return;
    }
    onNotify("Platform settings saved.");
    await load(true);
  }

  if (loading) {
    return (
      <section className="glass-card admin-state-card">
        <div className="admin-spinner" />
        <span>Loading admin workspace…</span>
      </section>
    );
  }

  if (denied) {
    return (
      <section className="glass-card admin-state-card">
        <LockKeyhole size={24} />
        <h2>Admin access required</h2>
        <p className="muted-copy">This account does not have permission to view the admin console.</p>
      </section>
    );
  }

  const nav = [{ id: "overview", label: "Overview", icon: BarChart3 }];
  if (canViewUsers) nav.push({ id: "members", label: "Members", icon: Users });
  if (canCatalog || canCollections || canReports) nav.push({ id: "content", label: "Content & Reports", icon: Globe });
  if (canSettingsView || canSettingsEdit) nav.push({ id: "settings", label: "Settings", icon: SlidersHorizontal });
  if (canViewStaff) nav.push({ id: "roles", label: "Staff roles", icon: ShieldCheck });
  if (canAudit) nav.push({ id: "activity", label: "Audit & Activity", icon: Activity });

  const selectedRoleForMember = selectedMember ? roleFor(selectedMember.id) : null;
  const metricCards = [
    ["Members", stats.members, Users, "Registered profiles"],
    ["Staff", canViewStaff ? staff.filter((x) => x.is_active).length : null, Shield, "Active staff accounts"],
    ["Library entries", stats.library, BarChart3, "Saved multi-media records"],
    ["Collections", stats.collections, SlidersHorizontal, "Member-created lists"],
    ["Activity events", stats.activity, Activity, "Recorded updates"],
    ["Follows", stats.follows, ArrowUpRight, "Member connections"]
  ];

  return (
    <div className="page-section admin-page">
      <div className="page-header-bar">
        <div>
          <h1>Admin console</h1>
          <p>Manage members, roles, content moderation, and platform configuration.</p>
        </div>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => load(true)}
          disabled={refreshing}
        >
          <RefreshCw size={14} className={refreshing ? "admin-spin" : ""} />
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <div className="admin-layout">
        <aside className="glass-card admin-sidebar">
          <nav className="admin-sidebar-nav" aria-label="Admin sections">
            {nav.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  className={tab === item.id ? "active" : ""}
                  onClick={() => {
                    setSelectedCollection(null);
                    setSelectedMember(null);
                    setTab(item.id);
                  }}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="admin-sidebar-owner">
            <Crown size={15} />
            <div>
              <strong>Owner protected</strong>
              <small>LumenListsOwner</small>
            </div>
            <BadgeCheck size={15} />
          </div>
        </aside>

        <div className="admin-main">
          {!selectedCollection && tab === "overview" && (
            <>
              <div className="admin-stat-grid">
                {metricCards.map(([label, value, Icon, sub]) => (
                  <article className="glass-card admin-stat-card" key={label}>
                    <div className="admin-stat-top">
                      <span>{label}</span>
                      <Icon size={16} />
                    </div>
                    <strong>{value === null ? "—" : value.toLocaleString()}</strong>
                    <small>{sub}</small>
                  </article>
                ))}
              </div>

              <div className="admin-overview-grid">
                {canViewUsers && (
                  <section className="glass-card panel-block">
                    <div className="panel-head-row">
                      <h3>Recently joined</h3>
                      <button className="text-link-btn" onClick={() => setTab("members")}>
                        All members <ArrowUpRight size={13} />
                      </button>
                    </div>
                    <div className="admin-list-stack">
                      {members.slice(0, 5).map((member) => (
                        <div className="admin-line-item" key={member.id}>
                          <span className="admin-avatar">{initials(member)}</span>
                          <div className="admin-line-copy">
                            <strong>{member.display_name || member.username}</strong>
                            <small>@{member.username}</small>
                          </div>
                          <time>{dateLabel(member.created_at)}</time>
                        </div>
                      ))}
                      {!members.length && <p className="muted-copy">No member profiles yet.</p>}
                    </div>
                  </section>
                )}

                {canCatalog && (
                  <section className="glass-card panel-block">
                    <div className="panel-head-row">
                      <h3>Recently saved</h3>
                      <button className="text-link-btn" onClick={() => setTab("content")}>
                        View all <ArrowUpRight size={13} />
                      </button>
                    </div>
                    <div className="admin-list-stack">
                      {globalContent.libraryItems.slice(0, 5).map((item) => {
                        const ownerUser = members.find((member) => member.id === item.user_id);
                        return (
                          <div className="admin-line-item" key={item.id}>
                            <span className="admin-avatar">
                              {(item.title || "?").slice(0, 1).toUpperCase()}
                            </span>
                            <div className="admin-line-copy">
                              <strong>{item.title}</strong>
                              <small>
                                {item.media_type} · {ownerUser?.username ? `@${ownerUser.username}` : "Member"}
                              </small>
                            </div>
                            <time>{dateLabel(item.updated_at || item.added_at)}</time>
                          </div>
                        );
                      })}
                      {!globalContent.libraryItems.length && (
                        <p className="muted-copy">No saved items yet.</p>
                      )}
                    </div>
                  </section>
                )}

                {canViewStaff && (
                  <section className="glass-card panel-block">
                    <div className="panel-head-row">
                      <h3>Staff roles</h3>
                      {canRoles && (
                        <button className="text-link-btn" onClick={() => setTab("roles")}>
                          Configure <ArrowUpRight size={13} />
                        </button>
                      )}
                    </div>
                    <div className="admin-list-stack">
                      {roles.map((role) => (
                        <div className="admin-line-item" key={role.id}>
                          <span className={`admin-role-dot role-${role.slug}`} />
                          <div className="admin-line-copy">
                            <strong>{role.name}</strong>
                          </div>
                          <time>
                            {staff.filter((x) => x.role_id === role.id && x.is_active).length} assigned
                          </time>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            </>
          )}

          {!selectedCollection && tab === "members" && (
            <div className="admin-stack">
              <div className="glass-card toolbar-panel">
                <div className="search-field">
                  <Search size={17} />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search usernames or display names…"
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
                <span className="header-meta-count">{members.length} profiles</span>
              </div>

              <div className="glass-card admin-table-card">
                <div className="admin-table-head">
                  <span>Member</span>
                  <span>Joined</span>
                  <span>Role</span>
                  <span>Access</span>
                </div>
                {filtered.map((member) => {
                  const role = roleFor(member.id);
                  return (
                    <button
                      key={member.id}
                      className={`admin-table-row ${selectedMember?.id === member.id ? "selected" : ""}`}
                      onClick={() => setSelectedMember(member)}
                    >
                      <span className="admin-table-person">
                        <span className="admin-avatar">{initials(member)}</span>
                        <span>
                          <strong>{member.display_name || member.username}</strong>
                          <small>@{member.username}</small>
                        </span>
                        {owner(member) && <Crown size={14} className="admin-owner-crown" />}
                      </span>
                      <span className="admin-table-date">{dateLabel(member.created_at)}</span>
                      <span>
                        {role ? (
                          <span className={`admin-role-chip role-${role.slug}`}>{role.name}</span>
                        ) : (
                          <span className="muted-copy">Member</span>
                        )}
                      </span>
                      <span className="admin-table-access">{role ? "Staff" : "Standard"}</span>
                    </button>
                  );
                })}
                {!filtered.length && (
                  <div className="admin-empty-row">No matching members found.</div>
                )}
              </div>

              {selectedMember && (
                <div className="glass-card panel-block admin-member-detail">
                  <div className="panel-head-row">
                    <div>
                      <h3>{selectedMember.display_name || selectedMember.username}</h3>
                      <p className="muted-copy">
                        @{selectedMember.username} · Joined {dateLabel(selectedMember.created_at)}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setSelectedMember(null)}
                      aria-label="Close inspector"
                    >
                      <X size={17} />
                    </button>
                  </div>

                  <div className="admin-inspector-box">
                    <div className="panel-head-row">
                      <strong>Account inspector</strong>
                      <span className="muted-copy">
                        {inspectLoading
                          ? "Loading…"
                          : inspect?.error
                            ? "Restricted"
                            : "Permission filtered"}
                      </span>
                    </div>
                    {inspectLoading && <p className="muted-copy">Loading permitted account details…</p>}
                    {inspect?.error && (
                      <p className="muted-copy">
                        Additional account information requires individual staff permissions.
                      </p>
                    )}
                    {inspect && !inspect.error && (
                      <div className="admin-inspector-grid">
                        {inspect.email !== undefined && (
                          <div>
                            <small>Email address</small>
                            <strong>{inspect.email || "Not provided"}</strong>
                          </div>
                        )}
                        {inspect.phone !== undefined && (
                          <div>
                            <small>Phone number</small>
                            <strong>{inspect.phone || "Not provided"}</strong>
                          </div>
                        )}
                        {inspect.authStatus && (
                          <div>
                            <small>Authentication</small>
                            <strong>
                              {inspect.authStatus.providers?.join(", ") || "Email"} ·{" "}
                              {inspect.authStatus.emailConfirmedAt ? "Confirmed" : "Unconfirmed"}
                            </strong>
                          </div>
                        )}
                        {inspect.authStatus && (
                          <div>
                            <small>Last sign-in</small>
                            <strong>
                              {inspect.authStatus.lastSignInAt
                                ? dateLabel(inspect.authStatus.lastSignInAt)
                                : "None recorded"}
                            </strong>
                          </div>
                        )}
                        {inspect.security && (
                          <div>
                            <small>Account created</small>
                            <strong>{dateLabel(inspect.security.createdAt)}</strong>
                          </div>
                        )}
                        {inspect.follows && (
                          <div>
                            <small>Following / Followers</small>
                            <strong>
                              {inspect.follows.following.length} / {inspect.follows.followers.length}
                            </strong>
                          </div>
                        )}
                        {inspect.activity && (
                          <div>
                            <small>Recent activity</small>
                            <strong>{inspect.activity.length} recorded events</strong>
                          </div>
                        )}
                        {inspect.ipHistory && (
                          <div className="span-two">
                            <small>
                              Sign-in IPs · {inspect.ipHistory.events?.length || 0} ({inspect.ipHistory.retentionDays || 30}-day retention)
                            </small>
                            <div className="admin-ip-list">
                              {(inspect.ipHistory.events || []).map((ip) => (
                                <span key={ip.id}>
                                  <strong>{ip.ip_address}</strong>{" "}
                                  <em>
                                    {ip.event_type.replaceAll("_", " ")} · {dateLabel(ip.created_at)}
                                  </em>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        {inspect.library && (
                          <div className="span-two">
                            <small>Saved library ({inspect.library.length})</small>
                            <div className="admin-inspector-list">
                              {inspect.library.slice(0, 24).map((item) => (
                                <span key={item.id}>
                                  {item.title} · <em>{item.media_type} · {item.status || "—"}</em>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        {inspect.collections && (
                          <div className="span-two">
                            <small>Personal collections ({inspect.collections.length})</small>
                            <div className="admin-inspector-list">
                              {inspect.collections.map((list) => (
                                <span key={list.id}>
                                  {list.name} ·{" "}
                                  <em>
                                    {list.items?.length || 0} items · {list.visibility || "private"}
                                  </em>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {owner(selectedMember) ? (
                    <div className="admin-owner-lock">
                      <Crown size={16} />
                      <div>
                        <strong>Permanent owner account</strong>
                        <small>Role and permissions cannot be altered.</small>
                      </div>
                    </div>
                  ) : (
                    <>
                      {(canRevokeSessions || canBanUsers || canDeleteUsers) && (
                        <div className="admin-actions-strip">
                          <div>
                            <strong>Account controls</strong>
                            <small>Verified on the server and logged.</small>
                          </div>
                          <div className="admin-action-buttons">
                            {canRevokeSessions && (
                              <button
                                className="btn-ghost"
                                onClick={() => {
                                  if (window.confirm("Revoke all active refresh sessions for this member?")) {
                                    platformAction(
                                      "revoke_sessions",
                                      { targetUserId: selectedMember.id },
                                      "Sessions revoked."
                                    );
                                  }
                                }}
                              >
                                <KeyRound size={14} /> Revoke sessions
                              </button>
                            )}
                            {canBanUsers && (
                              <>
                                <button
                                  className="btn-ghost"
                                  onClick={() => {
                                    if (window.confirm("Ban this account from signing in?")) {
                                      platformAction("ban_user", { targetUserId: selectedMember.id }, "Account banned.");
                                    }
                                  }}
                                >
                                  <Ban size={14} /> Ban
                                </button>
                                <button
                                  className="btn-ghost"
                                  onClick={() => {
                                    if (window.confirm("Unban this account?")) {
                                      platformAction("unban_user", { targetUserId: selectedMember.id }, "Account unbanned.");
                                    }
                                  }}
                                >
                                  <ShieldCheck size={14} /> Unban
                                </button>
                              </>
                            )}
                            {canDeleteUsers && (
                              <button
                                className="btn-ghost danger-btn"
                                onClick={() => {
                                  if (window.confirm("Permanently delete this account and all associated data?")) {
                                    platformAction("delete_user", { targetUserId: selectedMember.id }, "Account deleted.");
                                  }
                                }}
                              >
                                <UserX size={14} /> Delete
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {canViewStaff && (
                        <>
                          <div className="privacy-row">
                            <div>
                              <strong>Staff role</strong>
                              <small>Assign a staff role or keep as standard member.</small>
                            </div>
                            <select
                              className="glass-input compact-select"
                              disabled={!canMembers}
                              value={selectedRoleForMember?.id || ""}
                              onChange={(e) => assign(selectedMember, e.target.value)}
                            >
                              <option value="">Standard member</option>
                              {roles
                                .filter((r) => r.slug !== "owner")
                                .map((role) => (
                                  <option key={role.id} value={role.id}>
                                    {role.name}
                                  </option>
                                ))}
                            </select>
                          </div>

                          <div className="admin-permission-editor">
                            <div className="panel-head-row">
                              <div>
                                <strong>Permission overrides</strong>
                                <p className="muted-copy">
                                  Override permissions not controlled by a system role.
                                </p>
                              </div>
                              <span className="muted-copy">
                                {canOverrides ? "Editable" : "Read only"}
                              </span>
                            </div>

                            {groups.map((group) => (
                              <div className="admin-permission-group" key={group.title}>
                                <h4>{group.title}</h4>
                                {permissions
                                  .filter((p) => group.keys.includes(p.permission_key))
                                  .map((permission) => {
                                    const override = overrideFor(selectedMember.id, permission.permission_key);
                                    const base = selectedRoleForMember
                                      ? roleHas(selectedRoleForMember.id, permission.permission_key)
                                      : false;
                                    const effective = override ? override.enabled : base;
                                    const locked =
                                      !canOverrides ||
                                      !selectedRoleForMember ||
                                      roleControlsPermission(permission.permission_key) ||
                                      permission.permission_key === "staff.manage_individual_permissions";
                                    return (
                                      <div className="admin-permission-row" key={permission.permission_key}>
                                        <div>
                                          <strong>{permission.label}</strong>
                                          <small>{permission.description}</small>
                                        </div>
                                        <span className="muted-copy">
                                          {roleControlsPermission(permission.permission_key)
                                            ? "Role controlled"
                                            : override
                                              ? "Custom override"
                                              : base
                                                ? "Role default"
                                                : "Not granted"}
                                        </span>
                                        <button
                                          type="button"
                                          disabled={locked}
                                          className={`admin-toggle ${effective ? "on" : ""}`}
                                          onClick={() => setOverride(selectedMember, permission, !effective)}
                                          aria-label={(effective ? "Disable " : "Enable ") + permission.label}
                                        >
                                          <span />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={locked || !override}
                                          className="btn-ghost compact-btn"
                                          onClick={() => clearOverride(selectedMember, permission)}
                                        >
                                          Reset
                                        </button>
                                      </div>
                                    );
                                  })}
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {!selectedCollection && tab === "content" && (
            <div className="admin-stack">
              {contentLoading && <p className="muted-copy">Loading global content…</p>}

              {canCatalog && (
                <section className="glass-card panel-block">
                  <div className="panel-head-row">
                    <h3>Recently saved library entries</h3>
                    <span className="muted-copy">{globalContent.libraryItems.length} loaded</span>
                  </div>
                  <div className="admin-list-stack">
                    {globalContent.libraryItems.map((item) => {
                      const ownerUser = members.find((member) => member.id === item.user_id);
                      return (
                        <div className="admin-content-row" key={item.id}>
                          <div className="admin-content-cover">
                            {item.cover_image ? (
                              <img src={item.cover_image} alt="" referrerPolicy="no-referrer" />
                            ) : (
                              <Globe size={16} />
                            )}
                          </div>
                          <div className="admin-content-copy">
                            <strong>{item.title}</strong>
                            <small>
                              {item.media_type} · {item.status} ·{" "}
                              {ownerUser?.username ? `@${ownerUser.username}` : `Member ${item.user_id}`}
                            </small>
                          </div>
                          <time>{dateLabel(item.updated_at)}</time>
                          {canDeleteCatalog && (
                            <button
                              className="icon-btn danger-btn"
                              title="Remove saved entry"
                              onClick={() => {
                                if (window.confirm("Remove this saved entry from the member's library?")) {
                                  platformAction("delete_library_item", { itemId: item.id }, "Entry removed.");
                                }
                              }}
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                    {!globalContent.libraryItems.length && (
                      <p className="muted-copy">No catalog entries available.</p>
                    )}
                  </div>
                </section>
              )}

              {canCollections && (
                <section className="glass-card panel-block">
                  <div className="panel-head-row">
                    <h3>Collections directory</h3>
                    <span className="muted-copy">{globalContent.collections.length} loaded</span>
                  </div>
                  <div className="admin-list-stack">
                    {globalContent.collections.map((item) => (
                      <div className="admin-content-row" key={item.id}>
                        <div className="admin-content-cover">
                          <SlidersHorizontal size={16} />
                        </div>
                        <button
                          type="button"
                          className="admin-content-copy collection-open-button"
                          onClick={() => setSelectedCollection(item)}
                        >
                          <strong>{item.name}</strong>
                          <small>
                            {item.visibility} ·{" "}
                            {item.owner?.username ? `@${item.owner.username}` : `Member ${item.user_id}`} ·{" "}
                            {(item.items || []).length} items
                          </small>
                        </button>
                        <time>{dateLabel(item.created_at)}</time>
                        {canModerateCollections && (
                          <>
                            <select
                              className="glass-input compact-select"
                              aria-label="Collection visibility"
                              value={item.visibility}
                              onChange={(e) =>
                                platformAction(
                                  "set_collection_visibility",
                                  { collectionId: item.id, visibility: e.target.value },
                                  "Collection visibility updated."
                                )
                              }
                            >
                              <option value="private">Private</option>
                              <option value="unlisted">Unlisted</option>
                              <option value="public">Public</option>
                            </select>
                            <button
                              className="icon-btn danger-btn"
                              title="Delete collection"
                              onClick={() => {
                                if (window.confirm("Permanently delete this collection?")) {
                                  platformAction("delete_collection", { collectionId: item.id }, "Collection deleted.");
                                }
                              }}
                            >
                              <Trash2 size={15} />
                            </button>
                          </>
                        )}
                      </div>
                    ))}
                    {!globalContent.collections.length && (
                      <p className="muted-copy">No collections available.</p>
                    )}
                  </div>
                </section>
              )}

              {canReports && (
                <section className="glass-card panel-block">
                  <div className="panel-head-row">
                    <h3>Content reports</h3>
                    <span className="muted-copy">{globalContent.reports.length} reports</span>
                  </div>
                  <div className="admin-list-stack">
                    {globalContent.reports.map((report) => (
                      <div className="admin-content-row" key={report.id}>
                        <div className="admin-content-cover">
                          <Flag size={16} />
                        </div>
                        <div className="admin-content-copy">
                          <strong>{report.reason}</strong>
                          <small>
                            {report.target_type.replaceAll("_", " ")} ·{" "}
                            {report.details || "No details"} · {dateLabel(report.created_at)}
                          </small>
                        </div>
                        <span className={`admin-report-status status-${report.status}`}>
                          {report.status}
                        </span>
                        {canManageReports && (
                          <select
                            className="glass-input compact-select"
                            aria-label="Report status"
                            value={report.status}
                            onChange={(e) =>
                              platformAction(
                                "update_report",
                                { reportId: report.id, status: e.target.value },
                                "Report updated."
                              )
                            }
                          >
                            <option value="open">Open</option>
                            <option value="reviewing">Reviewing</option>
                            <option value="resolved">Resolved</option>
                            <option value="dismissed">Dismissed</option>
                          </select>
                        )}
                      </div>
                    ))}
                    {!globalContent.reports.length && (
                      <p className="muted-copy">No reports submitted yet.</p>
                    )}
                  </div>
                </section>
              )}
            </div>
          )}

          {!selectedCollection && tab === "settings" && (
            <div className="admin-stack">
              {settingsLoading ? (
                <div className="glass-card panel-block">Loading platform settings…</div>
              ) : !canSettingsView ? (
                <div className="glass-card panel-block">
                  You need `settings.view` permission to view current platform settings.
                </div>
              ) : (
                <form className="glass-card panel-block admin-settings-form" onSubmit={savePlatformSettings}>
                  <div className="panel-head-row">
                    <h3>Platform configuration</h3>
                    <span className="muted-copy">
                      {canSettingsEdit ? "Editable" : "Read only"}
                    </span>
                  </div>

                  <div className="privacy-row">
                    <div>
                      <strong>New registrations</strong>
                      <small>Allow new members to create LumenLists accounts.</small>
                    </div>
                    <button
                      type="button"
                      disabled={!canSettingsEdit}
                      className={`admin-toggle ${platformSettings.registration_enabled ? "on" : ""}`}
                      onClick={() =>
                        setPlatformSettings((v) => ({
                          ...v,
                          registration_enabled: !v.registration_enabled
                        }))
                      }
                    >
                      <span />
                    </button>
                  </div>

                  <div className="privacy-row">
                    <div>
                      <strong>Announcement banner</strong>
                      <small>Display a notice across the top of the app.</small>
                    </div>
                    <button
                      type="button"
                      disabled={!canSettingsEdit}
                      className={`admin-toggle ${platformSettings.announcement_enabled ? "on" : ""}`}
                      onClick={() =>
                        setPlatformSettings((v) => ({
                          ...v,
                          announcement_enabled: !v.announcement_enabled
                        }))
                      }
                    >
                      <span />
                    </button>
                  </div>

                  <div>
                    <label className="field-label" htmlFor="admin-announcement">
                      Announcement text
                    </label>
                    <input
                      id="admin-announcement"
                      className="glass-input"
                      disabled={!canSettingsEdit}
                      maxLength={240}
                      value={platformSettings.announcement_text || ""}
                      onChange={(e) =>
                        setPlatformSettings((v) => ({ ...v, announcement_text: e.target.value }))
                      }
                      placeholder="Write a short notice for members…"
                    />
                  </div>

                  <div className="privacy-row">
                    <div>
                      <strong>Live catalog APIs</strong>
                      <small>
                        Connected to AniList, TVMaze (TV), Apple Movies, Open Library (Books), and
                        Kitsu / Shikimori.
                      </small>
                    </div>
                    <button
                      type="button"
                      disabled={!canSettingsEdit}
                      className={`admin-toggle ${platformSettings.anilist_enabled !== false ? "on" : ""}`}
                      onClick={() =>
                        setPlatformSettings((v) => ({
                          ...v,
                          anilist_enabled: v.anilist_enabled === false
                        }))
                      }
                    >
                      <span />
                    </button>
                  </div>

                  {[
                    ["catalog_search_enabled", "Catalog search", "Allow members to search all connected APIs."],
                    ["catalog_trending_enabled", "Trending discovery", "Load trending and top charts on Discover."],
                    ["season_grouping_enabled", "Automatic season grouping", "Group multi-season series automatically when saving."]
                  ].map(([key, label, desc]) => (
                    <div className="privacy-row" key={key}>
                      <div>
                        <strong>{label}</strong>
                        <small>{desc}</small>
                      </div>
                      <button
                        type="button"
                        disabled={!canSettingsEdit || platformSettings.anilist_enabled === false}
                        className={`admin-toggle ${platformSettings[key] !== false ? "on" : ""}`}
                        onClick={() =>
                          setPlatformSettings((v) => ({ ...v, [key]: v[key] === false }))
                        }
                      >
                        <span />
                      </button>
                    </div>
                  ))}

                  <div className="privacy-row">
                    <div>
                      <strong>Member report submissions</strong>
                      <small>Allow members to report entries or profiles.</small>
                    </div>
                    <button
                      type="button"
                      disabled={!canSettingsEdit}
                      className={`admin-toggle ${platformSettings.reports_enabled ? "on" : ""}`}
                      onClick={() =>
                        setPlatformSettings((v) => ({
                          ...v,
                          reports_enabled: !v.reports_enabled
                        }))
                      }
                    >
                      <span />
                    </button>
                  </div>

                  <div className="modal-actions">
                    <button className="btn-primary" disabled={!canSettingsEdit || settingsSaving}>
                      {settingsSaving ? "Saving…" : "Save settings"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {!selectedCollection && tab === "roles" && (
            <div className="admin-stack">
              <div className="admin-role-workspace">
                <section className="glass-card panel-block">
                  <div className="panel-head-row">
                    <h3>Available roles</h3>
                    <span className="muted-copy">{roles.length}</span>
                  </div>
                  <div className="admin-role-list-stack">
                    {roles.map((role) => (
                      <button
                        key={role.id}
                        onClick={() => setSelectedRole(role.id)}
                        className={`admin-role-option ${activeRole?.id === role.id ? "active" : ""}`}
                      >
                        <span className={`admin-role-icon role-${role.slug}`}>
                          {role.slug === "owner" ? <Crown size={15} /> : <Shield size={15} />}
                        </span>
                        <div>
                          <strong>{role.name}</strong>
                          <small>{role.description || "Custom role"}</small>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="glass-card panel-block">
                  {activeRole && (
                    <>
                      <div className="panel-head-row">
                        <div>
                          <h3>{activeRole.name}</h3>
                          <p className="muted-copy">{activeRole.description || "No description"}</p>
                        </div>
                        <span className="muted-copy">
                          {staff.filter((x) => x.role_id === activeRole.id && x.is_active).length} assigned
                        </span>
                      </div>

                      {groups.map((group) => (
                        <div className="admin-permission-group" key={group.title}>
                          <h4>{group.title}</h4>
                          {permissions
                            .filter((p) => group.keys.includes(p.permission_key))
                            .map((permission) => {
                              const enabled = roleHas(activeRole.id, permission.permission_key);
                              const locked =
                                !canRoles ||
                                (activeRole.is_system && !isOwner) ||
                                (permission.permission_key === "staff.manage_individual_permissions" &&
                                  !isOwner);
                              return (
                                <div className="admin-permission-row" key={permission.permission_key}>
                                  <div>
                                    <strong>{permission.label}</strong>
                                    <small>{permission.description}</small>
                                  </div>
                                  <span className="muted-copy">{enabled ? "Enabled" : "Disabled"}</span>
                                  <button
                                    type="button"
                                    disabled={locked}
                                    className={`admin-toggle ${enabled ? "on" : ""}`}
                                    onClick={() => setRolePermission(activeRole, permission, !enabled)}
                                  >
                                    <span />
                                  </button>
                                </div>
                              );
                            })}
                        </div>
                      ))}
                    </>
                  )}
                </section>
              </div>

              {canRoles && (
                <form className="glass-card panel-block" onSubmit={createRole}>
                  <div className="panel-head-row">
                    <h3>Create a staff role</h3>
                  </div>
                  <div className="admin-create-fields">
                    <input
                      className="glass-input"
                      value={newRoleName}
                      onChange={(e) => setNewRoleName(e.target.value)}
                      placeholder="Role name (e.g. Moderator)"
                      maxLength={32}
                      required
                    />
                    <input
                      className="glass-input"
                      value={newRoleDescription}
                      onChange={(e) => setNewRoleDescription(e.target.value)}
                      placeholder="Short description"
                      maxLength={120}
                    />
                    <button className="btn-primary" disabled={roleSaving || !newRoleName.trim()}>
                      <Plus size={15} /> {roleSaving ? "Creating…" : "Create role"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {!selectedCollection && tab === "activity" && (
            <div className="admin-stack">
              <section className="glass-card panel-block">
                <div className="panel-head-row">
                  <h3>Administrative audit log</h3>
                  <Fingerprint size={17} />
                </div>
                {audit.length ? (
                  <div className="admin-list-stack">
                    {audit.map((item) => (
                      <div className="admin-line-item" key={item.id}>
                        <span className="admin-avatar">
                          <ShieldCheck size={14} />
                        </span>
                        <div className="admin-line-copy">
                          <strong>{item.action.replaceAll("_", " ")}</strong>
                          <small>
                            {item.target_user_id
                              ? `Target ${item.target_user_id}`
                              : "Role / permission change"}{" "}
                            · {item.actor_user_id === user.id ? "You" : item.actor_user_id || "System"}
                          </small>
                        </div>
                        <time>{dateLabel(item.created_at)}</time>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted-copy">No administrative changes recorded yet.</p>
                )}
              </section>

              <section className="glass-card panel-block">
                <div className="panel-head-row">
                  <h3>Member platform events</h3>
                  <Activity size={17} />
                </div>
                {events.length ? (
                  <div className="admin-list-stack">
                    {events.map((item) => (
                      <div className="admin-line-item" key={item.id}>
                        <span className="admin-avatar">
                          <Activity size={14} />
                        </span>
                        <div className="admin-line-copy">
                          <strong>{item.event_type.replaceAll("_", " ")}</strong>
                          <small>
                            Member {item.user_id}
                            {item.payload?.title ? ` · ${item.payload.title}` : ""}
                          </small>
                        </div>
                        <time>{dateLabel(item.created_at)}</time>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted-copy">No member events recorded yet.</p>
                )}
              </section>
            </div>
          )}

          {selectedCollection && (
            <section className="glass-card panel-block">
              <div className="panel-head-row">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setSelectedCollection(null)}
                >
                  <ArrowLeft size={14} /> Back to collections
                </button>
                <div className="admin-action-buttons">
                  {canModerateCollections && (
                    <select
                      className="glass-input compact-select"
                      aria-label="Collection visibility"
                      value={selectedCollection.visibility || "private"}
                      onChange={async (e) => {
                        const visibility = e.target.value;
                        const ok = await platformAction(
                          "set_collection_visibility",
                          { collectionId: selectedCollection.id, visibility },
                          "Collection visibility updated."
                        );
                        if (ok) {
                          setSelectedCollection((current) =>
                            current ? { ...current, visibility } : current
                          );
                        }
                      }}
                    >
                      <option value="private">Private</option>
                      <option value="unlisted">Unlisted</option>
                      <option value="public">Public</option>
                    </select>
                  )}
                  {canModerateCollections && (
                    <button
                      type="button"
                      className="btn-ghost danger-btn"
                      onClick={() => {
                        if (window.confirm("Permanently delete this collection?")) {
                          platformAction(
                            "delete_collection",
                            { collectionId: selectedCollection.id },
                            "Collection deleted."
                          ).then((ok) => {
                            if (ok) setSelectedCollection(null);
                          });
                        }
                      }}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  )}
                </div>
              </div>

              <div className="collection-inspect-head">
                <h2>{selectedCollection.name}</h2>
                <p className="muted-copy">
                  {selectedCollection.description || "No description provided."} ·{" "}
                  {(selectedCollection.items || []).length} items ·{" "}
                  {selectedCollection.owner?.username
                    ? `@${selectedCollection.owner.username}`
                    : selectedCollection.user_id}
                </p>
              </div>

              <div className="admin-list-stack">
                {(selectedCollection.items || []).length > 0 ? (
                  selectedCollection.items.map((entry, index) => (
                    <div className="admin-content-row" key={entry.library_item_id || index}>
                      <div className="admin-content-cover">
                        {entry.libraryItem?.cover_image ? (
                          <img src={entry.libraryItem.cover_image} alt="" referrerPolicy="no-referrer" />
                        ) : (
                          <Globe size={16} />
                        )}
                      </div>
                      <div className="admin-content-copy">
                        <strong>{entry.libraryItem?.title || "Unavailable entry"}</strong>
                        <small>
                          {entry.libraryItem?.media_type || "Unknown"} ·{" "}
                          {entry.libraryItem?.status || "No status"}
                          {entry.note ? ` · ${entry.note}` : ""}
                        </small>
                      </div>
                      <time>{dateLabel(entry.added_at)}</time>
                    </div>
                  ))
                ) : (
                  <p className="muted-copy">This collection has no items yet.</p>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
