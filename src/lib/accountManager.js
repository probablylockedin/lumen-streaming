import { createClient } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured, createPendingMockClient } from "./supabase";

const ACCOUNT_INDEX_KEY = "lumenlists.saved-accounts";
const SESSION_PREFIX = "lumenlists.saved-session.";
let pendingClient;

function readAccounts() {
  try { return JSON.parse(localStorage.getItem(ACCOUNT_INDEX_KEY) || "[]"); }
  catch { return []; }
}
function writeAccounts(accounts) {
  localStorage.setItem(ACCOUNT_INDEX_KEY, JSON.stringify(accounts));
}
function sessionKey(userId) {
  return SESSION_PREFIX + userId;
}
function readSession(userId) {
  try {
    const value = localStorage.getItem(sessionKey(userId));
    return value ? JSON.parse(value) : null;
  } catch { return null; }
}
function writeSession(session) {
  if (!session?.user?.id || !session.access_token || !session.refresh_token) return false;
  try {
    localStorage.setItem(sessionKey(session.user.id), JSON.stringify(session));
    rememberAccount(session.user);
    return true;
  } catch { return false; }
}
function clearSession(userId) {
  localStorage.removeItem(sessionKey(userId));
}

export function getPendingAccountClient() {
  if (!isSupabaseConfigured) {
    if (!pendingClient) pendingClient = createPendingMockClient();
    return pendingClient;
  }
  if (!pendingClient) pendingClient = createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    { auth: { storageKey: "lumenlists-pending-account", autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } }
  );
  return pendingClient;
}

export function rememberAccount(user) {
  if (!user?.id) return;
  const current = readAccounts().filter(account => account.userId !== user.id);
  current.unshift({
    userId: user.id,
    email: user.email || "",
    username: user.user_metadata?.username || "",
    displayName: user.user_metadata?.display_name || "",
    lastUsedAt: Date.now()
  });
  writeAccounts(current.slice(0, 10));
}

export async function saveAccountSession(session) {
  return writeSession(session);
}

export async function listSavedAccounts(currentUser) {
  if (currentUser?.id) rememberAccount(currentUser);
  return readAccounts().map(record => ({
    ...record,
    isCurrent: record.userId === currentUser?.id,
    hasSavedSession: Boolean(readSession(record.userId))
  }));
}

export async function switchToSavedAccount(userId) {
  const targetSession = readSession(userId);
  if (!targetSession) {
    return { error: new Error("This account has no saved login on this device. Choose Add new account and sign in again.") };
  }

  const { data: activeData, error: activeError } = await supabase.auth.getSession();
  if (activeError) return { error: activeError };

  if (activeData.session && activeData.session.user.id !== userId) {
    if (!writeSession(activeData.session)) {
      return { error: new Error("Couldn't save the current login on this device. Check available browser storage and try again.") };
    }
  }

  // Supabase's primary client owns the active session. Inactive sessions are
  // stored as snapshots and are only loaded into the primary client on demand.
  const result = await supabase.auth.setSession({
    access_token: targetSession.access_token,
    refresh_token: targetSession.refresh_token
  });
  if (result.error) return result;

  const refreshedSession = result.data?.session;
  if (refreshedSession) writeSession(refreshedSession);
  rememberAccount(refreshedSession?.user || targetSession.user);
  return result;
}

export async function removeSavedAccount(userId) {
  clearSession(userId);
  writeAccounts(readAccounts().filter(account => account.userId !== userId));
  return { error: null };
}

export async function clearSavedAccounts() {
  for (const account of readAccounts()) clearSession(account.userId);
  if (pendingClient) await pendingClient.auth.signOut({ scope: "local" });
  writeAccounts([]);
}
