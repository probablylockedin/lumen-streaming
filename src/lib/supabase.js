import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

const MOCK_DB_KEY = "lumenlists.mock.db.v1";
const MOCK_SESSION_KEY = "lumenlists.mock.session.v1";

function createId() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function defaultMockDb() {
  return {
    users: [],
    profiles: [],
    library_items: [],
    collections: [],
    collection_items: [],
    user_follows: [],
    user_settings: [],
    activity_events: [],
    content_reports: [],
    avatars: {}
  };
}

function readMockDb() {
  try {
    const raw = localStorage.getItem(MOCK_DB_KEY);
    return raw ? { ...defaultMockDb(), ...JSON.parse(raw) } : defaultMockDb();
  } catch {
    return defaultMockDb();
  }
}

function writeMockDb(db) {
  try {
    localStorage.setItem(MOCK_DB_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors in ephemeral environments
  }
}

function readStoredSession() {
  try {
    const raw = localStorage.getItem(MOCK_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeStoredSession(session) {
  try {
    if (session) localStorage.setItem(MOCK_SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(MOCK_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

const authListeners = new Set();

function emitAuth(event, session) {
  for (const listener of authListeners) {
    try {
      listener(event, session);
    } catch {
      // Ignore listener errors
    }
  }
}

function buildSession(userRecord) {
  const user = {
    id: userRecord.id,
    email: userRecord.email,
    user_metadata: userRecord.user_metadata || {},
    created_at: userRecord.created_at
  };
  return {
    access_token: `mock-access-${user.id}`,
    refresh_token: `mock-refresh-${user.id}`,
    token_type: "bearer",
    expires_in: 3600,
    user
  };
}

function createMockAuth({ persist = true, onAuthEmit = emitAuth } = {}) {
  let localSession = persist ? readStoredSession() : null;

  const setLocalSession = (session, event) => {
    localSession = session;
    if (persist) writeStoredSession(session);
    if (event) onAuthEmit(event, session);
  };

  return {
    async getSession() {
      const session = persist ? readStoredSession() : localSession;
      return { data: { session }, error: null };
    },
    onAuthStateChange(callback) {
      if (persist) authListeners.add(callback);
      return {
        data: {
          subscription: {
            unsubscribe() {
              if (persist) authListeners.delete(callback);
            }
          }
        }
      };
    },
    async signUp({ email, password, options } = {}) {
      const normalizedEmail = String(email || "").trim().toLowerCase();
      if (!normalizedEmail || !password) {
        return { data: { user: null, session: null }, error: { message: "Email and password are required." } };
      }
      const db = readMockDb();
      if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
        return { data: { user: null, session: null }, error: { message: "An account with this email already exists." } };
      }
      const now = new Date().toISOString();
      const id = createId();
      const rawMeta = options?.data || {};
      let username = String(rawMeta.username || "").trim() || `user_${id.slice(0, 8)}`;
      if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) username = `user_${id.slice(0, 8)}`;
      if (db.profiles.some((p) => p.username.toLowerCase() === username.toLowerCase())) {
        return { data: { user: null, session: null }, error: { message: "That username is already taken." } };
      }
      const displayName = String(rawMeta.display_name || "").trim() || normalizedEmail.split("@")[0];
      const userRecord = {
        id,
        email: normalizedEmail,
        password,
        user_metadata: { username, display_name: displayName },
        created_at: now
      };
      db.users.push(userRecord);
      db.profiles.push({
        id,
        username,
        display_name: displayName,
        bio: "",
        avatar_path: null,
        website: null,
        is_profile_public: true,
        library_visibility: "public",
        show_activity: true,
        created_at: now,
        updated_at: now
      });
      db.user_settings.push({
        user_id: id,
        theme: "dark",
        show_activity: true,
        updated_at: now
      });
      writeMockDb(db);
      const session = buildSession(userRecord);
      setLocalSession(session, "SIGNED_IN");
      return { data: { user: session.user, session }, error: null };
    },
    async signInWithPassword({ email, password } = {}) {
      const normalizedEmail = String(email || "").trim().toLowerCase();
      const db = readMockDb();
      const found = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
      if (!found || found.password !== password) {
        return {
          data: { user: null, session: null },
          error: {
            message: found
              ? "Invalid login credentials."
              : "No local account found for this email. Click 'Create account' below to start."
          }
        };
      }
      const session = buildSession(found);
      setLocalSession(session, "SIGNED_IN");
      return { data: { user: session.user, session }, error: null };
    },
    async signInWithOAuth() {
      return {
        data: { provider: null, url: null },
        error: { message: "Google OAuth requires configuring VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY." }
      };
    },
    async resetPasswordForEmail() {
      return { data: {}, error: null };
    },
    async updateUser(updates = {}) {
      const current = persist ? readStoredSession() : localSession;
      if (!current?.user?.id) {
        return { data: { user: null }, error: { message: "Not authenticated." } };
      }
      const db = readMockDb();
      const userRecord = db.users.find((u) => u.id === current.user.id);
      if (!userRecord) return { data: { user: null }, error: { message: "Account not found." } };
      if (updates.email) userRecord.email = String(updates.email).trim().toLowerCase();
      if (updates.password) userRecord.password = updates.password;
      writeMockDb(db);
      const nextSession = buildSession(userRecord);
      setLocalSession(nextSession, "USER_UPDATED");
      return { data: { user: nextSession.user }, error: null };
    },
    async setSession({ access_token, refresh_token } = {}) {
      const token = String(access_token || refresh_token || "");
      const userId = token.replace(/^mock-(access|refresh)-/, "");
      const db = readMockDb();
      const userRecord = db.users.find((u) => u.id === userId);
      if (!userRecord) {
        return { data: { session: null, user: null }, error: { message: "Saved session is no longer valid." } };
      }
      const session = buildSession(userRecord);
      setLocalSession(session, "SIGNED_IN");
      return { data: { session, user: session.user }, error: null };
    },
    async signOut() {
      setLocalSession(null, "SIGNED_OUT");
      return { error: null };
    }
  };
}

class MockQueryBuilder {
  constructor(table) {
    this.table = table;
    this.op = "select";
    this.payload = null;
    this.upsertOpts = null;
    this.filters = [];
    this.orders = [];
    this.limitCount = null;
    this.selectOpts = null;
    this.returnSingle = false;
    this.returnMaybeSingle = false;
  }
  select(_cols = "*", opts = null) {
    if (this.op === "select") this.selectOpts = opts;
    return this;
  }
  insert(rows) {
    this.op = "insert";
    this.payload = Array.isArray(rows) ? rows : [rows];
    return this;
  }
  update(patch) {
    this.op = "update";
    this.payload = patch;
    return this;
  }
  upsert(rows, opts = {}) {
    this.op = "upsert";
    this.payload = Array.isArray(rows) ? rows : [rows];
    this.upsertOpts = opts;
    return this;
  }
  delete() {
    this.op = "delete";
    return this;
  }
  eq(col, val) {
    this.filters.push((row) => row?.[col] === val);
    return this;
  }
  neq(col, val) {
    this.filters.push((row) => row?.[col] !== val);
    return this;
  }
  in(col, vals) {
    const set = new Set(vals || []);
    this.filters.push((row) => set.has(row?.[col]));
    return this;
  }
  order(col, { ascending = true } = {}) {
    this.orders.push({ col, ascending });
    return this;
  }
  limit(n) {
    this.limitCount = n;
    return this;
  }
  single() {
    this.returnSingle = true;
    return this;
  }
  maybeSingle() {
    this.returnMaybeSingle = true;
    return this;
  }
  _execute() {
    const db = readMockDb();
    if (!Array.isArray(db[this.table])) db[this.table] = [];
    let tableRows = db[this.table];
    const now = new Date().toISOString();

    const applyFiltersAndSort = (rows) => {
      let result = rows.filter((row) => this.filters.every((fn) => fn(row)));
      if (this.orders.length) {
        result = [...result].sort((a, b) => {
          for (const { col, ascending } of this.orders) {
            const av = a?.[col] ?? "";
            const bv = b?.[col] ?? "";
            if (av < bv) return ascending ? -1 : 1;
            if (av > bv) return ascending ? 1 : -1;
          }
          return 0;
        });
      }
      if (typeof this.limitCount === "number") {
        result = result.slice(0, this.limitCount);
      }
      return result;
    };

    let resultRows = [];
    if (this.op === "select") {
      resultRows = applyFiltersAndSort(tableRows);
      if (this.selectOpts?.head) {
        return { data: null, count: resultRows.length, error: null };
      }
    } else if (this.op === "insert") {
      const inserted = this.payload.map((item) => ({
        ...(this.table !== "collection_items" && this.table !== "user_follows" && this.table !== "user_settings"
          ? { id: item.id || createId() }
          : {}),
        created_at: item.created_at || now,
        updated_at: item.updated_at || now,
        added_at: item.added_at || now,
        ...item
      }));
      db[this.table] = [...tableRows, ...inserted];
      writeMockDb(db);
      resultRows = inserted;
    } else if (this.op === "update") {
      const updated = [];
      db[this.table] = tableRows.map((row) => {
        if (this.filters.every((fn) => fn(row))) {
          const next = { ...row, ...this.payload, updated_at: now };
          updated.push(next);
          return next;
        }
        return row;
      });
      writeMockDb(db);
      resultRows = updated;
    } else if (this.op === "upsert") {
      const conflictCols = String(this.upsertOpts?.onConflict || "id")
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);
      const upserted = [];
      const nextTable = [...tableRows];
      for (const item of this.payload) {
        const idx = nextTable.findIndex((row) => conflictCols.every((c) => row?.[c] === item?.[c]));
        if (idx >= 0) {
          const merged = { ...nextTable[idx], ...item, updated_at: now };
          nextTable[idx] = merged;
          upserted.push(merged);
        } else {
          const created = {
            ...(this.table !== "user_settings" ? { id: item.id || createId() } : {}),
            created_at: now,
            updated_at: now,
            ...item
          };
          nextTable.push(created);
          upserted.push(created);
        }
      }
      db[this.table] = nextTable;
      writeMockDb(db);
      resultRows = upserted;
    } else if (this.op === "delete") {
      const deleted = [];
      db[this.table] = tableRows.filter((row) => {
        if (this.filters.every((fn) => fn(row))) {
          deleted.push(row);
          return false;
        }
        return true;
      });
      writeMockDb(db);
      resultRows = deleted;
    }

    if (this.returnSingle) {
      if (!resultRows.length) return { data: null, error: { message: "Record not found." } };
      return { data: resultRows[0], error: null };
    }
    if (this.returnMaybeSingle) {
      return { data: resultRows[0] || null, error: null };
    }
    return { data: resultRows, count: this.selectOpts?.count ? resultRows.length : null, error: null };
  }
  then(resolve, reject) {
    try {
      return Promise.resolve(this._execute()).then(resolve, reject);
    } catch (err) {
      return Promise.reject(err).then(resolve, reject);
    }
  }
}

function createMockSupabaseClient() {
  const auth = createMockAuth({ persist: true });
  return {
    auth,
    from(table) {
      return new MockQueryBuilder(table);
    },
    async rpc(fnName) {
      if (fnName === "staff_has_permission") return { data: false, error: null };
      return { data: null, error: null };
    },
    functions: {
      async invoke(fnName, options = {}) {
        if (fnName === "platform-public-config") {
          return {
            data: {
              registrationEnabled: true,
              announcementEnabled: false,
              announcementText: "",
              anilistEnabled: true,
              catalogSearchEnabled: true,
              catalogTrendingEnabled: true,
              seasonGroupingEnabled: true
            },
            error: null
          };
        }
        if (fnName === "submit-content-report") {
          const db = readMockDb();
          db.content_reports.push({
            id: createId(),
            ...(options?.body || {}),
            status: "open",
            created_at: new Date().toISOString()
          });
          writeMockDb(db);
          return { data: { ok: true }, error: null };
        }
        return { data: { ok: true }, error: null };
      }
    },
    storage: {
      from() {
        return {
          async upload(path, file) {
            try {
              const dataUrl = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = () => reject(reader.error);
                reader.readAsDataURL(file);
              });
              const db = readMockDb();
              db.avatars[path] = dataUrl;
              writeMockDb(db);
            } catch {
              // Ignore file read errors
            }
            return { data: { path }, error: null };
          },
          getPublicUrl(path) {
            const db = readMockDb();
            return { data: { publicUrl: db.avatars[path] || "" } };
          }
        };
      }
    }
  };
}

export function createPendingMockClient() {
  return { auth: createMockAuth({ persist: false, onAuthEmit: () => {} }) };
}

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true }
    })
  : createMockSupabaseClient();
