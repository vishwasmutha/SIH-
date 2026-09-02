/**
 * asyncStore.js — AsyncStorage helper with namespaced, versioned keys.
 *
 * Local persistence strategy (offline-first):
 *   - auth session meta       → session
 *   - inspection catalogue    → inspections (cached from the API for offline)
 *   - per-inspection runtime  → runtime_<inspectionId>  (progress/drafts/answers)
 *   - per-inspection evidence → evidence_index_<inspectionId> (metadata; files on disk)
 *   - sync queue              → sync_queue
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

const NS = "smart_monitor_v1";
const SEP = ":";

export function storageKeyFor(...parts) {
  return [NS, ...parts].join(SEP);
}

export async function readJSON(key, fallback = null) {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw == null) return fallback;
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}

export async function writeJSON(key, value) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}

export async function removeKey(key) {
  try {
    await AsyncStorage.removeItem(key);
  } catch (e) {
    /* ignore */
  }
}

/** Remove every key with the given prefix (e.g. on logout). */
export async function removeKeysByPrefix(prefix) {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const targets = keys.filter((k) => k.startsWith(prefix));
    if (targets.length) await AsyncStorage.multiRemove(targets);
  } catch (e) {
    /* ignore */
  }
}
