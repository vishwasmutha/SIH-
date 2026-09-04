import { NextResponse } from "next/server";
import { getDataset } from "@/server/data";
import { recommendedInspections, riskDistribution } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const data = await getDataset();
  const minRisk = Number(url.searchParams.get("min") ?? 0);
  const limit = Number(url.searchParams.get("limit") ?? 10);
  const ranked = data.institutes
    .filter((i) => i.riskScore >= minRisk)
    .slice()
    .sort((a, b) => b.riskScore - a.riskScore)
    .slice(0, limit)
    .map((i, idx) => ({
      rank: idx + 1,
      institute: { id: i.id, name: i.name, state: i.stateName, district: i.districtName },
      riskScore: i.riskScore, riskLevel: i.riskLevel, groundTruthScore: i.groundTruthScore,
      mainRiskFactor: i.mainRiskFactor, lastInspectionDaysAgo: i.lastInspectionDaysAgo,
      recommendedAction: i.recommendedAction, riskFactors: i.riskFactors,
    }));
  return NextResponse.json({
    distribution: riskDistribution(data.institutes),
    topRequiringAttention: ranked,
    recommendedInspections: recommendedInspections(data, limit).map((r) => ({
      institute: { id: r.institute.id, name: r.institute.name, state: r.institute.stateName },
      priorityScore: r.priorityScore, reasons: r.reasons, recommendation: r.recommendation,
    })),
    explainability: {
      model: "weighted-indicator scoring (explainable, rule-based prototype)",
      bands: [{ band: "0–30", level: "LOW" }, { band: "31–60", level: "MODERATE" }, { band: "61–80", level: "HIGH" }, { band: "81–100", level: "CRITICAL" }],
      note: "Scores are risk indicators for prioritisation only, not findings of wrongdoing.",
    },
  });
}
