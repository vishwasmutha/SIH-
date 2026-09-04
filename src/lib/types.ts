/**
 * JAN-DRISHTI — Domain model
 * Shared contract between the web command centre, the REST API layer and the
 * Inspector Mobile Application. Every entity is designed to be persisted in
 * PostgreSQL/PostGIS and streamed to/from the mobile field application.
 */

export type RiskLevel = "LOW" | "MODERATE" | "HIGH" | "CRITICAL";
export type InstituteStatus = "ACTIVE" | "NEEDS_REVIEW" | "UNDER_INSPECTION" | "SUSPENDED";
export type InstituteHealth = "HEALTHY" | "NEEDS_REVIEW" | "HIGH_RISK" | "CRITICAL";

export type InspectionMode = "RANDOM" | "AI_PRIORITY" | "MANUAL";

export type InspectionStatus =
  | "ASSIGNED"
  | "EN_ROUTE"
  | "ARRIVED"
  | "GEOFENCE_VERIFIED"
  | "INSPECTION_ACTIVE"
  | "EVIDENCE_CAPTURE"
  | "REPORT_SUBMITTED"
  | "CLOSED";

export type InspectorStatus = "ONLINE" | "ON_INSPECTION" | "AVAILABLE" | "OFFLINE";

export type EvidenceType =
  | "LIVE_PHOTO"
  | "LIVE_VIDEO"
  | "INSPECTION_REPORT"
  | "CCTV_SNAPSHOT"
  | "VC_RECORD"
  | "DOCUMENT";

export type EvidenceStatus = "VERIFIED" | "PENDING_REVIEW" | "FLAGGED";

export type AlertSeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";

export type UserRole = "NATIONAL_ADMIN" | "STATE_OFFICIAL" | "DISTRICT_OFFICIAL" | "INSPECTION_OFFICER" | "AUDITOR";

export interface DemoUser {
  id: string;
  name: string;
  role: UserRole;
  roleLabel: string;
  designation: string;
  scope: { states: string[] | "ALL"; districts: string[] | "ALL" };
  employeeCode: string;
}

export interface StateEntity {
  code: string;
  name: string;
  region: "NORTH" | "SOUTH" | "EAST" | "WEST" | "CENTRAL" | "NORTHEAST" | "UT";
  lat: number;
  lng: number;
}

export interface DistrictEntity {
  code: string;
  name: string;
  stateCode: string;
  lat: number;
  lng: number;
}

export interface RiskFactor {
  label: string;
  severity: "HIGH" | "MEDIUM" | "LOW";
  points: number;
  detail: string;
}

export interface GroundTruthBreakdownItem {
  key: string;
  label: string;
  score: number;
  weight: number;
  note: string;
}

export interface AiFinding {
  kind: "FINDING" | "WARNING" | "ACTION";
  text: string;
}

export interface Institute {
  id: string;
  name: string;
  type: string;
  scheme: string;
  stateCode: string;
  stateName: string;
  districtCode: string;
  districtName: string;
  lat: number;
  lng: number;
  status: InstituteStatus;
  health: InstituteHealth;
  registrationNo: string;
  registrationValid: boolean;
  establishedYear: number;
  riskScore: number;
  riskLevel: RiskLevel;
  groundTruthScore: number;
  outcomeScore: number;
  evidenceIntegrityScore: number;
  beneficiariesClaimed: number;
  beneficiariesObserved: number;
  attendanceReported: number;
  attendanceCctv: number;
  attendanceInspector: number;
  beneficiaryConfirmations: number;
  staffStrength: number;
  staffAttendancePct: number;
  cctvCameras: number;
  cctvOnline: number;
  cctvUptimePct: number;
  lastInspectionDaysAgo: number;
  inspectionsDone: number;
  inspectionOverdueDays: number;
  nextInspectionInDays: number | null;
  complaintCount: number;
  complaintTrendPct: number;
  fundAllocatedLakh: number;
  fundReleasedLakh: number;
  fundUtilizedLakh: number;
  capacity: number;
  riskFactors: RiskFactor[];
  groundTruthBreakdown: GroundTruthBreakdownItem[];
  aiSummary: string;
  aiFindings: AiFinding[];
  mainRiskFactor: string;
  recommendedAction: string;
  outcomeBreakdown: { label: string; score: number }[];
}

export interface Camera {
  id: string;
  instituteId: string;
  instituteName: string;
  districtName: string;
  stateName: string;
  label: string;
  zone: "RECEPTION" | "CLASSROOM" | "DINING_AREA" | "ACTIVITY_AREA" | "DORMITORY" | "WORKSHOP" | "GATE";
  online: boolean;
  streamStatus: "LIVE" | "OFFLINE" | "DEGRADED";
  fps: number;
  latencyMs: number;
  quality: "HD_1080P" | "HD_720P" | "SD_480P";
  aiVision: "ACTIVE" | "IDLE" | "UNAVAILABLE";
  lastFrameSecondsAgo: number;
  lastOnlineMinutesAgo: number;
  headcount: number;
  peakHeadcount: number;
  avgHeadcount: number;
  capacity: number;
  reportedAttendance: number;
  detectionConfidence: number;
  detections: { x: number; y: number; w: number; h: number; id: number; conf: number }[];
  occupancyTrend: { hour: string; count: number }[];
  anomaly: string | null;
}

export interface Inspector {
  id: string;
  name: string;
  stateCode: string;
  stateName: string;
  region: string;
  status: InspectorStatus;
  lat: number;
  lng: number;
  currentAssignment: string | null;
  currentInstituteId: string | null;
  lastInspectionDaysAgo: number;
  inspectionsCompleted: number;
  avgInspectionMinutes: number;
  evidenceQualityPct: number;
  integrityScore: number;
  integrityFlags: string[];
  phoneMasked: string;
  integrityNote: string;
}

export interface Inspection {
  id: string;
  instituteId: string;
  instituteName: string;
  districtName: string;
  stateName: string;
  inspectorId: string;
  inspectorName: string;
  mode: InspectionMode;
  status: InspectionStatus;
  reason: string;
  assignedAt: string;
  scheduledFor: string;
  startedAt: string | null;
  submittedAt: string | null;
  durationMinutes: number;
  distanceKm: number;
  etaMinutes: number;
  geofenceVerified: boolean;
  evidenceCount: number;
  findings: { label: string; severity: "HIGH" | "MEDIUM" | "LOW" | "OK"; text: string }[];
  riskBefore: number;
  riskAfter: number | null;
  score: number | null;
  locationHidden: boolean;
  occupancyObserved: number | null;
  vcInitiated: boolean;
}

export interface Evidence {
  id: string;
  inspectionId: string;
  instituteId: string;
  instituteName: string;
  inspectorId: string;
  inspectorName: string;
  type: EvidenceType;
  capturedAt: string;
  lat: number;
  lng: number;
  device: string;
  sizeKb: number;
  hash: string;
  integrityScore: number;
  status: EvidenceStatus;
  checks: { label: string; pass: boolean; note: string }[];
  aiNote: string;
}

export interface Alert {
  id: string;
  severity: AlertSeverity;
  category: string;
  title: string;
  what: string;
  why: string;
  evidenceRef: string;
  riskImpact: number;
  recommendedAction: string;
  instituteId: string;
  instituteName: string;
  stateName: string;
  districtName: string;
  createdAt: string;
  status: "OPEN" | "ACKNOWLEDGED" | "REVIEWED";
  cameraId?: string;
}

export interface Complaint {
  id: string;
  instituteId: string;
  instituteName: string;
  districtName: string;
  stateName: string;
  category: string;
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED";
  severity: "CRITICAL" | "HIGH" | "NORMAL";
  receivedAt: string;
  resolvedInDays: number | null;
  channel: "HELPLINE" | "PORTAL" | "FIELD" | "MOBILE_APP";
}

export interface FundRecord {
  id: string;
  instituteId: string;
  scheme: string;
  fy: string;
  allocatedLakh: number;
  releasedLakh: number;
  utilizedLakh: number;
  beneficiaries: number;
  activities: number;
  outcomeScore: number;
  groundTruthScore: number;
  flagged: boolean;
  note: string;
}

export interface BeneficiaryStats {
  instituteId: string;
  registered: number;
  served: number;
  avgAttendancePct: number;
  serviceFrequencyDays: number;
  feedbackResponsePct: number;
  satisfactionPct: number;
  notSatisfiedPct: number;
  serviceReceivedPct: number;
  complaints: number;
  unresolved: number;
  categories: { label: string; pct: number }[];
}

export interface AuditEvent {
  id: string;
  at: string;
  user: string;
  role: string;
  action: string;
  entity: string;
  entityId: string;
  status: "SUCCESS" | "PENDING" | "DENIED";
  ip: string;
}

export interface SystemService {
  key: string;
  name: string;
  status: "HEALTHY" | "WARNING" | "CRITICAL";
  uptimePct: number;
  latencyMs: number;
  detail: string;
  region: string;
}

export interface Notification {
  id: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  title: string;
  detail: string;
  at: string;
  read: boolean;
  link?: string;
}

export interface Dataset {
  generatedAt: string;
  states: StateEntity[];
  districts: DistrictEntity[];
  institutes: Institute[];
  cameras: Camera[];
  inspectors: Inspector[];
  inspections: Inspection[];
  evidence: Evidence[];
  alerts: Alert[];
  complaints: Complaint[];
  funds: FundRecord[];
  beneficiaries: BeneficiaryStats[];
  auditEvents: AuditEvent[];
  services: SystemService[];
  notifications: Notification[];
}
