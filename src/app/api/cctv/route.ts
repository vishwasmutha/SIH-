import { NextResponse } from "next/server";
import { getDataset } from "@/server/data";
import { cctvHealth } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const data = await getDataset();
  let rows = data.cameras;
  const state = url.searchParams.get("state");
  const status = url.searchParams.get("status");
  const instituteId = url.searchParams.get("instituteId");
  if (state && state !== "ALL") rows = rows.filter((c) => data.institutes.find((i) => i.id === c.instituteId)?.stateCode === state);
  if (instituteId) rows = rows.filter((c) => c.instituteId === instituteId);
  if (status === "OFFLINE") rows = rows.filter((c) => !c.online);
  if (status === "LIVE") rows = rows.filter((c) => c.online);
  if (status === "MISMATCH") rows = rows.filter((c) => c.anomaly === "ATTENDANCE_MISMATCH");
  return NextResponse.json({ health: cctvHealth(data.cameras), count: rows.length, cameras: rows.slice(0, Number(url.searchParams.get("limit") ?? 90)) });
}
