/**
 * demoData.js — sample backend payloads used ONLY in DEMO_MODE.
 *
 * These mirror the FastAPI response shapes exactly (see models.js), so the
 * mock service is a drop-in replacement for the real backend.
 *
 * Demo institutes are fictional; their coordinates are real landmarks in
 * Lucknow, Uttar Pradesh so a live GPS fix always produces a real, measurable
 * distance (see DEMO_GEOFENCE_OVERRIDE in config.js).
 */

const LKO = { lat: 26.8467, lng: 80.9462 }; // Hazratganj, Lucknow

export const DEMO_USER = {
  id: "INSP-2026-001",
  name: "Anil Kumar Verma",
  role: "inspector",
  region: "Lucknow North Zone",
};

export const DEMO_TOKEN = {
  access_token: "demo.access.token.web",
  token_type: "bearer",
};

export const DEMO_INSPECTIONS = [
  {
    id: "INS-2026-000101",
    instituteId: "INST-2019-045",
    instituteName: "Sahyog Senior Centre",
    instituteType: "Senior Citizen Support",
    latitude: LKO.lat + 0.0021,
    longitude: LKO.lng + 0.0017,
    geofenceRadius: 150,
    expectedBeneficiaries: 50,
    priority: "high",
    status: "assigned",
    inspectionType: "Surprise Inspection",
    address: "12, Rani Laxmi Bai Marg, Hazratganj, Lucknow, UP 226001",
    assignedAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    assignedTo: "INSP-2026-001",
    previousRiskScore: 68,
    instructions: [
      "Verify beneficiary count against the attendance register.",
      "Check that the day-care room and medical room are operational.",
      "Confirm midday meal quality and serving records.",
      "Speak with at least 3 beneficiaries about service satisfaction.",
    ],
  },
  {
    id: "INS-2026-000102",
    instituteId: "INST-2021-118",
    instituteName: "Aarohan Skill Development Centre",
    instituteType: "Vocational Training",
    latitude: LKO.lat + 0.0045,
    longitude: LKO.lng - 0.0032,
    geofenceRadius: 120,
    expectedBeneficiaries: 120,
    priority: "medium",
    status: "assigned",
    inspectionType: "Scheduled Inspection",
    address: "Plot 7, Sector 12, Indira Nagar, Lucknow, UP 226016",
    assignedAt: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
    assignedTo: "INSP-2026-001",
    previousRiskScore: 41,
    instructions: [
      "Confirm training batches are running per the sanctioned plan.",
      "Verify enrolment register and attendance for the last 30 days.",
      "Check toolkits and equipment inventory.",
    ],
  },
  {
    id: "INS-2026-000103",
    instituteId: "INST-2017-032",
    instituteName: "Udaan Community Library & Learning Hub",
    instituteType: "Community Education",
    latitude: LKO.lat - 0.0018,
    longitude: LKO.lng + 0.0051,
    geofenceRadius: 180,
    expectedBeneficiaries: 80,
    priority: "low",
    status: "assigned",
    inspectionType: "Follow-up Inspection",
    address: "B-14, Gomti Nagar Extension, Lucknow, UP 226010",
    assignedAt: new Date(Date.now() - 1000 * 60 * 60 * 49).toISOString(),
    assignedTo: "INSP-2026-001",
    previousRiskScore: 22,
    instructions: [
      "Follow-up on the book-stock replenishment recommended earlier.",
      "Verify reading-room hours adhere to the scheme guidelines.",
    ],
  },
];

/** Inspection detail payloads keyed by inspection id (adds live detail fields). */
export function demoInspectionDetail(id) {
  return DEMO_INSPECTIONS.find((i) => i.id === id) || null;
}

/** Location verification response — mirrors POST /inspections/{id}/verify-location. */
export function demoVerifyLocation(inspection, distanceMeters) {
  return {
    verified: true, // demo backend accepts; geofence gating still runs locally
    distance_meters: Math.round(distanceMeters * 10) / 10,
    geofence_radius_meters: inspection.geofenceRadius || 150,
    demo: true,
  };
}

/** Submission receipt. */
export function demoSubmitReceipt(inspectionId, clientRefId) {
  return {
    report_id: clientRefId,
    inspection_id: inspectionId,
    status: "received",
    received_at: new Date().toISOString(),
    demo: true,
  };
}

/** Evidence upload receipt. */
export function demoUploadReceipt(evidenceId) {
  return {
    evidence_id: `EV-${Date.now().toString(36)}-${evidenceId.slice(0, 6)}`,
    status: "stored",
    demo: true,
  };
}

/** Sync receipt for POST /sync. */
export function demoSyncReceipt() {
  return { accepted: true, processed_at: new Date().toISOString(), demo: true };
}
