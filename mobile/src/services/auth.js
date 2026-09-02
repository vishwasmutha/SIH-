/**
 * auth.js — authentication service.
 *
 * Responsibilities:
 *   - login against the API (real or demo)
 *   - store the token in SecureStore (never in AsyncStorage, never logged)
 *   - hold the session user for the UI
 *   - wire 401 handling into the API layer
 *   - restore the session at cold start
 */
import { api, setCurrentToken, setUnauthorizedHandler, isDemoApi } from "./api";
import { saveToken, getToken, clearToken } from "../storage/secureStore";
import { readJSON, writeJSON, removeKey, removeKeysByPrefix } from "../storage/asyncStore";
import { storageKeyFor } from "../storage/asyncStore";

const SESSION_KEY = storageKeyFor("session");

/**
 * Register the logout callback so any 401 anywhere in the app signs the
 * inspector out automatically (covers "token expired" handling globally).
 */
export function registerUnauthorizedHandler(onUnauthorized) {
  setUnauthorizedHandler(onUnauthorized);
}

/** Log in and persist the session. Returns { user, token }. */
export async function login(username, password) {
  const data = await api.login(username, password); // throws ApiError on failure
  const user = data.user || { id: "", name: username, role: "inspector" };
  await saveToken(data.access_token);
  setCurrentToken(data.access_token);
  await writeJSON(SESSION_KEY, {
    user,
    loggedInAt: new Date().toISOString(),
    demo: isDemoApi(),
  });
  return { user, token: data.access_token };
}

/** Restore the session from SecureStore at cold start. Returns user | null. */
export async function restoreSession() {
  const token = await getToken();
  if (!token) return null;
  setCurrentToken(token);
  const session = await readJSON(SESSION_KEY, null);
  if (!session || !session.user) {
    // Token exists but metadata is gone → invalidate.
    await clearToken();
    setCurrentToken(null);
    return null;
  }
  return session.user;
}

/**
 * Sign out: clear token + session. Inspection drafts and queued sync items are
 * kept (they belong to this device and are uploaded after the next login).
 */
export async function logout() {
  await clearToken();
  setCurrentToken(null);
  await removeKey(SESSION_KEY);
}

/** Wipe ALL local data for this inspector (used from the Profile screen). */
export async function purgeLocalData() {
  await removeKeysByPrefix(storageKeyFor("inspection_"));
  await removeKeysByPrefix(storageKeyFor("evidence_index_"));
  await removeKeysByPrefix(storageKeyFor("runtime_"));
  await removeKey(storageKeyFor("inspections"));
  await removeKey(storageKeyFor("sync_queue"));
}
