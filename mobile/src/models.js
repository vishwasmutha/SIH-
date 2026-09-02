/**
 * models.js — plain-JavaScript data contracts shared across the app.
 *
 * These are documented object SHAPES (not classes). The real FastAPI backend
 * should return objects that match these shapes; the app tolerates missing
 * optional fields so a half-populated server response never crashes a screen.
 */

/**
 * Inspection (as delivered by GET /api/inspections and /api/inspections/{id}).
 *
 * @typedef {Object} Inspection
 * @property {string}   id                    — server inspection id (e.g. "INS-2026-000123")
 * @property {string}   instituteId
 * @property {string}   instituteName
 * @property {string}   instituteType         — e.g. "Senior Citizen Support"
 * @property {number}   latitude              — institute GPS latitude
 * @property {number}   longitude             — institute GPS longitude
 * @property {number}   [geofenceRadius]      — metres; falls back to config.GEOFENCE_RADIUS_METERS
 * @property {number}   expectedBeneficiaries
 * @property {string}   priority              — "high" | "medium" | "low"
 * @property {string}   status                — see INSPECTION_STATUS
 * @property {string}   inspectionType        — e.g. "Surprise Inspection"
 * @property {string}   [address]             — full location text
 * @property {string}   assignedAt            — ISO datetime
 * @property {string}   [assignedTo]          — inspector id
 * @property {number}   [previousRiskScore]   — 0..100, if the institute was scored before
 * @property {string[]} [instructions]        — briefing lines
 */

/**
 * Evidence — one live camera capture with full integrity metadata.
 *
 * @typedef {Object} Evidence
 * @property {string}   id
 * @property {string}   inspectionId
 * @property {string}   type            — EVIDENCE_TYPES key
 * @property {string}   fileUri         — LOCAL file:// uri of the persistent copy
 * @property {number}   latitude
 * @property {number}   longitude
 * @property {number}   accuracy        — GPS accuracy in metres at capture time
 * @property {string}   capturedAt      — ISO timestamp recorded at capture time (device clock)
 * @property {string}   deviceTimestamp — ISO timestamp from the device clock (kept separate)
 * @property {string}   remarks
 * @property {string}   hash            — SHA-256 hex digest of the image bytes
 * @property {number}   [fileSize]      — bytes
 * @property {string}   [serverId]      — id returned by the backend after upload
 * @property {string}   syncStatus      — "pending" | "uploading" | "synced" | "failed"
 */

/**
 * ChecklistItem — dynamic, data-driven checklist entries.
 * The backend can later supply these per institute type; the app falls back
 * to built-in demo checklists (src/services/checklist.js).
 *
 * @typedef {Object} ChecklistItem
 * @property {string} id
 * @property {string} category      — e.g. "Facility"
 * @property {string} question
 * @property {boolean} required     — required items must be Pass/Fail (not "not_verified")
 * @property {("pass"|"fail"|"not_verified"|null)} [status]
 * @property {string} [remarks]
 */

/**
 * A single queued offline operation.
 *
 * @typedef {Object} QueueOperation
 * @property {string}   id          — uuid
 * @property {string}   type        — OP_TYPES.EVIDENCE_UPLOAD | OP_TYPES.SUBMIT_INSPECTION
 * @property {Object}   payload     — everything needed to replay the op against the API
 * @property {number}   retryCount
 * @property {string}   createdAt   — ISO
 * @property {string}   status      — OP_STATUS.PENDING/SYNCING/SYNCED/FAILED
 * @property {string}   [lastError] — human readable failure reason
 */

/**
 * Authenticated user (POST /api/auth/login → user).
 *
 * @typedef {Object} AuthUser
 * @property {string} id
 * @property {string} name
 * @property {string} [role]
 * @property {string} [region]
 */

/**
 * Runtime progress of an inspection — everything the inspector does locally.
 * Persisted per inspection (AsyncStorage) so the app survives restarts.
 *
 * @typedef {Object} InspectionRuntime
 * @property {string}   inspectionId
 * @property {string}   [startedAt]
 * @property {string}   [locationVerifiedAt]
 * @property {Object}   [locationFix]        — {latitude, longitude, accuracy, timestamp, withinGeofence, distanceMeters, radiusMeters, spoof}
 * @property {Object}   [checklist]          — { [itemId]: {status, remarks} }
 * @property {string}   [videoStatus]
 * @property {string}   [videoSessionId]
 * @property {string}   [observations]
 * @property {string}   [severity]
 * @property {string}   [submittedAt]
 * @property {string}   [reportId]           — client-generated report id
 * @property {string}   [serverReportId]     — id returned by backend on submit
 * @property {string}   [syncedAt]
 */

export const MODELS = Object.freeze({
  INSPECTION: "Inspection",
  EVIDENCE: "Evidence",
  CHECKLIST_ITEM: "ChecklistItem",
  QUEUE_OPERATION: "QueueOperation",
  AUTH_USER: "AuthUser",
  INSPECTION_RUNTIME: "InspectionRuntime",
});

/**
 * Normalise an inspection from the backend (or demo data) into the app shape.
 * Fills defaults so downstream screens can rely on a stable object.
 */
export function normaliseInspection(raw) {
  if (!raw || typeof raw !== "object") return null;
  return {
    id: String(raw.id ?? raw.inspection_id ?? ""),
    instituteId: String(raw.instituteId ?? raw.institute_id ?? ""),
    instituteName: String(raw.instituteName ?? raw.institute_name ?? "Unknown Institute"),
    instituteType: String(raw.instituteType ?? raw.institute_type ?? "General"),
    latitude: toNumber(raw.latitude ?? raw.lat),
    longitude: toNumber(raw.longitude ?? raw.lng ?? raw.lon),
    geofenceRadius: raw.geofenceRadius ?? raw.geofence_radius ?? null,
    expectedBeneficiaries: toNumber(raw.expectedBeneficiaries ?? raw.expected_beneficiaries ?? 0),
    priority: String(raw.priority ?? "medium").toLowerCase(),
    status: String(raw.status ?? "assigned").toLowerCase(),
    inspectionType: String(raw.inspectionType ?? raw.inspection_type ?? "Field Inspection"),
    address: raw.address ? String(raw.address) : "",
    assignedAt: raw.assignedAt ?? raw.assigned_at ?? new Date().toISOString(),
    assignedTo: raw.assignedTo ?? raw.assigned_to ?? "",
    previousRiskScore: raw.previousRiskScore ?? raw.previous_risk_score ?? null,
    instructions: Array.isArray(raw.instructions)
      ? raw.instructions.map(String)
      : typeof raw.instructions === "string"
      ? raw.instructions.split("\n").map((s) => s.trim()).filter(Boolean)
      : [],
  };
}

function toNumber(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
