import { NextResponse } from "next/server";
import { getDataset } from "@/server/data";
import { fundSummary } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const data = await getDataset();
  const state = url.searchParams.get("state");
  const minLakh = Number(url.searchParams.get("minLakh") ?? 0);
  const scope = data.institutes.filter((i) =>
    (state && state !== "ALL" ? i.stateCode === state : true) && i.fundAllocatedLakh >= minLakh);
  const scoped = { ...data, institutes: scope } as typeof data;
  return NextResponse.json({
    demoDataset: true,
    summary: fundSummary(scoped),
    records: data.funds
      .filter((f) => scope.some((i) => i.id === f.instituteId))
      .slice()
      .sort((a, b) => b.allocatedLakh - a.allocatedLakh)
      .slice(0, Number(url.searchParams.get("limit") ?? 80))
      .map((f) => ({ ...f, instituteName: scope.find((i) => i.id === f.instituteId)?.name ?? "—" })),
    outcomeNotes: "Financial figures are part of the DEMONSTRATION dataset and are not drawn from any live government accounting system.",
  });
}
