/**
 * sync.js — offline-first synchronization engine.
 *
 *                  ONLINE                          OFFLINE
 *                    │                               │
 *        API request succeeds ──► op SYNCED          │
 *                    │                               ▼
 *        API request fails (network)     op stays PENDING (kept with payload)
 *        op stays PENDING  ◄────────────── app restarts / loses data? never
 *                    │
 *        connectivity returns ──► processQueue() replays every op in order
 *
 * Queue operations (AsyncStorage key smart_monitor_v1:sync_queue):
 *   { id, type, payload, retryCount, createdAt, status, lastError }
 *   status: PENDING | SYNCING | SYNCED | FAILED   (see constants.OP_STATUS)
 *
 * Rules:
 *   - Ops are processed strictly in FIFO order (evidence before submit).
 *   - A network failure aborts the pass and leaves remaining ops PENDING.
 *   - A non-retryable server rejection (e.g. 401) marks that op FAILED and
 *     continues with the rest — the inspector can retry individual ops.
 *   - Evidence files live in the app's document dir and are never deleted
 *     until their op is SYNCED.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import { api } from "./api";
import { markEvidenceUploaded, loadEvidenceIndex } from "./evidence";
import { updateRuntime } from "../storage/runtimeStore";
import { readJSON, writeJSON, storageKeyFor } from "../storage/asyncStore";
import { OP_TYPES, OP_STATUS, SYNC_MAX_RETRIES, SYNC_RETRY_BACKOFF_MS } from "../constants";

const QUEUE_KEY = storageKeyFor("sync_queue");

const emitters = new Set();
function emitChange(ops) {
  for (const fn of emitters) {
    try { fn(ops); } catch (e) { /* isolated */ }
  }
}
export function subscribeQueue(fn) {
  emitters.add(fn);
  return () => emitters.delete(fn);
}

export async function loadQueue() {
  const q = await readJSON(QUEUE_KEY, []);
  return Array.isArray(q) ? q : [];
}

export async function saveQueue(ops) {
  await writeJSON(QUEUE_KEY, ops);
  emitChange(ops);
}

/** Create a queued operation. Returns the op. */
export async function enqueueOp(type, payload) {
  const op = {
    id: Crypto.randomUUID(),
    type,
    payload,
    retryCount: 0,
    createdAt: new Date().toISOString(),
    status: OP_STATUS.PENDING,
    lastError: null,
  };
  const ops = await loadQueue();
  ops.push(op);
  await saveQueue(ops);
  return op;
}

export async function getStats() {
  const ops = await loadQueue();
  return {
    total: ops.length,
    pending: ops.filter((o) => o.status === OP_STATUS.PENDING).length,
    syncing: ops.filter((o) => o.status === OP_STATUS.SYNCING).length,
    failed: ops.filter((o) => o.status === OP_STATUS.FAILED).length,
    synced: ops.filter((o) => o.status === OP_STATUS.SYNCED).length,
  };
}

/** Inspections that finished locally but are not yet acked by the server. */
export async function pendingInspectionCount() {
  const ops = await loadQueue();
  const ids = new Set(
    ops
      .filter((o) => o.type === OP_TYPES.SUBMIT_INSPECTION && o.status !== OP_STATUS.SYNCED)
      .map((o) => o.payload.inspectionId)
  );
  return ids.size;
}

/* ------------------------------------------------------------------ */
/* Operation executors                                                  */
/* ------------------------------------------------------------------ */

async function executeEvidenceUpload(op) {
  const { inspectionId, evidenceId } = op.payload;
  const index = await loadEvidenceIndex(inspectionId);
  const record = index.find((e) => e.id === evidenceId);
  if (!record) {
    // Metadata was deleted → nothing to upload; treat as done.
    return { ok: true, skipped: true };
  }
  const receipt = await api.uploadEvidence(inspectionId, record);
  await markEvidenceUploaded(inspectionId, evidenceId, receipt && receipt.evidence_id);
  return { ok: true };
}

async function executeSubmitInspection(op) {
  const { inspectionId, clientReportId, payload } = op.payload;
  const receipt = await api.submitInspection(inspectionId, payload, clientReportId);
  await updateRuntime(inspectionId, {
    serverReportId: (receipt && (receipt.report_id || receipt.reportId)) || null,
    syncedAt: new Date().toISOString(),
    syncStatus: "synced",
  });
  return { ok: true, receipt };
}

const EXECUTORS = {
  [OP_TYPES.EVIDENCE_UPLOAD]: executeEvidenceUpload,
  [OP_TYPES.SUBMIT_INSPECTION]: executeSubmitInspection,
};

/* ------------------------------------------------------------------ */
/* Processor                                                            */
/* ------------------------------------------------------------------ */

let processing = false;

export function isProcessing() {
  return processing;
}

/**
 * Replay the queue once. Safe to call from anywhere (network listener,
 * app foreground, manual button, after login).
 * @returns {Promise<{processed: number, stoppedBecauseOffline: boolean}>}
 */
export async function processQueue() {
  if (processing) return { processed: 0, stoppedBecauseOffline: false };
  processing = true;
  let processed = 0;
  let stoppedBecauseOffline = false;
  try {
    const ops = await loadQueue();
    const active = ops.filter((o) => o.status !== OP_STATUS.SYNCED);
    for (const op of active) {
      const executor = EXECUTORS[op.type];
      if (!executor) {
        op.status = OP_STATUS.FAILED;
        op.lastError = "Unknown operation type.";
        continue;
      }
      op.status = OP_STATUS.SYNCING;
      op.lastError = null;
      await saveQueue(ops);
      try {
        await executor(op);
        op.status = OP_STATUS.SYNCED;
        processed += 1;
        await saveQueue(ops);
      } catch (e) {
        const retryable = e && e.retryable !== false; // ApiError sets this
        if (!retryable) {
          op.status = OP_STATUS.FAILED;
          op.lastError = (e && e.message) || "Rejected by server.";
          await saveQueue(ops);
          continue; // permanent failure — do not block the rest of the queue
        }
        // Network/server hiccup: keep PENDING, stop the pass, retry later.
        op.status = OP_STATUS.PENDING;
        op.retryCount += 1;
        op.lastError = (e && e.message) || "Network unavailable.";
        await saveQueue(ops);
        stoppedBecauseOffline = true;
        break;
      }
    }
  } finally {
    processing = false;
  }
  return { processed, stoppedBecauseOffline };
}

/** Retry one failed op (from the Sync screen). */
export async function retryOp(opId) {
  const ops = await loadQueue();
  const op = ops.find((o) => o.id === opId);
  if (!op) return;
  op.status = OP_STATUS.PENDING;
  op.lastError = null;
  op.retryCount = 0;
  await saveQueue(ops);
}

/**
 * Re-cue an op so it syncs again even after being mark SYNCED — used when a
 * user deletes/re-adds evidence (unused today; kept for future features).
 */
export async function resetSyncedOp(opId) {
  const ops = await loadQueue();
  const op = ops.find((o) => o.id === opId);
  if (!op) return;
  op.status = OP_STATUS.PENDING;
  await saveQueue(ops);
}

export { SYNC_RETRY_BACKOFF_MS, SYNC_MAX_RETRIES };
