import { NextResponse } from "next/server";
import { getDataset, invalidateCache, logAudit, setEvidenceStatus } from "@/server/data";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const data = await getDataset();
  const status = url.searchParams.get("status");
  const type = url.searchParams.get("type");
  const instituteId = url.searchParams.get("instituteId");
  let rows = data.evidence;
  if (status && status !== "ALL") rows = rows.filter((e) => e.status === status);
  if (type && type !== "ALL") rows = rows.filter((e) => e.type === type);
  if (instituteId) rows = rows.filter((e) => e.instituteId === instituteId);
  rows = rows.slice().sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
  const avg = Math.round(rows.reduce((s, e) => s + e.integrityScore, 0) / Math.max(1, rows.length));
  return NextResponse.json({
    count: rows.length,
    averageIntegrity: avg,
    byStatus: (["VERIFIED", "PENDING_REVIEW", "FLAGGED"] as const).map((s) => ({ status: s, count: rows.filter((e) => e.status === s).length })),
    evidence: rows.slice(0, Number(url.searchParams.get("limit") ?? 120)),
  });
}

export async function PATCH(request: Request) {
  const body = (await request.json()) as { id?: string; status?: "VERIFIED" | "PENDING_REVIEW" | "FLAGGED"; officer?: string };
  if (!body.id || !body.status) return NextResponse.json({ error: "id and status required" }, { status: 400 });
  await setEvidenceStatus(body.id, body.status);
  await logAudit({
    user: body.officer ?? "Dr. A. Raghavan, IAS", role: "NATIONAL_ADMIN",
    action: body.status === "VERIFIED" ? "Evidence approved" : body.status === "FLAGGED" ? "Evidence flagged for re-capture" : "Evidence marked pending review",
    entity: "EVIDENCE", entityId: body.id,
  });
  invalidateCache();
  return NextResponse.json({ ok: true, id: body.id, status: body.status });
}
