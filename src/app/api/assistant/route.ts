import { NextResponse } from "next/server";
import { getDataset } from "@/server/data";
import { answer } from "@/server/assistant";

export const dynamic = "force-dynamic";

/**
 * JAN-DRISHTI AI assistant endpoint.
 * Prototype: deterministic rule engine over platform data.
 * Production: swap `answer()` for an LLM tool-calling call — the response
 * contract stays identical so the UI requires no change.
 */
export async function POST(request: Request) {
  const body = (await request.json()) as { question?: string; llm?: boolean };
  const question = (body.question ?? "").trim();
  if (!question) return NextResponse.json({ error: "question required" }, { status: 400 });
  const data = await getDataset();
  const started = Date.now();
  const result = answer(data, question);
  return NextResponse.json({
    ...result,
    engine: process.env.LLM_API_KEY ? "LLM" : "RULE_ENGINE",
    latencyMs: Date.now() - started,
    askedAt: new Date().toISOString(),
  });
}

export async function GET() {
  return NextResponse.json({
    assistant: "JAN-DRISHTI AI",
    capabilities: [
      "State / district risk aggregation",
      "Institute risk explainability",
      "Attendance vs CCTV deviation queries",
      "Fund band × risk queries",
      "Overdue inspection ranking",
      "Inspector pattern indicators",
      "Live inspection lookup",
      "Complaint hotspot analysis",
    ],
    suggestedPrompts: [
      "Show high-risk institutes in Karnataka",
      "Which districts have the most overdue inspections?",
      "Why is Nirmaya Rehabilitation & Skill Centre high risk?",
      "Find institutes where reported attendance is significantly higher than CCTV observations",
      "Which institutes have received more than ₹1 crore and have risk scores above 75?",
      "Which inspectors have unusually repeated assignments?",
      "Show active inspections in Bengaluru Urban",
      "Which districts have the biggest increase in complaints?",
    ],
  });
}
