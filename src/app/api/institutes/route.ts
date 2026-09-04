import { NextResponse } from "next/server";
import { getDataset } from "@/server/data";
import { filterInstitutes } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const data = await getDataset();
  const rows = filterInstitutes(data, {
    state: url.searchParams.get("state") ?? undefined,
    district: url.searchParams.get("district") ?? undefined,
    scheme: url.searchParams.get("scheme") ?? undefined,
    risk: url.searchParams.get("risk") ?? undefined,
    cctv: url.searchParams.get("cctv") ?? undefined,
    inspection: url.searchParams.get("inspection") ?? undefined,
    complaint: url.searchParams.get("complaint") ?? undefined,
    search: url.searchParams.get("q") ?? undefined,
    fundMinLakh: url.searchParams.get("fundMin") ? Number(url.searchParams.get("fundMin")) : undefined,
    fundMaxLakh: url.searchParams.get("fundMax") ? Number(url.searchParams.get("fundMax")) : undefined,
  });
  const sort = url.searchParams.get("sort") ?? "risk";
  const sorted = rows.slice().sort((a, b) =>
    sort === "risk" ? b.riskScore - a.riskScore :
    sort === "groundTruth" ? a.groundTruthScore - b.groundTruthScore :
    sort === "funds" ? b.fundAllocatedLakh - a.fundAllocatedLakh :
    sort === "overdue" ? b.lastInspectionDaysAgo - a.lastInspectionDaysAgo :
    a.name.localeCompare(b.name));
  const limit = Number(url.searchParams.get("limit") ?? 60);
  return NextResponse.json({ total: sorted.length, count: sorted.slice(0, limit).length, institutes: sorted.slice(0, limit) });
}
