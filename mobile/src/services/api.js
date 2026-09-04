/**
 * api.js — the ONLY network boundary of the app.
 *
 * UI components and feature services must never call fetch() directly.
 *
 * Two interchangeable implementations live behind one interface:
 *   - httpApi  → talks to the real FastAPI backend (API_BASE_URL)
 *   - demoApi  → in-process mock used when DEMO_MODE = true
 *
 * Swapping in the real backend later = flipping DEMO_MODE (and setting
 * API_BASE_URL). No UI component needs to change.
 */

import { API_BASE_URL, DEMO_MODE, HTTP_TIMEOUT_MS, apiUrl } from "../config";
import { UploadType, File } from "expo-file-system";
import { normaliseInspection } from "../models";
import { API_URL_PATTERN } from "../config";
import {
  DEMO_INSPECTIONS,
  DEMO_TOKEN,
  DEMO_USER,
  demoInspectionDetail,
  demoSubmitReceipt,
  demoSyncReceipt,
  demoUploadReceipt,
  demoVerifyLocation,
} from "../utils/demoData";

/* ------------------------------------------------------------------ */
/* Errors                                                              */
/* ------------------------------------------------------------------ */

export class ApiError extends Error {
  constructor(message, { status = 0, code = "UNKNOWN", retryable = true } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;         // HTTP status, 0 = network failure
    this.code = code;             // machine-readable code
    this.retryable = retryable;   // whether a retry makes sense
  }
}

const HUMAN_MESSAGES = {
  400: "The server rejected the request. Please check the entered values.",
  401: "Your session has expired. Please log in again.",
  403: "You are not authorised to perform this action.",
  404: "The requested item was not found on the server.",
  408: "The server took too long to respond. Please retry.",
  413: "The evidence file is too large for the server. Please capture a smaller photo.",
  422: "The server found the data incomplete. Please review and retry.",
  429: "Too many requests. Please wait a moment and retry.",
  500: "The server encountered an error. Please retry.",
  502: "The backend service is unreachable. Please retry shortly.",
  503: "The backend service is temporarily unavailable.",
};

function humanForStatus(status) {
  return HUMAN_MESSAGES[status] || `Request failed (HTTP ${status}).`;
}

/* ------------------------------------------------------------------ */
/* Token plumbing (no secrets are ever logged)                         */
/* ------------------------------------------------------------------ */

let currentToken = null;
let unauthorizedHandler = null; // registered by the auth service

export function setCurrentToken(token) {
  currentToken = token || null;
}

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

function authHeaders() {
  return currentToken ? { Authorization: `Bearer ${currentToken}` } : {};
}

/* ------------------------------------------------------------------ */
/* HTTP implementation (real backend)                                  */
/* ------------------------------------------------------------------ */

async function httpJson(path, { method = "GET", body } = {}) {
  let res;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), HTTP_TIMEOUT_MS);
    try {
      res = await fetch(apiUrl(path), {
        method,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...authHeaders(),
        },
        body: body != null ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (e) {
    throw new ApiError(
      e && e.name === "AbortError"
        ? "The server took too long to respond. Please retry."
        : "Cannot reach the server. Check that the backend is running and API_BASE_URL in src/config.js is correct.",
      { code: e && e.name === "AbortError" ? "TIMEOUT" : "NETWORK", retryable: true }
    );
  }

  if (res.status === 401) {
    if (unauthorizedHandler) unauthorizedHandler();
    throw new ApiError(HUMAN_MESSAGES[401], { status: 401, code: "UNAUTHORIZED", retryable: false });
  }
  if (!res.ok) {
    throw new ApiError(humanForStatus(res.status), { status: res.status, code: "HTTP_ERROR" });
  }
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch (e) {
    throw new ApiError("The server returned an unreadable response.", { code: "BAD_JSON" });
  }
}

/**
 * Multipart upload of an evidence file (POST /inspections/{id}/evidence).
 * Uses the expo-file-system native uploader for a real multipart request.
 */
async function httpUploadEvidence(inspectionId, evidence, token) {
  const file = new File(evidence.fileUri);
  if (!file.exists) {
    throw new ApiError("The evidence file is missing on this device.", { code: "FILE_MISSING" });
  }
  const params = {
    evidence_type: evidence.type,
    latitude: String(evidence.latitude),
    longitude: String(evidence.longitude),
    accuracy: String(evidence.accuracy),
    captured_at: evidence.capturedAt,
    remarks: evidence.remarks || "",
    inspection_id: inspectionId,
    inspector_id: evidence.inspectorId || "",
    hash_sha256: evidence.hash || "",
    device_timestamp: evidence.deviceTimestamp || "",
  };
  const result = await file.upload(apiUrl(`/inspections/${inspectionId}/evidence`), {
    httpMethod: "POST",
    uploadType: UploadType.MULTIPART,
    fieldName: "file",
    mimeType: "image/jpeg",
    parameters: params,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (result.status >= 200 && result.status < 300) {
    try {
      return JSON.parse(result.body || "{}");
    } catch (e) {
      return {};
    }
  }
  if (result.status === 401) {
    if (unauthorizedHandler) unauthorizedHandler();
    throw new ApiError(HUMAN_MESSAGES[401], { status: 401, code: "UNAUTHORIZED", retryable: false });
  }
  throw new ApiError(humanForStatus(result.status), { status: result.status, code: "UPLOAD_FAILED" });
}

const httpApi = {
  async login(username, password) {
    const data = await httpJson("/auth/login", { method: "POST", body: { username, password } });
    // Accept both token names so older backend deployments remain compatible.
    if (!data || !(data.access_token || data.token)) {
      throw new ApiError("The server did not return a session token.", { code: "BAD_RESPONSE" });
    }
    return { ...data, access_token: data.access_token || data.token };
  },

  async getInspections() {
    const data = await httpJson("/inspections");
    const list = Array.isArray(data) ? data : data.items || data.inspections || [];
    return list.map(normaliseInspection).filter(Boolean);
  },

  async getInspection(id) {
    const data = await httpJson(`/inspections/${id}`);
    return normaliseInspection(data);
  },

  async verifyLocation(id, fix) {
    const data = await httpJson(`/inspections/${id}/verify-location`, {
      method: "POST",
      body: {
        latitude: fix.latitude,
        longitude: fix.longitude,
        accuracy: fix.accuracy,
        timestamp: fix.timestamp,
      },
    });
    if (typeof data.verified !== "boolean") {
      throw new ApiError("The server returned an unexpected location result.", { code: "BAD_RESPONSE" });
    }
    return data;
  },

  uploadEvidence(inspectionId, evidence) {
    return httpUploadEvidence(inspectionId, evidence, currentToken);
  },

  async submitInspection(id, payload, clientRefId) {
    const data = await httpJson(`/inspections/${id}/submit`, {
      method: "POST",
      body: { ...payload, client_report_id: clientRefId },
    });
    return data;
  },

  async getMe() {
    const data = await httpJson("/me");
    return data;
  },

  async sync(receipt) {
    const data = await httpJson("/sync", { method: "POST", body: receipt });
    return data;
  },

  async getInspectionStatus(id) {
    return httpJson(`/inspections/${id}/status`);
  },
};

/* ------------------------------------------------------------------ */
/* Demo implementation (DEMO_MODE only)                                */
/* ------------------------------------------------------------------ */

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const DEMO_LATENCY = () => 350 + Math.random() * 450;

const demoApi = {
  async login(username, password) {
    await delay(DEMO_LATENCY());
    // Keep demo accounts aligned with backend/main.py seed().
    if ((username === "inspector1" || username === "inspector2") && password === "inspector123") {
      return { ...DEMO_TOKEN, user: DEMO_USER };
    }
    throw new ApiError("Invalid credentials. Use inspector1 or inspector2 with password inspector123.", {
      status: 401,
      code: "INVALID_CREDENTIALS",
      retryable: false,
    });
  },

  async getInspections() {
    await delay(DEMO_LATENCY());
    // Return a fresh copy so the demo can simulate changing statuses.
    return DEMO_INSPECTIONS.map(normaliseInspection);
  },

  async getInspection(id) {
    await delay(DEMO_LATENCY());
    const found = demoInspectionDetail(id);
    if (!found) throw new ApiError("Inspection not found.", { status: 404, code: "NOT_FOUND" });
    return normaliseInspection(found);
  },

  async verifyLocation(id, fix) {
    await delay(DEMO_LATENCY());
    const inspection = demoInspectionDetail(id);
    if (!inspection) throw new ApiError("Inspection not found.", { status: 404, code: "NOT_FOUND" });
    // The demo backend echoes the local geofence result back as "verified".
    return demoVerifyLocation(inspection, fix.distanceMeters ?? 0);
  },

  async uploadEvidence(inspectionId, evidence) {
    await delay(DEMO_LATENCY());
    // The demo "stores" the file reference (it already exists locally).
    return demoUploadReceipt(evidence.id);
  },

  async submitInspection(id, payload, clientRefId) {
    await delay(DEMO_LATENCY());
    return demoSubmitReceipt(id, clientRefId);
  },

  async getMe() {
    await delay(200);
    return DEMO_USER;
  },

  async sync(receipt) {
    await delay(DEMO_LATENCY());
    return demoSyncReceipt();
  },

  async getInspectionStatus(id) {
    await delay(200);
    return { inspection_id: id, video_verification: "not_requested", status: "assigned" };
  },
};

/* ------------------------------------------------------------------ */
/* Public service (always used by the rest of the app)                 */
/* ------------------------------------------------------------------ */

export const api = DEMO_MODE ? demoApi : httpApi;

export const isDemoApi = () => DEMO_MODE === true;

/** Validate at startup that API_BASE_URL looks right (production mode only). */
export function validateBaseUrlConfig() {
  if (DEMO_MODE) return { ok: true, demo: true };
  return {
    ok: API_URL_PATTERN.test(API_BASE_URL),
    demo: false,
    hint:
      "API_BASE_URL must look like http://192.168.x.x:8000/api — 192.168/127.0.0.1 will NOT work from a physical phone.",
  };
}
