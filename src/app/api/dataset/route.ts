import { NextResponse } from "next/server";
import { getDataset } from "@/server/data";
import { computeKpis } from "@/lib/analytics";

export const dynamic = "force-dynamic";

/** Aggregated bootstrap payload consumed by the command-centre client store. */
export async function GET() {
  const data = await getDataset();
  return NextResponse.json({ ...data, demoMode: true, kpis: computeKpis(data) });
}
