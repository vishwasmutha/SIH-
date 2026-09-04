import { NextResponse } from "next/server";
import { getDataset } from "@/server/data";
import { globalSearch } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  const data = await getDataset();
  const results = globalSearch(data, q);
  return NextResponse.json({
    query: q,
    groups: [
      { key: "institutes", label: "Institutes & NGOs", count: results.institutes.length, items: results.institutes.map((i) => ({ id: i.id, title: i.name, subtitle: `${i.id} · ${i.districtName}, ${i.stateName}`, href: `/institutes/${i.id}`, meta: `Risk ${i.riskScore}` })) },
      { key: "inspections", label: "Inspections", count: results.inspections.length, items: results.inspections.map((i) => ({ id: i.id, title: i.id, subtitle: `${i.instituteName} · ${i.inspectorName}`, href: `/inspections/${i.id}`, meta: i.status })) },
      { key: "inspectors", label: "Inspectors", count: results.inspectors.length, items: results.inspectors.map((i) => ({ id: i.id, title: i.name, subtitle: `${i.id} · ${i.region}`, href: `/inspectors?focus=${i.id}`, meta: i.status })) },
      { key: "evidence", label: "Evidence", count: results.evidence.length, items: results.evidence.map((e) => ({ id: e.id, title: e.id, subtitle: `${e.instituteName} · ${e.type}`, href: `/evidence?focus=${e.id}`, meta: e.status })) },
      { key: "alerts", label: "Alerts", count: results.alerts.length, items: results.alerts.map((a) => ({ id: a.id, title: a.title, subtitle: `${a.instituteName} · ${a.severity}`, href: `/alerts?focus=${a.id}`, meta: a.status })) },
    ],
  });
}
