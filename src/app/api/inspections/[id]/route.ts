import { NextResponse } from "next/server";
import { getDataset, invalidateCache, logAudit, updateInspectionStatus } from "@/server/data";
import type { InspectionStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const data = await getDataset();
  const inspection = data.inspections.find((i) => i.id === id);
  if (!inspection) return NextResponse.json({ error: "Inspection not found" }, { status: 404 });
  const institute = data.institutes.find((i) => i.id === inspection.instituteId);
  const inspector = data.inspectors.find((i) => i.id === inspection.inspectorId);
  return NextResponse.json({
    inspection, institute, inspector,
    evidence: data.evidence.filter((e) => e.inspectionId === id),
    cameras: data.cameras.filter((c) => c.instituteId === inspection.instituteId),
    timeline: buildTimeline(inspection.status),
  });
}

/** Status transitions pushed by the Inspector Mobile Application. */
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = (await request.json()) as { status?: InspectionStatus; occupancyObserved?: number; evidenceCount?: number; officer?: string };
  const data = await getDataset();
  const inspection = data.inspections.find((i) => i.id === id);
  if (!inspection || !body.status) return NextResponse.json({ error: "Inspection or status missing" }, { status: 400 });

  const patch: Parameters<typeof updateInspectionStatus>[2] = {};
  if (body.status === "ARRIVED" || body.status === "INSPECTION_ACTIVE") patch.geofenceVerified = true;
  if (body.status === "EN_ROUTE") patch.locationHidden = false;
  if (body.occupancyObserved !== undefined) patch.occupancyObserved = body.occupancyObserved;
  if (body.evidenceCount !== undefined) patch.evidenceCount = body.evidenceCount;
  if (body.status === "REPORT_SUBMITTED") {
    patch.submittedAt = new Date().toISOString();
    const institute = data.institutes.find((i) => i.id === inspection.instituteId);
    if (institute) patch.riskAfter = Math.max(12, Math.round(institute.riskScore * 0.62));
  }
  await updateInspectionStatus(id, body.status, patch);
  await logAudit({
    user: body.officer ?? "Dr. A. Raghavan, IAS", role: "NATIONAL_ADMIN",
    action: `Inspection status → ${body.status.replace(/_/g, " ")}`, entity: "INSPECTION", entityId: id,
  });
  invalidateCache();
  return NextResponse.json({ ok: true, inspectionId: id, status: body.status, timeline: buildTimeline(body.status) });
}

export function buildTimeline(status: InspectionStatus) {
  const order: InspectionStatus[] = ["ASSIGNED", "EN_ROUTE", "ARRIVED", "GEOFENCE_VERIFIED", "INSPECTION_ACTIVE", "EVIDENCE_CAPTURE", "REPORT_SUBMITTED", "CLOSED"];
  const idx = order.indexOf(status);
  return order.map((s, i) => ({ status: s, state: i < idx ? "COMPLETE" : i === idx ? "CURRENT" : "PENDING" }));
}
