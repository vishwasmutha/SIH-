import { NextResponse } from "next/server";
import { getDataset } from "@/server/data";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const state = new URL(request.url).searchParams.get("state");
  const data = await getDataset();
  const districts = data.districts
    .filter((d) => (state && state !== "ALL" ? d.stateCode === state : true))
    .map((d) => {
      const inst = data.institutes.filter((i) => i.districtCode === d.code);
      return {
        ...d,
        institutes: inst.length,
        highRisk: inst.filter((i) => i.riskScore >= 61).length,
        overdue: inst.filter((i) => i.lastInspectionDaysAgo > 90).length,
        beneficiaries: inst.reduce((s, i) => s + i.beneficiariesClaimed, 0),
        fundsLakh: Math.round(inst.reduce((s, i) => s + i.fundAllocatedLakh, 0)),
        avgRisk: Math.round(inst.reduce((s, i) => s + i.riskScore, 0) / Math.max(1, inst.length)),
      };
    });
  return NextResponse.json({ districts });
}
