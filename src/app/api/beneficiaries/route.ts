import { NextResponse } from "next/server";
import { getDataset } from "@/server/data";
import { beneficiarySummary } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const data = await getDataset();
  const state = url.searchParams.get("state");
  const district = url.searchParams.get("district");
  const scope = data.institutes.filter((i) =>
    (state && state !== "ALL" ? i.stateCode === state : true) && (district && district !== "ALL" ? i.districtCode === district : true));
  const ids = new Set(scope.map((i) => i.id));
  const scoped: typeof data = {
    ...data,
    institutes: scope,
    beneficiaries: data.beneficiaries.filter((b) => ids.has(b.instituteId)),
    complaints: data.complaints.filter((c) => ids.has(c.instituteId)),
  };
  return NextResponse.json({
    summary: beneficiarySummary(scoped),
    privacy: "Aggregated and anonymised. No personally identifiable beneficiary data is exposed at national level.",
    districts: data.districts
      .filter((d) => (state && state !== "ALL" ? d.stateCode === state : true))
      .map((d) => {
        const inst = data.institutes.filter((i) => i.districtCode === d.code);
        const ben = data.beneficiaries.filter((b) => inst.some((i) => i.id === b.instituteId));
        return {
          district: d.name, stateCode: d.stateCode,
          registered: ben.reduce((s, b) => s + b.registered, 0),
          served: ben.reduce((s, b) => s + b.served, 0),
          satisfaction: Math.round(ben.reduce((s, b) => s + b.satisfactionPct, 0) / Math.max(1, ben.length)),
          complaints: data.complaints.filter((c) => inst.some((i) => i.id === c.instituteId)).length,
        };
      }).sort((a, b) => a.satisfaction - b.satisfaction),
    institutes: scope.map((i) => ({ id: i.id, name: i.name, district: i.districtName, state: i.stateName, ...(data.beneficiaries.find((b) => b.instituteId === i.id) ?? {}) })),
  });
}
