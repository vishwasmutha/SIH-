"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/app-store";
import { Badge, Btn } from "@/components/ui/kit";
import { BarsChart } from "@/components/ui/charts";
import { Bot, CornerDownLeft, Loader2, Send, Sparkles, X, Map as MapIcon, ExternalLink } from "lucide-react";

interface Message {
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

const QUICK_PROMPTS = [
  "Show high-risk institutes in Karnataka",
  "Which districts have the most overdue inspections?",
  "Find institutes where reported attendance is significantly higher than CCTV observations",
  "Which institutes received more than ₹1 crore and have risk above 75?",
  "Which inspectors have unusually repeated assignments?",
  "Show active inspections in Bengaluru Urban",
  "Which districts have the biggest increase in complaints?",
  "Why is Nirmaya Rehabilitation & Skill Centre high risk?",
];

export function AssistantPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { data } = useAppStore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && messages.length === 0) {
      setMessages([{
        id: "welcome",
        role: "assistant",
        answer: "JAN-DRISHTI AI ready. I can query the national monitoring grid — risk, inspections, CCTV observation, funds, beneficiary feedback and evidence — and drive the dashboard for you.",
        narrative: [
          `Currently tracking ${data?.institutes.length ?? 0} institutions across ${data?.states.length ?? 0} states and union territories.`,
          "Ask a question or select a suggested prompt below. Responses are decision-support signals, not findings of wrongdoing.",
        ],
      }]);
    }
  }, [open, messages.length, data]);

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }); }, [messages, busy]);

  async function ask(question: string) {
    if (!question.trim() || busy) return;
    const id = `u-${Date.now()}`;
    setMessages((m) => [...m, { id, role: "user", question }]);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question }),
      });
      const json = await res.json();
      setMessages((m) => [...m, {
        id: `a-${Date.now()}`, role: "assistant", answer: json.answer, narrative: json.narrative,
        table: json.table, chart: json.chart, action: json.action, institutes: json.institutes,
        citations: json.citations, engine: json.engine, latencyMs: json.latencyMs,
      }]);
    } catch {
      setMessages((m) => [...m, { id: `e-${Date.now()}`, role: "assistant", answer: "The assistant service is unavailable. Please retry." }]);
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[110] flex justify-end bg-slate-900/35" role="dialog" aria-label="JAN-DRISHTI AI assistant">
      <div className="fade-in flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl">
        <header className="flex items-center gap-3 border-b border-slate-200 bg-gov-navy-950 px-4 py-3">
          <span className="grid h-8 w-8 place-items-center rounded bg-white/10 ring-1 ring-white/15"><Bot size={16} className="text-gov-saffron" /></span>
          <div className="min-w-0">
            <h2 className="text-[13px] font-bold tracking-[0.04em] text-white">JAN-DRISHTI AI</h2>
            <p className="text-[10px] text-white/55">Government analytics assistant · rule engine (LLM-ready contract)</p>
          </div>
          <span className="ml-auto hidden items-center gap-1.5 rounded bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-300 sm:flex">
            <span className="dot dot-live bg-emerald-400" /> ONLINE
          </span>
          <button onClick={onClose} className="rounded p-1 text-white/60 hover:bg-white/10" aria-label="Close"><X size={16} /></button>
        </header>

        <div ref={scrollRef} className="scroll-thin flex-1 space-y-4 overflow-y-auto bg-slate-50/60 px-4 py-4">
          {messages.map((m) => (
            <div key={m.id} className={m.role === "user" ? "flex justify-end" : ""}>
              {m.role === "user" ? (
                <p className="max-w-[85%] rounded-lg rounded-br-sm border border-gov-blue-600 bg-gov-blue-600 px-3 py-2 text-[12.5px] font-medium text-white">{m.question}</p>
              ) : (
                <div className="card max-w-full p-3.5">
                  <p className="text-[13px] font-semibold leading-snug text-slate-900">{m.answer}</p>
                  {m.narrative && (
                    <ul className="mt-2 space-y-1.5">
                      {m.narrative.map((n, i) => (
                        <li key={i} className="flex gap-2 text-[11.5px] leading-relaxed text-slate-600">
                          <span className="mt-[6px] h-1 w-1 flex-none rounded-full bg-slate-300" />{n}
                        </li>
                      ))}
                    </ul>
                  )}
                  {m.chart && m.chart.data.length > 0 && (
                    <div className="mt-3 rounded-lg border border-slate-100 bg-white p-2">
                      <p className="eyebrow mb-1">{m.chart.title}</p>
                      <BarsChart data={m.chart.data} height={168} />
                    </div>
                  )}
                  {m.table && (
                    <div className="scroll-thin mt-3 max-h-64 overflow-auto rounded-lg border border-slate-100">
                      <table className="gov-table">
                        <thead><tr>{m.table.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
                        <tbody>
                          {m.table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="tabular">{c}</td>)}</tr>)}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {m.institutes && m.institutes.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {m.institutes.map((i) => (
                        <button key={i.id} onClick={() => { router.push(`/institutes/${i.id}`); onClose(); }} className="card card-hover px-2.5 py-2 text-left">
                          <span className="block max-w-[220px] truncate text-[11.5px] font-semibold text-gov-navy-900">{i.name}</span>
                          <span className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-500">
                            <span className="tabular font-bold text-red-600">Risk {i.risk}</span>
                            <span className="tabular">GT {i.groundTruth}</span>
                            <span>{i.state}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
                    {m.action?.href && (
                      <Btn variant="primary" size="xs" icon={<ExternalLink size={11} />} onClick={() => { onClose(); router.push(m.action!.href!); }}>
                        {m.action.label}
                      </Btn>
                    )}
                    {m.action && !m.action.href && (
                      <Btn variant="primary" size="xs" icon={<MapIcon size={11} />} onClick={() => { onClose(); router.push("/map"); }}>{m.action.label}</Btn>
                    )}
                    {m.citations?.map((c) => <Badge key={c} tone="neutral">{c}</Badge>)}
                    <span className="ml-auto text-[10px] text-slate-400">
                      {m.engine === "LLM" ? "LLM" : "Rule engine"}{m.latencyMs ? ` · ${m.latencyMs} ms` : ""}
                    </span>
                  </div>
                </div>
              )}
            </div>
          ))}
          {busy && (
            <div className="flex items-center gap-2 text-[12px] text-slate-500"><Loader2 size={13} className="animate-spin text-gov-blue-600" /> Analysing national dataset…</div>
          )}
        </div>

        <div className="border-t border-slate-200 bg-white px-4 py-3">
          <div className="scroll-thin mb-2.5 flex gap-1.5 overflow-x-auto pb-1">
            {QUICK_PROMPTS.map((p) => (
              <button key={p} onClick={() => void ask(p)} className="whitespace-nowrap rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10.5px] font-medium text-slate-600 hover:border-gov-blue-300 hover:bg-blue-50 hover:text-gov-blue-700">
                <Sparkles size={10} className="mr-1 inline" />{p}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => { e.preventDefault(); void ask(input); }}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 focus-within:border-gov-blue-400 focus-within:bg-white"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about risk, inspections, CCTV observation, funds, inspectors…"
              className="min-w-0 flex-1 bg-transparent text-[12.5px] text-slate-800 outline-none placeholder:text-slate-400"
              aria-label="Ask JAN-DRISHTI AI"
            />
            <button type="submit" disabled={busy} className="rounded bg-gov-blue-600 p-1.5 text-white hover:bg-gov-blue-700 disabled:opacity-50" aria-label="Send">
              <Send size={13} />
            </button>
          </form>
          <p className="mt-1.5 flex items-center gap-1 text-[9.5px] text-slate-400"><CornerDownLeft size={10} /> Decision-support only · simulated demonstration data · not a finding of wrongdoing</p>
        </div>
      </div>
    </div>
  );
}
