import { NextResponse } from "next/server";
import { getDataset } from "@/server/data";
import { inspectorIntegrity } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const data = await getDataset();
  const state = url.searchParams.get("state");
  const status = url.searchParams.get("status");
  const rows = data.inspectors.filter((i) => {
    if (state && state !== "ALL" && i.stateCode !== state) return false;
    if (status && status !== "ALL" && i.status !== status) return false;
    return true;
  });
  return NextResponse.json({
    count: rows.length,
    inspectors: rows,
    integrityReview: inspectorIntegrity(data).filter((r) => r.inspector.integrityFlags.length > 0).slice(0, 12).map((r) => r.inspector),
  });
}
