import { NextResponse } from "next/server";
import { getDataset } from "@/server/data";
import { ACTIVE_STATUSES } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const data = await getDataset();
  const status = url.searchParams.get("status");
  const instituteId = url.searchParams.get("instituteId");
  const mode = url.searchParams.get("mode");
  const filter = url.searchParams.get("filter");
  let rows = data.inspections;
  if (status && status !== "ALL") rows = rows.filter((r) => r.status === status);
  if (instituteId) rows = rows.filter((r) => r.instituteId === instituteId);
  if (mode && mode !== "ALL") rows = rows.filter((r) => r.mode === mode);
  if (filter === "ACTIVE") rows = rows.filter((r) => ACTIVE_STATUSES.includes(r.status));
  if (filter === "OVERDUE") {
    const overdue = new Set(data.institutes.filter((i) => i.lastInspectionDaysAgo > 90).map((i) => i.id));
    rows = rows.filter((r) => overdue.has(r.instituteId));
  }
  rows = rows.slice().sort((a, b) => b.assignedAt.localeCompare(a.assignedAt));
  return NextResponse.json({
    count: rows.length,
    active: data.inspections.filter((r) => ACTIVE_STATUSES.includes(r.status)).length,
    inspections: rows.slice(0, Number(url.searchParams.get("limit") ?? 120)),
  });
}
