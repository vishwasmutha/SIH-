import { NextResponse } from "next/server";
import { getDataset } from "@/server/data";
import { complaintAnalytics } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const data = await getDataset();
  const status = url.searchParams.get("status");
  let rows = data.complaints;
  if (status && status !== "ALL") rows = rows.filter((c) => c.status === status);
  const hotspots = data.districts.map((d) => {
    const inst = data.institutes.filter((i) => i.districtCode === d.code);
    const ids = new Set(inst.map((i) => i.id));
    const list = data.complaints.filter((c) => ids.has(c.instituteId));
    return { district: d.name, stateCode: d.stateCode, lat: d.lat, lng: d.lng, complaints: list.length, institutes: inst.length };
  }).filter((h) => h.complaints > 0).sort((a, b) => b.complaints - a.complaints);
  return NextResponse.json({
    analytics: complaintAnalytics(data.complaints),
    hotspots: hotspots.slice(0, 20),
    complaints: rows.slice(0, Number(url.searchParams.get("limit") ?? 120)),
  });
}
