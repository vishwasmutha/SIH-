import { NextResponse } from "next/server";
import { getDataset, invalidateCache, logAudit, setAlertStatus } from "@/server/data";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const data = await getDataset();
  const severity = url.searchParams.get("severity");
  const status = url.searchParams.get("status");
  const category = url.searchParams.get("category");
  let rows = data.alerts;
  if (severity && severity !== "ALL") rows = rows.filter((a) => a.severity === severity);
  if (status && status !== "ALL") rows = rows.filter((a) => a.status === status);
  if (category) rows = rows.filter((a) => a.category === category);
  rows = rows.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return NextResponse.json({
    count: rows.length,
    bySeverity: (["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const).map((s) => ({ severity: s, count: data.alerts.filter((a) => a.severity === s).length })),
    alerts: rows.slice(0, Number(url.searchParams.get("limit") ?? 100)),
  });
}

export async function PATCH(request: Request) {
  const body = (await request.json()) as { id?: string; status?: "OPEN" | "ACKNOWLEDGED" | "REVIEWED"; officer?: string };
  if (!body.id || !body.status) return NextResponse.json({ error: "id and status required" }, { status: 400 });
  await setAlertStatus(body.id, body.status);
  await logAudit({
    user: body.officer ?? "Dr. A. Raghavan, IAS", role: "NATIONAL_ADMIN",
    action: body.status === "REVIEWED" ? "Alert marked reviewed" : "Alert acknowledged", entity: "ALERT", entityId: body.id,
  });
  invalidateCache();
  return NextResponse.json({ ok: true, id: body.id, status: body.status });
}
