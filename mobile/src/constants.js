/**
 * constants.js — app-wide constants, metadata maps and status vocabularies.
 * UI components read labels/metadata from here instead of hardcoding strings.
 */

export const APP_NAME = "Smart Monitor";
export const APP_SUBTITLE = "Inspector Field App";
export const APP_TAGLINE = "Smart Real-Time Monitoring Ecosystem";

/** Inspection lifecycle statuses. */
export const INSPECTION_STATUS = {
  ASSIGNED: "assigned",
  IN_PROGRESS: "in_progress",
  COMPLETED: "completed", // submitted locally; may await sync
  PENDING_SYNC: "pending_sync",
  SYNCED: "synced",
};

export const STATUS_LABELS = {
  assigned: "Assigned",
  in_progress: "In Progress",
  completed: "Completed",
  pending_sync: "Pending Sync",
  synced: "Synced",
};

/** Priority levels. */
export const PRIORITY = {
  HIGH: "high",
  MEDIUM: "medium",
  LOW: "low",
};

export const PRIORITY_META = {
  high: { label: "High", color: "#C0392B", bg: "#FDECEA" },
  medium: { label: "Medium", color: "#B45309", bg: "#FEF3E2" },
  low: { label: "Low", color: "#1E7B45", bg: "#E8F5EE" },
};

/** Evidence types captured with the live camera. */
export const EVIDENCE_TYPES = [
  { key: "entrance", label: "Institute Entrance", icon: "home", description: "Front view of the institute / gate" },
  { key: "facility", label: "Facility / Activity", icon: "cog", description: "Rooms, equipment or running activity" },
  { key: "beneficiary", label: "Beneficiary Presence", icon: "people", description: "Beneficiaries present on site" },
  { key: "document", label: "Attendance / Document", icon: "document-text", description: "Registers, records, notice boards" },
  { key: "other", label: "Other", icon: "camera", description: "Any other relevant evidence" },
];

export function evidenceTypeLabel(key) {
  const t = EVIDENCE_TYPES.find((e) => e.key === key);
  return t ? t.label : key;
}

/** Checklist answer values. */
export const CHECK_ANSWER = {
  PASS: "pass",
  FAIL: "fail",
  NOT_VERIFIED: "not_verified",
};

export const CHECK_ANSWER_META = {
  pass: { label: "Pass", color: "#1E7B45", bg: "#E8F5EE" },
  fail: { label: "Fail", color: "#C0392B", bg: "#FDECEA" },
  not_verified: { label: "Not Verified", color: "#5B6B7C", bg: "#EEF2F6" },
};

/** Observation severity levels. */
export const SEVERITY = {
  NORMAL: "normal",
  CONCERN: "concern",
  CRITICAL: "critical",
};

export const SEVERITY_META = {
  normal: { label: "Normal", color: "#1E7B45", bg: "#E8F5EE" },
  concern: { label: "Concern", color: "#B45309", bg: "#FEF3E2" },
  critical: { label: "Critical", color: "#C0392B", bg: "#FDECEA" },
};

/** Video verification session states (UI architecture for future WebRTC). */
export const VC_STATUS = {
  NOT_REQUESTED: "not_requested",
  WAITING: "waiting",
  INCOMING: "incoming",
  ACTIVE: "active",
  DECLINED: "declined",
  COMPLETED: "completed",
};

export const VC_STATUS_META = {
  not_requested: { label: "Not requested", short: "Not requested", color: "#5B6B7C", bg: "#EEF2F6" },
  waiting: { label: "Checking for requests…", short: "Waiting", color: "#B45309", bg: "#FEF3E2" },
  incoming: { label: "Incoming verification request", short: "Incoming", color: "#B45309", bg: "#FEF3E2" },
  active: { label: "Video verification in progress", short: "Active", color: "#1E7B45", bg: "#E8F5EE" },
  declined: { label: "Request declined", short: "Declined", color: "#C0392B", bg: "#FDECEA" },
  completed: { label: "Video verification completed", short: "Completed", color: "#1E7B45", bg: "#E8F5EE" },
};

/** Sync queue operation types. */
export const OP_TYPES = {
  EVIDENCE_UPLOAD: "evidence_upload",
  SUBMIT_INSPECTION: "submit_inspection",
};

/** Sync queue operation statuses. */
export const OP_STATUS = {
  PENDING: "PENDING",
  SYNCING: "SYNCING",
  SYNCED: "SYNCED",
  FAILED: "FAILED",
};

export const OP_STATUS_META = {
  PENDING: { label: "Pending", color: "#B45309", bg: "#FEF3E2" },
  SYNCING: { label: "Syncing…", color: "#1D4ED8", bg: "#E8EFFD" },
  SYNCED: { label: "Synced", color: "#1E7B45", bg: "#E8F5EE" },
  FAILED: { label: "Failed", color: "#C0392B", bg: "#FDECEA" },
};

/** Mock-location detection report strings (kept in one place). */
export const SPOOF_CHECK = {
  AVAILABLE: "available",
  NOT_AVAILABLE: "not_available",
  NOT_DETECTED: "not_detected",
  DETECTED: "detected",
};

export const SPOOF_DETECTION_LABEL =
  "Mock-location detection support depends on the OS and the Expo Go runtime. Where the platform does not expose a reliable signal, the app reports the check as unavailable instead of pretending it works.";
