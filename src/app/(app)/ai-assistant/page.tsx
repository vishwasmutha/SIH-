"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAppStore } from "@/store/app-store";
import { Badge, Btn, DemoBadge, PageHeader, Panel } from "@/components/ui/kit";
import { BarsChart } from "@/components/ui/charts";
import { Bot, CornerDownLeft, ExternalLink, Loader2, Send, Sparkles } from "lucide-react";

interface Turn {
  id: string;
  role: "user" | "assistant";
  question?: string;
  answer?: string;
  narrative?: string[];
  table?: { columns: string[]; rows: (string | number)[][] };
  chart?: { type: string; title: string; data: { name: string; value: number }[] };
  action?: { kind: string; label: string; href?: string };
  institutes?: { id: string; name: string; state: string; risk: number; groundTruth: number }[];
  citations?: string[];
  engine?: string;
  latencyMs?: number;
}

const PROMPTS = [
  "Show high-risk institutes in Karnataka",
  "Which districts have the most overdue inspections?",
  "Why is Nirmaya Rehabilitation & Skill Centre high risk?",
  "Find institutes where reported attendance is significantly higher than CCTV observations",
  "Which institutes have received more than ₹1 crore and have risk scores above 75?",
  "Which inspectors have unusually repeated assignments?",
  "Show active inspections in Bengaluru Urban",
  "Which districts have experienced the biggest increase in complaints?",
  "Show me high-risk NGOs in Maharashtra",
  "Open Nirmaya Rehabilitation & Skill Centre",
];

export default function AiAssistantPage() {
  const router = useRouter();
  const { data } = useAppStore();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [prompts, setPrompts] = useState<string[]>(PROMPTS);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/assistant").then((r) => r.json()).then((j) => setPrompts(j.suggestedPrompts ?? PROMPTS)).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (turns.length === 0 && data) {
      setTurns([{
        id: "intro", role: "assistant",
        answer: "JAN-DRISHTI AI — national monitoring assistant ready.",
        narrative: [
          `Connected to the platform dataset: ${data.institutes.length} institutions, ${data.cameras.length} CCTV streams, ${data.inspections.length} inspections, ${data.evidence.length} evidence items and ${data.alerts.length} alerts.`,
          "I can answer questions about risk, ground truth, inspections, CCTV observation, funds, inspectors and complaints — and drive the dashboard directly to the answer.",
          "All responses are decision-support signals over simulated demonstration data, not findings of wrongdoing.",
        ],
      }]);
    }
  }, [data, turns.length]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [turns, busy]);

  async function ask(question: string) {
    if (!question.trim() || busy) return;
    setTurns((t) => [...t, { id: `u-${Date.now()}`, role: "user", question }]);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question }) });
      const j = await res.json();
      setTurns((t) => [...t, { id: `a-${Date.now()}`, role: "assistant", ...j }]);
    } catch {
      setTurns((t) => [...t, { id: `e-${Date.now()}`, role: "assistant", answer: "Assistant service unavailable. Please retry." }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", "AI Assistant"]}
        title="JAN-DRISHTI AI — Government Analytics Assistant"
        subtitle="Natural-language access to the national monitoring grid, with the ability to navigate the dashboard, filter the map and trigger inspection actions."
        actions={<><DemoBadge /><Badge tone="purple">{process.env.NEXT_PUBLIC_LLM_ENABLED ? "LLM connected" : "Rule engine · LLM-ready"}</Badge></>}
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Panel title="Assistant session" subtitle="Ask questions in plain language" dense>
          <div className="scroll-thin flex h-[540px] flex-col gap-4 overflow-y-auto p-4">
            {turns.map((t) => (
              <div key={t.id} className={t.role === "user" ? "flex justify-end" : ""}>
                {t.role === "user" ? (
                  <p className="max-w-[80%] rounded-lg rounded-br-sm bg-gov-blue-600 px-3 py-2 text-[12.5px] font-medium text-white">{t.question}</p>
                ) : (
                  <div className="card w-full p-3.5">
                    <div className="mb-1.5 flex items-center gap-2">
                      <span className="grid h-6 w-6 place-items-center rounded bg-gov-navy-900"><Bot size={13} className="text-gov-saffron" /></span>
                      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">JAN-DRISHTI AI</p>
                      {t.engine && <Badge tone="neutral">{t.engine === "LLM" ? "LLM" : "rule engine"}</Badge>}
                    </div>
                    <p className="text-[13px] font-semibold leading-snug text-slate-900">{t.answer}</p>
                    {t.narrative && (
                      <ul className="mt-2 space-y-1.5">
                        {t.narrative.map((n, i) => <li key={i} className="flex gap-2 text-[11.5px] leading-relaxed text-slate-600"><span className="mt-[6px] h-1 w-1 flex-none rounded-full bg-slate-300" />{n}</li>)}
                      </ul>
                    )}
                    {t.chart && t.chart.data.length > 0 && (
                      <div className="mt-3 rounded-lg border border-slate-100 p-2">
                        <p className="eyebrow mb-1">{t.chart.title}</p>
                        <BarsChart data={t.chart.data} height={170} />
                      </div>
                    )}
                    {t.table && (
                      <div className="scroll-thin mt-3 max-h-72 overflow-auto rounded-lg border border-slate-100">
                        <table className="gov-table">
                          <thead><tr>{t.table.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
                          <tbody>{t.table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="tabular">{c}</td>)}</tr>)}</tbody>
                        </table>
                      </div>
                    )}
                    {t.institutes && t.institutes.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {t.institutes.map((i) => (
                          <Link key={i.id} href={`/institutes/${i.id}`} className="card card-hover px-2.5 py-2">
                            <span className="block max-w-[240px] truncate text-[11.5px] font-semibold text-gov-navy-900">{i.name}</span>
                            <span className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-500">
                              <span className="tabular font-bold text-red-600">Risk {i.risk}</span>
                              <span className="tabular">GT {i.groundTruth}</span>
                              <span>{i.state}</span>
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
                      {t.action?.href && (
                        <Btn size="xs" variant="primary" icon={<ExternalLink size={11} />} onClick={() => router.push(t.action!.href!)}>{t.action.label}</Btn>
                      )}
                      {t.citations?.map((c) => <Badge key={c} tone="neutral">{c}</Badge>)}
                      <span className="ml-auto text-[10px] text-slate-400">{t.latencyMs ? `${t.latencyMs} ms` : ""}</span>
                    </div>
                  </div>
                )}
              </div>
            ))}
            {busy && <div className="flex items-center gap-2 text-[12px] text-slate-500"><Loader2 size={13} className="animate-spin text-gov-blue-600" /> Querying national monitoring grid…</div>}
            <div ref={endRef} />
          </div>
          <form onSubmit={(e) => { e.preventDefault(); void ask(input); }} className="flex items-center gap-2 border-t border-slate-200 p-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about risk, ground truth, inspections, CCTV observation, funds, inspectors or complaints…"
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[12.5px] outline-none focus:border-gov-blue-400 focus:bg-white"
              aria-label="Question"
            />
            <Btn type="submit" variant="primary" size="md" disabled={busy} icon={<Send size={13} />}>Ask</Btn>
          </form>
        </Panel>

        <div className="space-y-4">
          <Panel title="Suggested prompts" subtitle="One-click analytical queries">
            <div className="flex flex-col gap-1.5">
              {prompts.map((p) => (
                <button key={p} onClick={() => void ask(p)} className="flex items-start gap-2 rounded border border-slate-200 px-2.5 py-2 text-left text-[11.5px] font-medium text-slate-700 hover:border-gov-blue-300 hover:bg-blue-50 hover:text-gov-blue-700">
                  <Sparkles size={12} className="mt-[3px] flex-none text-gov-blue-500" />{p}
                </button>
              ))}
            </div>
          </Panel>
          <Panel title="Safe UI actions" subtitle="What the assistant can operate">
            <ul className="space-y-1.5 text-[11px] text-slate-600">
              {[
                "Navigate to any page or entity",
                "Filter the national map by state and risk band",
                "Open an institute digital twin",
                "Enable the live-inspection map layer",
                "Pre-fill an inspection assignment",
              ].map((a) => <li key={a} className="flex gap-2"><CornerDownLeft size={12} className="mt-[3px] flex-none text-slate-400" />{a}</li>)}
            </ul>
            <p className="mt-2 rounded border border-blue-200 bg-blue-50 p-2 text-[10.5px] leading-relaxed text-slate-700">
              The assistant cannot delete records, alter evidence or approve administrative actions. All actions are logged to the
              immutable audit trail.
            </p>
          </Panel>
          <Panel title="Architecture" subtitle="LLM-ready by design">
            <ol className="space-y-1.5 text-[11px] text-slate-600">
              {["POST /api/assistant → intent resolution", "Deterministic rule engine over platform data (prototype)", "Response contract: answer · narrative · table · chart · action", "Swap to LLM tool-calling without UI change", "Every action payload validated and audit-logged"].map((s, i) => (
                <li key={s} className="flex gap-2"><span className="grid h-4 w-4 flex-none place-items-center rounded-full bg-slate-100 text-[9px] font-bold text-slate-600">{i + 1}</span>{s}</li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </div>
  );
}
