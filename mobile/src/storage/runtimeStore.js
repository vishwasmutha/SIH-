/**
 * runtimeStore.js — per-inspection local progress store.
 *
 * Everything an inspector does on-device (draft checklist answers, evidence
 * metadata, observations, GPS fix, video status, submission state) is saved
 * here so the app can be killed at any moment without losing work.
 *
 * Storage keys: smart_monitor_v1:runtime_<inspectionId>
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { readJSON, writeJSON, storageKeyFor } from "./asyncStore";

const key = (inspectionId) => storageKeyFor("runtime", inspectionId);

/** Load the runtime record; returns null when the inspection was not started. */
export async function loadRuntime(inspectionId) {
  return readJSON(key(inspectionId), null);
}

export async function saveRuntime(runtime) {
  if (!runtime || !runtime.inspectionId) return;
  await writeJSON(key(runtime.inspectionId), runtime);
}

/** Patch one runtime record (merge). Returns the updated record. */
export async function updateRuntime(inspectionId, patch) {
  const current = (await loadRuntime(inspectionId)) || {
    inspectionId,
    createdAt: new Date().toISOString(),
  };
  const next = { ...current, ...patch };
  await saveRuntime(next);
  return next;
}

/** List all runtime records (used by the Inspections tab for statuses). */
export async function listRuntimes() {
  try {
    const prefix = storageKeyFor("runtime", "");
    const keys = (await getAllKeys()).filter((k) => k.startsWith(prefix));
    if (!keys.length) return {};
    const pairs = await multiGet(keys);
    const out = {};
    for (const [k, v] of pairs) {
      try { out[String(k).split(":").pop()] = JSON.parse(v); } catch (e) { /* skip */ }
    }
    return out;
  } catch (e) {
    return {};
  }
}
