/**
 * evidenceStore.js — persistent storage for captured evidence.
 *
 * Evidence is kept as real files inside the app's document directory
 * (survives app restarts; never purged by the OS cache policy) plus a JSON
 * metadata index stored in AsyncStorage.
 *
 * File layout:
 *   <document>/inspector_evidence/<inspectionId>/<uuid>.jpg
 *   <document>/inspector_evidence/<inspectionId>/<uuid>.json   (sidecar)
 */
import { Directory, File, Paths } from "expo-file-system";
import * as Crypto from "expo-crypto";
import { readJSON, writeJSON, storageKeyFor } from "./asyncStore";

const BASE_DIR_NAME = "inspector_evidence";

function evidenceDirPath(inspectionId) {
  return `${BASE_DIR_NAME}/${inspectionId}`;
}

/** Ensure the per-inspection directory exists; returns a Directory handle. */
export function ensureEvidenceDir(inspectionId) {
  const dir = new Directory(Paths.document, evidenceDirPath(inspectionId));
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

/** Resolve an absolute path inside the evidence directory. */
export function evidenceFilePath(inspectionId, fileName) {
  return `${Paths.document.uri}${evidenceDirPath(inspectionId)}/${fileName}`;
}

/**
 * Move a freshly captured photo (camera returns a cache-uri) into permanent
 * evidence storage. Uses synchronous move so the file is safely on disk before
 * we write the metadata index.
 */
export function persistCapturedPhoto(inspectionId, cacheUri, fileName) {
  const dir = ensureEvidenceDir(inspectionId);
  const source = new File(cacheUri);
  const target = new File(dir, fileName);
  source.moveSync(target);
  return target.uri;
}

/**
 * Remove an evidence file (and its sidecar). Returns true when the file is gone.
 */
export function deleteEvidenceFile(inspectionId, fileName) {
  try {
    const file = new File(evidenceFilePath(inspectionId, fileName));
    if (file.exists) file.delete();
    const sidecar = new File(evidenceFilePath(inspectionId, fileName.replace(/\.\w+$/, ".json")));
    if (sidecar.exists) sidecar.delete();
    return true;
  } catch (e) {
    return false;
  }
}

export function evidenceFileExists(inspectionId, fileName) {
  try {
    return new File(evidenceFilePath(inspectionId, fileName)).exists;
  } catch (e) {
    return false;
  }
}

/** Read the SHA-256 hash of a stored file via expo-crypto. */
export async function hashFile(uri) {
  try {
    const file = new File(uri);
    if (!file.exists) return null;
    const bytes = await file.bytes();
    const digest = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch (e) {
    return null; // integrity hash is best-effort; evidence stays valid
  }
}

/* ---------------- Index persistence per inspection ---------------- */

export async function loadEvidenceIndex(inspectionId) {
  const list = await readJSON(storageKeyFor("evidence_index", inspectionId), []);
  return Array.isArray(list) ? list : [];
}

export async function saveEvidenceIndex(inspectionId, list) {
  return writeJSON(storageKeyFor("evidence_index", inspectionId), list);
}

/** Inspect the sync-state of evidence files (for the Sync screen). */
export async function countEvidenceFiles(inspectionId) {
  try {
    const dir = new Directory(Paths.document, evidenceDirPath(inspectionId));
    if (!dir.exists) return 0;
    return dir.list().filter((f) => f instanceof File && f.uri.endsWith(".jpg")).length;
  } catch (e) {
    return 0;
  }
}
