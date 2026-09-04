import { NextResponse } from "next/server";
import { getDataset } from "@/server/data";
import { anomalyFeed, complaintAnalytics, computeKpis, cctvHealth, fundSummary, inspectionStatusBreakdown, monthlyInspectionActivity, recommendedInspections, riskDistribution, stateRollups } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const granularity = new URL(request.url).searchParams.get("granularity") ?? "monthly";
  const data = await getDataset();
  return NextResponse.json({
    granularity,
    kpis: computeKpis(data),
    riskDistribution: riskDistribution(data.institutes),
    inspectionStatus: inspectionStatusBreakdown(data.inspections),
    inspectionActivity: monthlyInspectionActivity(data.inspections),
    cctvHealth: cctvHealth(data.cameras),
    funds: fundSummary(data),
    complaints: complaintAnalytics(data.complaints),
    statePerformance: stateRollups(data).slice(0, 12),
    anomalies: anomalyFeed(data, 25).map((a) => ({ id: a.id, label: a.label, severity: a.severity, institute: a.institute.name, detail: a.detail })),
    recommendations: recommendedInspections(data, 10).map((r) => ({ institute: r.institute.name, id: r.institute.id, priority: r.priorityScore, recommendation: r.recommendation })),
  });
}
