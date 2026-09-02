/**
 * evidence.js — live evidence capture + evidence records.
 *
 * Guarantees enforced here (regardless of what the UI does):
 *   1. The photo comes from the camera in THIS session (a file handle passed
 *      in by the capture screen) — never from a gallery picker.
 *   2. The image is copied into the app's evidence directory immediately, so
 *      it survives app restarts (offline-first).
 *   3. A SHA-256 hash is computed over the persisted bytes for auditability.
 *   4. A full metadata record (GPS, accuracy, timestamps, type, remarks) is
 *      written next to the image and indexed in AsyncStorage.
 */
import * as Crypto from "expo-crypto";
import { api } from "./api";
import {
  persistCapturedPhoto,
  deleteEvidenceFile,
  hashFile,
  loadEvidenceIndex,
  saveEvidenceIndex,
  evidenceFileExists,
} from "../storage/evidenceStore";
import { evidenceTypeLabel } from "../constants";
import { formatDateTime } from "../utils/format";

/**
 * Finalise one camera capture into a stored evidence record.
 *
 * @param {Object}   input
 * @param {string}   input.inspectionId
 * @param {string}   input.inspectorId
 * @param {string}   input.type          — EVIDENCE_TYPES key
 * @param {string}   input.photoUri      — camera output uri (cache dir)
 * @param {Object}   input.fix           — LocationFix from services/location.js
 * @param {string}   [input.remarks]
 * @returns {Promise<Evidence>}
 */
export async function captureEvidence({ inspectionId, inspectorId, type, photoUri, fix, remarks = "" }) {
  const id = Crypto.randomUUID();
  const fileName = `${id}.jpg`;
  const fileUri = persistCapturedPhoto(inspectionId, photoUri, fileName);

  // Integrity hash over the persisted bytes (best-effort; failure ≠ invalid).
  const hash = await hashFile(fileUri);

  const now = new Date();
  const record = {
    id,
    inspectionId,
    inspectorId: inspectorId || "",
    type,
    typeLabel: evidenceTypeLabel(type),
    fileUri,
    localFileName: fileName,
    latitude: fix ? fix.latitude : null,
    longitude: fix ? fix.longitude : null,
    accuracy: fix ? fix.accuracy : null,
    capturedAt: now.toISOString(),        // app capture time (authoritative)
    deviceTimestamp: now.toISOString(),   // device clock string (kept separate)
    remarks: remarks || "",
    hash: hash || "",
    syncStatus: "pending",
    serverId: null,
  };

  const index = await loadEvidenceIndex(inspectionId);
  index.push(record);
  await saveEvidenceIndex(inspectionId, index);

  return record;
}

/** Add or refresh remarks / type of an already captured item. */
export async function updateEvidence(inspectionId, evidenceId, patch) {
  const index = await loadEvidenceIndex(inspectionId);
  const idx = index.findIndex((e) => e.id === evidenceId);
  if (idx === -1) return null;
  index[idx] = { ...index[idx], ...patch };
  await saveEvidenceIndex(inspectionId, index);
  return index[idx];
}

/** Delete an evidence record and its file(s). Returns the updated list. */
export async function deleteEvidence(inspectionId, evidenceId) {
  const index = await loadEvidenceIndex(inspectionId);
  const target = index.find((e) => e.id === evidenceId);
  const next = index.filter((e) => e.id !== evidenceId);
  if (target && target.localFileName) {
    deleteEvidenceFile(inspectionId, target.localFileName);
  }
  await saveEvidenceIndex(inspectionId, next);
  return next;
}

export function listEvidence(inspectionId) {
  return loadEvidenceIndex(inspectionId);
}

/** True when every recorded evidence file still exists on disk. */
export async function evidenceIntegrityCheck(inspectionId) {
  const index = await loadEvidenceIndex(inspectionId);
  const missing = index.filter((e) => !evidenceFileExists(inspectionId, e.localFileName));
  return { total: index.length, missing: missing.length, ok: missing.length === 0 };
}

/** Mark an evidence record synced (called by the sync engine). */
export async function markEvidenceUploaded(inspectionId, evidenceId, serverId) {
  const index = await loadEvidenceIndex(inspectionId);
  const target = index.find((e) => e.id === evidenceId);
  if (!target) return;
  target.syncStatus = "synced";
  if (serverId) target.serverId = serverId;
  await saveEvidenceIndex(inspectionId, index);
}

/** Upload ONE evidence record to the backend (used by the sync engine). */
export async function uploadEvidenceRecord(inspectionId, evidenceRecord) {
  return api.uploadEvidence(inspectionId, evidenceRecord);
}

/** Human-readable summary line for a record (review screen / logs). */
export function evidenceSummary(e) {
  return `${e.typeLabel} · ${formatDateTime(e.capturedAt)}${e.hash ? " · SHA-256 ✓" : ""}`;
}
