import { NextResponse } from "next/server";
import { getDataset } from "@/server/data";
import { stateRollups } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code");
  const data = await getDataset();
  const rollups = stateRollups(data);
  if (code) {
    const rollup = rollups.find((r) => r.code === code);
    if (!rollup) return NextResponse.json({ error: "State not found" }, { status: 404 });
    return NextResponse.json({
      state: rollup,
      states: data.states.filter((s) => s.code === code),
      districts: data.districts.filter((d) => d.stateCode === code).map((d) => ({
        ...d,
        institutes: data.institutes.filter((i) => i.districtCode === d.code).length,
        highRisk: data.institutes.filter((i) => i.districtCode === d.code && i.riskScore >= 61).length,
        beneficiaries: data.institutes.filter((i) => i.districtCode === d.code).reduce((s, i) => s + i.beneficiariesClaimed, 0),
      })),
      institutes: data.institutes.filter((i) => i.stateCode === code),
    });
  }
  return NextResponse.json({ states: data.states, rollups });
}
