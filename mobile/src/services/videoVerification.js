/**
 * videoVerification.js — surprise video-verification STATE ARCHITECTURE.
 *
 * WHAT IS REAL HERE:
 *   A complete, persistable state machine (WAITING → INCOMING → ACTIVE /
 *   DECLINED → COMPLETED) with a pub/sub surface the UI subscribes to, plus a
 *   production polling hook that reads the backend's verification status.
 *
 * WHAT IS NOT HERE (and is deliberately not faked):
 *   - No WebRTC call is placed. `react-native-webrtc` needs a development
 *     build — it cannot run inside Expo Go.
 *   - In demo mode the screen exposes a clearly-labelled "Simulate incoming
 *     request" button so the state machine can be demonstrated. The UI credits
 *     this as a simulation, never as a real call.
 *
 * FUTURE INTEGRATION: swap `placeCall()` with a react-native-webrtc peer
 * connection; the state machine and UI stay unchanged.
 */
import { VC_STATUS } from "../constants";
import { api, isDemoApi } from "./api";

const listeners = new Set();
let currentStatus = VC_STATUS.NOT_REQUESTED;
let sessionId = null;

function emit() {
  for (const fn of listeners) {
    try { fn(getState()); } catch (e) { /* subscriber errors are isolated */ }
  }
}

export function getState() {
  return { status: currentStatus, sessionId, demo: isDemoApi() };
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function setStatus(next, newSessionId) {
  currentStatus = next;
  if (newSessionId !== undefined) sessionId = newSessionId;
  emit();
}

/** Begin listening for an official's verification request. */
export async function waitForRequest(inspectionId) {
  setStatus(VC_STATUS.WAITING);
  try {
    const res = await api.getInspectionStatus(inspectionId);
    if (res && res.video_verification === "incoming") {
      setStatus(VC_STATUS.INCOMING, String(res.session_id || ""));
    } else if (currentStatus === VC_STATUS.WAITING) {
      // No request yet — the screen keeps polling via pollStatus().
    }
  } catch (e) {
    // Polling is best-effort; keep WAITING (UI shows it as such).
  }
}

/** Poll the backend once (production path; the screen schedules this). */
export async function pollStatus(inspectionId) {
  if (currentStatus !== VC_STATUS.WAITING && currentStatus !== VC_STATUS.NOT_REQUESTED) return;
  await waitForRequest(inspectionId);
}

export function acceptRequest() {
  if (currentStatus !== VC_STATUS.INCOMING) return getState();
  setStatus(VC_STATUS.ACTIVE);
  return getState();
}

export function declineRequest() {
  if (currentStatus !== VC_STATUS.INCOMING) return getState();
  setStatus(VC_STATUS.DECLINED);
  return getState();
}

export function completeCall() {
  if (currentStatus !== VC_STATUS.ACTIVE) return getState();
  setStatus(VC_STATUS.COMPLETED);
  return getState();
}

export function resetSession() {
  setStatus(VC_STATUS.NOT_REQUESTED, null);
}

/** Demo-only: pretend an official is requesting a call. Explicitly simulated. */
export function simulateIncomingRequest() {
  if (!isDemoApi()) return;
  setStatus(VC_STATUS.INCOMING, `demo-session-${Math.floor(Math.random() * 1000)}`);
}

/**
 * FUTURE: real WebRTC hook. Intentionally a stub — calling this logs an
 * explicit "not implemented" instead of pretending a call happened.
 */
export async function placeCall() {
  console.info("[videoVerification] WebRTC is not implemented in this build. See README → Future integration.");
  return { ok: false, reason: "webrtc_not_available_in_expo_go" };
}
