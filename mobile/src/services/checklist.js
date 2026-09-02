/**
 * checklist.js — data-driven inspection checklist source.
 *
 * The real FastAPI backend is expected to serve a checklist per institute type
 * (GET /api/inspections/{id} → checklist). Until then, built-in demo catalogs
 * are keyed by institute-type keyword, with a generic fallback. The checklist
 * UI is a pure renderer of these items — nothing is hardcoded in components.
 */

import { CHECK_ANSWER } from "../constants";

/**
 * Demo checklist catalogs. Categories and items are plain data so the backend
 * can replace them 1:1 (item shape: {id, category, question, required}).
 */
const DEMO_CATALOG = {
  senior: [
    { id: "fac_1", category: "Facility", question: "Facility is operational today", required: true },
    { id: "fac_2", category: "Facility", question: "Infrastructure condition is acceptable (roof, walls, washrooms)", required: true },
    { id: "fac_3", category: "Facility", question: "Required rooms (day-care, medical, kitchen) are accessible", required: true },
    { id: "att_1", category: "Attendance", question: "Attendance register is available", required: true },
    { id: "att_2", category: "Attendance", question: "Beneficiary count matches the register (within tolerance)", required: true },
    { id: "att_3", category: "Attendance", question: "Required staff are present", required: true },
    { id: "act_1", category: "Activities", question: "Scheduled activity is taking place", required: true },
    { id: "act_2", category: "Activities", question: "Required services (meals / care / medical) are being delivered", required: true },
    { id: "doc_1", category: "Documentation", question: "Required records and registers are available", required: true },
    { id: "doc_2", category: "Documentation", question: "Notice board / scheme information is displayed", required: false },
  ],
  training: [
    { id: "fac_1", category: "Facility", question: "Training hall is operational today", required: true },
    { id: "fac_2", category: "Facility", question: "Equipment and toolkits are in usable condition", required: true },
    { id: "att_1", category: "Attendance", question: "Enrolment register is available", required: true },
    { id: "att_2", category: "Attendance", question: "Trainer and support staff are present", required: true },
    { id: "act_1", category: "Activities", question: "The sanctioned batch is running as per plan", required: true },
    { id: "act_2", category: "Activities", question: "Training material is available to beneficiaries", required: true },
    { id: "doc_1", category: "Documentation", question: "Attendance and assessment records are maintained", required: true },
    { id: "doc_2", category: "Documentation", question: "Placement / completion records are available", required: false },
  ],
  education: [
    { id: "fac_1", category: "Facility", question: "Library / learning space is open and operational", required: true },
    { id: "fac_2", category: "Facility", question: "Books and reading material are in usable condition", required: true },
    { id: "att_1", category: "Attendance", question: "Visitor / beneficiary register is available", required: true },
    { id: "att_2", category: "Attendance", question: "Reading-room hours are being followed", required: true },
    { id: "act_1", category: "Activities", question: "Scheduled learning activity is taking place", required: true },
    { id: "doc_1", category: "Documentation", question: "Stock register and issue records are available", required: true },
    { id: "doc_2", category: "Documentation", question: "Notice board / scheme information is displayed", required: false },
  ],
};

const GENERIC = [
  { id: "fac_1", category: "Facility", question: "Facility is operational today", required: true },
  { id: "fac_2", category: "Facility", question: "Infrastructure condition is acceptable", required: true },
  { id: "att_1", category: "Attendance", question: "Attendance register is available", required: true },
  { id: "att_2", category: "Attendance", question: "Beneficiary count matches expectations", required: true },
  { id: "act_1", category: "Activities", question: "Scheduled activity is taking place", required: true },
  { id: "doc_1", category: "Documentation", question: "Required records are available", required: true },
];

function matchCatalog(instituteType) {
  const t = String(instituteType || "").toLowerCase();
  if (/(senior|old age|elder|care|day care)/.test(t)) return DEMO_CATALOG.senior;
  if (/(training|skill|vocational|it|csr|placement)/.test(t)) return DEMO_CATALOG.training;
  if (/(educat|library|school|learning|literacy)/.test(t)) return DEMO_CATALOG.education;
  return null;
}

/**
 * Build the checklist for an inspection.
 * `serverItems` (optional) — items the backend supplied; takes precedence.
 * Returns ChecklistItem[] with initial status.
 */
export function getChecklist(instituteType, serverItems) {
  const source = Array.isArray(serverItems) && serverItems.length
    ? serverItems
    : matchCatalog(instituteType) || GENERIC;

  return source.map((item, index) => ({
    id: String(item.id || `item_${index}`),
    category: String(item.category || "General"),
    question: String(item.question || ""),
    required: item.required !== false,
    status: null, // pass | fail | not_verified
    remarks: "",
  }));
}

/** Complete = every REQUIRED item answered pass/fail (not_verified blocks). */
export function isChecklistComplete(items) {
  return items.every((i) => !i.required || i.status === CHECK_ANSWER.PASS || i.status === CHECK_ANSWER.FAIL);
}

/** Tally for the review screen. */
export function checklistTally(items) {
  let pass = 0, fail = 0, notVerified = 0;
  for (const i of items) {
    if (i.status === CHECK_ANSWER.PASS) pass += 1;
    else if (i.status === CHECK_ANSWER.FAIL) fail += 1;
    else notVerified += 1;
  }
  return { total: items.length, pass, fail, notVerified, complete: isChecklistComplete(items) };
}
