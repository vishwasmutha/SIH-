"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/app-store";
import { anomalyFeed } from "@/lib/analytics";
import { AiNotice, Badge, Btn, DataTable, DemoBadge, EmptyState, KpiCard, PageHeader, Panel, Select } from "@/components/ui/kit";
import { DonutChart } from "@/components/ui/charts";
import { AssignInspectionModal, StartSurpriseButton } from "@/components/inspection/AssignInspectionModal";
import type { Institute } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { Sparkles } from "lucide-react";

export default function AnomaliesPage() {
  const router = useRouter();
  const { data, tick } = useAppStore();
  const [severity, setSeverity] = useState("ALL");
  const [kind, setKind] = useState("ALL");
  const [state, setState] = useState("ALL");
  const [assignTarget, setAssignTarget] = useState<Institute | null>(null);

  const feed = useMemo(() => (data ? anomalyFeed(data, 220) : []), [data, tick]);
  const kinds = useMemo(() => [...new Set(feed.map((f) => f.kind))], [feed]);
  const rows = useMemo(() => feed.filter((f) => {
    if (severity !== "ALL" && f.severity !== severity) return false;
    if (kind !== "ALL" && f.kind !== kind) return false;
    if (state !== "ALL" && f.institute.stateCode !== state) return false;
    return true;
  }), [feed, severity, kind, state]);

  if (!data) return <div className="skeleton h-[70vh]" />;

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", "AI Anomalies"]}
        title="AI Anomaly Detection Centre"
        subtitle="Person-detection, occupancy and cross-source engines surface measurable operational anomalies. Every signal is explainable and requires verification."
        actions={<><DemoBadge /><Badge tone="purple">Explainable AI</Badge></>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard label="Open anomaly signals" value={feed.length} tone="navy" icon={<Sparkles size={14} />} interactive={false} />
        <KpiCard label="Critical" value={feed.filter((f) => f.severity === "CRITICAL").length} tone="red" onClick={() => setSeverity("CRITICAL")} />
        <KpiCard label="High" value={feed.filter((f) => f.severity === "HIGH").length} tone="orange" onClick={() => setSeverity("HIGH")} />
        <KpiCard label="Attendance mismatch" value={feed.filter((f) => f.kind === "ATTENDANCE_MISMATCH").length} tone="amber" onClick={() => setKind("ATTENDANCE_MISMATCH")} />
        <KpiCard label="CCTV offline" value={feed.filter((f) => f.kind === "CAMERA_OFFLINE").length} tone="blue" onClick={() => setKind("CAMERA_OFFLINE")} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_330px]">
        <div className="space-y-3">
          <Panel title="Anomaly register" subtitle={`${rows.length} signals in scope`} dense
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <Select label="Severity" value={severity} onChange={setSeverity} options={[{ value: "ALL", label: "All" }, { value: "CRITICAL", label: "Critical" }, { value: "HIGH", label: "High" }, { value: "MEDIUM", label: "Medium" }]} />
                <Select label="Type" value={kind} onChange={setKind} options={[{ value: "ALL", label: "All types" }, ...kinds.map((k) => ({ value: k, label: k.replace(/_/g, " ") }))]} />
                <Select label="State" value={state} onChange={setState} options={[{ value: "ALL", label: "All states" }, ...data.states.map((s) => ({ value: s.code, label: s.name }))]} />
              </div>
            }
          >
            {rows.length === 0 ? <div className="p-4"><EmptyState title="No anomalies match this filter" hint="Adjust severity, type or state filters." /></div> : (
              <div className="grid gap-3 p-3 lg:grid-cols-2">
                {rows.slice(0, 24).map((a) => (
                  <div key={a.id} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-semibold text-slate-800">{a.label}</p>
                        <button onClick={() => router.push(`/institutes/${a.institute.id}`)} className="truncate text-[10.5px] font-semibold text-gov-blue-700 hover:underline">{a.institute.name}</button>
                      </div>
                      <Badge tone={a.severity === "CRITICAL" ? "red" : a.severity === "HIGH" ? "orange" : "amber"}>{a.severity}</Badge>
                    </div>
                    <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-600">{a.detail}</p>
                    <div className="mt-2 grid gap-1.5 rounded border border-slate-100 bg-slate-50/70 p-2 text-[10.5px]">
                      <p><span className="eyebrow">What</span> <span className="text-slate-600">{a.label} detected by the AI vision / cross-source engine.</span></p>
                      <p><span className="eyebrow">Why</span> <span className="text-slate-600">Deviation exceeds the configured tolerance for the review window.</span></p>
                      <p><span className="eyebrow">Evidence</span> <span className="text-slate-600">{a.evidence}</span></p>
                      <p><span className="eyebrow">When</span> <span className="text-slate-600">{formatDateTime(a.detectedAt)}</span></p>
                      <p><span className="eyebrow">Action</span> <span className="font-semibold text-slate-700">{a.recommendation}</span></p>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="tabular text-[10px] font-bold text-red-700">Risk impact +{a.riskImpact}</span>
                      <span className="text-[10px] text-slate-400">confidence {(a.confidence * 100).toFixed(0)}%</span>
                      <div className="ml-auto flex gap-1.5">
                        <Btn size="xs" variant="secondary" onClick={() => router.push(`/live-monitoring?institute=${a.institute.id}`)}>CCTV</Btn>
                        <Btn size="xs" variant="navy" onClick={() => setAssignTarget(a.institute)}>Inspect</Btn>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Signal composition" subtitle="By anomaly type">
            <DonutChart data={kinds.map((k) => ({ name: k.replace(/_/g, " "), value: feed.filter((f) => f.kind === k).length }))} height={230} />
          </Panel>
          <Panel title="Engine capability" subtitle="What is actually measured">
            <ul className="space-y-1.5 text-[11px] text-slate-600">
              {[
                "Person detection and occupancy counting",
                "Temporal occupancy deviation",
                "Prolonged empty area during operating hours",
                "Overcapacity against sanctioned limit",
                "Camera downtime and frame gaps",
                "Attendance report vs observation mismatch",
                "Cross-source data inconsistency",
                "Fund utilisation vs observed activity",
              ].map((c) => <li key={c} className="flex gap-2"><span className="mt-[6px] h-1 w-1 flex-none rounded-full bg-gov-blue-500" />{c}</li>)}
            </ul>
            <AiNotice>
              Detection is limited to demonstrable computer-vision and statistical features. The platform does not detect intent,
              behaviour classification or identity. All outputs are review triggers, not conclusions.
            </AiNotice>
          </Panel>
        </div>
      </div>

      <Panel title="Detection ledger" subtitle="Machine-readable signal stream (sample)" dense>
        <DataTable
          rows={rows.slice(0, 60)}
          maxHeight={320}
          columns={[
            { key: "id", header: "Signal ID", render: (r) => r.id },
            { key: "kind", header: "Type", render: (r) => <Badge tone="neutral">{r.kind.replace(/_/g, " ")}</Badge> },
            { key: "inst", header: "Institute", render: (r) => r.institute.name },
            { key: "sev", header: "Severity", render: (r) => <Badge tone={r.severity === "CRITICAL" ? "red" : r.severity === "HIGH" ? "orange" : "amber"}>{r.severity}</Badge> },
            { key: "conf", header: "Confidence", render: (r) => <span className="tabular">{(r.confidence * 100).toFixed(0)}%</span>, sortValue: (r) => r.confidence },
            { key: "impact", header: "Risk impact", render: (r) => <span className="tabular font-bold text-red-700">+{r.riskImpact}</span>, sortValue: (r) => r.riskImpact },
            { key: "when", header: "Detected", render: (r) => formatDateTime(r.detectedAt), sortValue: (r) => r.detectedAt },
            { key: "act", header: "", render: (r) => <StartSurpriseButton instituteId={r.institute.id} label="Surprise" size="xs" /> },
          ]}
        />
      </Panel>

      <AssignInspectionModal open={!!assignTarget} onClose={() => setAssignTarget(null)} institute={assignTarget} />
    </div>
  );
}
