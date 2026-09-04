import { NextResponse } from "next/server";
import { getDataset, insertInspection, invalidateCache, logAudit, pushNotification } from "@/server/data";
import type { InspectionStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Surprise inspection workflow entry point.
 * Location is withheld from the institute record; it is released only to the
 * assigned inspector's mobile application after assignment confirmation.
 */
export async function POST(request: Request) {
  const body = (await request.json()) as { instituteId?: string; mode?: "AI_PRIORITY" | "RANDOM"; officer?: string };
  const data = await getDataset();
  const institute = data.institutes.find((i) => i.id === body.instituteId) ??
    data.institutes.find((i) => i.riskScore > 80);
  if (!institute) return NextResponse.json({ error: "No eligible institute" }, { status: 404 });

  const pool = data.inspectors.filter((i) => i.stateCode === institute.stateCode && i.status !== "OFFLINE");
  const inspector = (pool.length ? pool : data.inspectors).sort((a, b) => b.integrityScore - a.integrityScore)[0];
  if (!inspector) return NextResponse.json({ error: "No inspector available" }, { status: 409 });

  const id = `INSP-2026-${String(29900 + data.inspections.length + 1).padStart(6, "0")}`;
  await insertInspection({
    id, instituteId: institute.id, inspectorId: inspector.id, mode: body.mode ?? "AI_PRIORITY",
    status: "ASSIGNED" as InspectionStatus,
    reason: `Surprise inspection — Risk Score ${institute.riskScore} · ${institute.mainRiskFactor}`,
    scheduledFor: new Date(Date.now() + 15 * 60000).toISOString(),
    distanceKm: Math.round((1.2 + (institute.riskScore % 17) / 10) * 10) / 10,
    etaMinutes: 4 + (institute.riskScore % 21), riskBefore: institute.riskScore,
  });
  await logAudit({
    user: body.officer ?? "Dr. A. Raghavan, IAS", role: "NATIONAL_ADMIN",
    action: "Started surprise inspection", entity: "INSPECTION", entityId: id,
  });
  await pushNotification({
    severity: "CRITICAL",
    title: `Surprise inspection generated — ${institute.name}`,
    detail: `${id} · ${institute.districtName}, ${institute.stateName}. Location withheld until inspector confirmation.`,
    link: `/inspections/${id}`,
  });
  invalidateCache();

  return NextResponse.json({
    inspectionId: id,
    institute: { id: institute.id, name: institute.name, riskScore: institute.riskScore, groundTruthScore: institute.groundTruthScore, attendanceReported: institute.attendanceReported, attendanceCctv: institute.attendanceCctv },
    inspector: { id: inspector.id, name: inspector.name, region: inspector.region },
    steps: [
      "Inspection generated",
      "Eligible inspector selected",
      "Assignment pushed to mobile app",
      "Location released to inspector",
      "GPS tracking activated",
      "Geo-fence arrival verification",
      "Live evidence capture",
      "Random video conference (optional)",
      "CCTV + report comparison",
      "Evidence AI analysis",
      "Report generation",
      "Risk score recalculation",
      "Action recommendation review",
    ],
  });
}
