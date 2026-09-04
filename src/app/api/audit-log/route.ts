import { NextResponse } from "next/server";
import { getDataset } from "@/server/data";

export const dynamic = "force-dynamic";

/** Immutable-style audit trail (append-only via application layer, WORM retention policy). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const data = await getDataset();
  const entity = url.searchParams.get("entity");
  const user = url.searchParams.get("user");
  let rows = data.auditEvents;
  if (entity && entity !== "ALL") rows = rows.filter((a) => a.entity === entity);
  if (user) rows = rows.filter((a) => a.user.toLowerCase().includes(user.toLowerCase()));
  return NextResponse.json({
    count: rows.length,
    appendOnly: true,
    retention: "10 years · WORM object storage · hash-chained records",
    events: rows.slice(0, Number(url.searchParams.get("limit") ?? 150)),
  });
}
