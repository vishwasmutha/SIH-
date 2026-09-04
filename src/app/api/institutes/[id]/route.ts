import { NextResponse } from "next/server";
import { getDataset } from "@/server/data";
import { crossSourceComparison } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const data = await getDataset();
  const institute = data.institutes.find((i) => i.id === id);
  if (!institute) return NextResponse.json({ error: "Institute not found" }, { status: 404 });
  return NextResponse.json({
    institute,
    cameras: data.cameras.filter((c) => c.instituteId === id),
    inspections: data.inspections.filter((i) => i.instituteId === id),
    evidence: data.evidence.filter((e) => e.instituteId === id),
    alerts: data.alerts.filter((a) => a.instituteId === id),
    complaints: data.complaints.filter((c) => c.instituteId === id),
    funds: data.funds.filter((f) => f.instituteId === id),
    beneficiaries: data.beneficiaries.find((b) => b.instituteId === id) ?? null,
    inspectors: data.inspectors.filter((i) => i.stateCode === institute.stateCode),
    crossSource: crossSourceComparison(institute),
    auditTrail: data.auditEvents.filter((a) => a.entityId === id).slice(0, 25),
  });
}
