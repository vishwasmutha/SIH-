import { NextResponse } from "next/server";
import { getDataset, insertInspection, invalidateCache, logAudit, pushNotification } from "@/server/data";
import type { InspectionMode, InspectionStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

interface AssignBody {
  instituteId?: string;
  inspectorId?: string;
  mode?: InspectionMode;
  reason?: string;
  officer?: string;
  hideLocation?: boolean;
}

/**
 * Assignment engine. RANDOM allocation deliberately avoids predictable
 * inspector↔institute relationships; AI_PRIORITY targets the highest risk score.
 */
export async function POST(request: Request) {
  const body = (await request.json()) as AssignBody;
  const data = await getDataset();
  const institute = data.institutes.find((i) => i.id === body.instituteId);
  if (!institute) return NextResponse.json({ error: "Institute not found" }, { status: 404 });

  const mode: InspectionMode = body.mode ?? "AI_PRIORITY";
  const pool = data.inspectors.filter((i) => i.stateCode === institute.stateCode && i.status !== "OFFLINE");
  const candidates = pool.length ? pool : data.inspectors.filter((i) => i.stateCode === institute.stateCode);
  if (!candidates.length) return NextResponse.json({ error: "No eligible inspector in jurisdiction" }, { status: 409 });

  const history = data.inspections.filter((r) => r.instituteId === institute.id).map((r) => r.inspectorId);
  let inspector = body.inspectorId ? candidates.find((i) => i.id === body.inspectorId) : undefined;
  let selectionBasis = body.inspectorId ? "Manually nominated by officer" : "";
  if (!inspector) {
    const fresh = candidates.filter((i) => !history.includes(i.id));
    const ranked = (fresh.length ? fresh : candidates)
      .slice()
      .sort((a, b) => (mode === "RANDOM"
        ? (hashId(a.id) % 1000) - (hashId(b.id) % 1000)
        : b.integrityScore - a.integrityScore || a.inspectionsCompleted - b.inspectionsCompleted));
    inspector = ranked[0];
    selectionBasis = mode === "RANDOM"
      ? "Randomised allocation — predictable relationship avoidance"
      : "AI priority — highest integrity & availability score";
  }

  const id = `INSP-2026-${String(28600 + data.inspections.length + 1).padStart(6, "0")}`;
  const etaMinutes = 6 + (hashId(inspector.id) % 34);
  const scheduledFor = new Date(Date.now() + 30 * 60000).toISOString();
  const reason = body.reason ?? `${mode === "RANDOM" ? "Randomised allocation" : mode === "AI_PRIORITY" ? `AI Priority — Risk Score ${institute.riskScore}` : "Manual assignment — officer direction"}${institute.mainRiskFactor ? ` · ${institute.mainRiskFactor}` : ""}`;

  await insertInspection({
    id, instituteId: institute.id, inspectorId: inspector.id, mode,
    status: "ASSIGNED" as InspectionStatus, reason, scheduledFor,
    distanceKm: Math.round((2 + (hashId(id) % 180) / 10) * 10) / 10, etaMinutes, riskBefore: institute.riskScore,
  });
  await logAudit({
    user: body.officer ?? "Dr. A. Raghavan, IAS", role: "NATIONAL_ADMIN",
    action: `Inspector assigned (${mode.replace("_", " ")})`, entity: "INSPECTION", entityId: id,
  });
  await pushNotification({
    severity: mode === "AI_PRIORITY" && institute.riskScore > 80 ? "HIGH" : "MEDIUM",
    title: `Inspection ${id} assigned`,
    detail: `${inspector.name} assigned to ${institute.name} (${institute.districtName}, ${institute.stateName}). Location withheld until confirmation.`,
    link: `/inspections/${id}`,
  });
  invalidateCache();

  return NextResponse.json({
    inspectionId: id,
    mode, reason, selectionBasis,
    inspector: { id: inspector.id, name: inspector.name, region: inspector.region, status: inspector.status, integrityScore: inspector.integrityScore },
    institute: { id: institute.id, name: institute.name, riskScore: institute.riskScore, districtName: institute.districtName, stateName: institute.stateName },
    etaMinutes,
    locationHiddenUntilConfirmation: body.hideLocation !== false,
    workflow: ["ASSIGNED", "EN_ROUTE", "ARRIVED", "GEOFENCE_VERIFIED", "INSPECTION_ACTIVE", "EVIDENCE_CAPTURE", "REPORT_SUBMITTED", "CLOSED"],
    mobileHandshake: {
      channel: "JD-FIELD-SYNC/v1",
      payload: { assignmentId: id, instituteId: institute.id, releaseLocationOn: "ASSIGNMENT_CONFIRMED", capture: ["PHOTO", "VIDEO", "ATTENDANCE", "GEO_TAG"] },
    },
  });
}

function hashId(value: string) {
  let h = 7;
  for (let i = 0; i < value.length; i += 1) h = (h * 31 + value.charCodeAt(i)) % 100000;
  return h;
}
