"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/app-store";
import { Badge, Btn, DataTable, DemoBadge, EmptyState, KpiCard, PageHeader, Panel, Select } from "@/components/ui/kit";
import { BarsChart } from "@/components/ui/charts";
import { AssignInspectionModal } from "@/components/inspection/AssignInspectionModal";
import type { Alert, Institute } from "@/lib/types";
import { formatDateTime, relativeTime } from "@/lib/utils";
import { AlertTriangle, BellRing, CheckCheck } from "lucide-react";

export default function AlertsPage() {
  const router = useRouter();
  const { data, markAlert } = useAppStore();
  const [severity, setSeverity] = useState("ALL");
  const [status, setStatus] = useState("OPEN");
  const [category, setCategory] = useState("ALL");
  const [assignTarget, setAssignTarget] = useState<Institute | null>(null);

  const rows = useMemo(() => (data?.alerts ?? []).filter((a: Alert) => {
    if (severity !== "ALL" && a.severity !== severity) return false;
    if (status !== "ALL" && a.status !== status) return false;
    if (category !== "ALL" && a.category !== category) return false;
    return true;
  }).slice().reverse(), [data, severity, status, category]);

  const categories = useMemo(() => [...new Set((data?.alerts ?? []).map((a) => a.category))], [data]);
  const byCategory = useMemo(() => categories.map((c) => ({ name: c.replace(/_/g, " ").toLowerCase(), value: (data?.alerts ?? []).filter((a) => a.category === c).length })).sort((a, b) => b.value - a.value), [categories, data]);

  if (!data) return <div className="skeleton h-[70vh]" />;

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", "Alerts & Actions"]}
        title="AI Alert Centre"
        subtitle="Every alert carries what happened, why it matters, the supporting evidence, the risk impact and a recommended action."
        actions={<><DemoBadge /><Btn size="sm" variant="secondary" icon={<CheckCheck size={12} />} onClick={() => rows.filter((a) => a.status === "OPEN").slice(0, 3).forEach((a) => void markAlert(a.id, "REVIEWED"))}>Review top alerts</Btn></>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard label="Total alerts" value={data.alerts.length} tone="navy" icon={<BellRing size={14} />} interactive={false} />
        <KpiCard label="Open" value={data.alerts.filter((a) => a.status === "OPEN").length} tone="red" onClick={() => setStatus("OPEN")} />
        <KpiCard label="Acknowledged" value={data.alerts.filter((a) => a.status === "ACKNOWLEDGED").length} tone="amber" onClick={() => setStatus("ACKNOWLEDGED")} />
        <KpiCard label="Critical" value={data.alerts.filter((a) => a.severity === "CRITICAL").length} tone="orange" onClick={() => setSeverity("CRITICAL")} />
        <KpiCard label="Reviewed" value={data.alerts.filter((a) => a.status === "REVIEWED").length} tone="green" onClick={() => setStatus("REVIEWED")} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className="space-y-3">
          <div className="card flex flex-wrap items-center gap-2 p-2.5">
            <Select label="Severity" value={severity} onChange={setSeverity} options={[{ value: "ALL", label: "All" }, { value: "CRITICAL", label: "Critical" }, { value: "HIGH", label: "High" }, { value: "MEDIUM", label: "Medium" }, { value: "LOW", label: "Low" }]} />
            <Select label="Status" value={status} onChange={setStatus} options={[{ value: "ALL", label: "All" }, { value: "OPEN", label: "Open" }, { value: "ACKNOWLEDGED", label: "Acknowledged" }, { value: "REVIEWED", label: "Reviewed" }]} />
            <Select label="Category" value={category} onChange={setCategory} options={[{ value: "ALL", label: "All categories" }, ...categories.map((c) => ({ value: c, label: c.replace(/_/g, " ") }))]} />
          </div>

          {rows.length === 0 ? <EmptyState title="No alerts in this view" hint="Change the severity or status filter to see other alerts." icon={<AlertTriangle size={22} />} /> : (
            <div className="grid gap-3 lg:grid-cols-2">
              {rows.slice(0, 16).map((a) => (
                <div key={a.id} className="card card-hover p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-semibold text-slate-800">{a.title}</p>
                      <button onClick={() => router.push(`/institutes/${a.instituteId}`)} className="truncate text-[10.5px] font-semibold text-gov-blue-700 hover:underline">{a.instituteName}</button>
                      <p className="truncate text-[10px] text-slate-400">{a.districtName}, {a.stateName} · {a.id}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge tone={a.severity === "CRITICAL" ? "red" : a.severity === "HIGH" ? "orange" : a.severity === "MEDIUM" ? "amber" : "blue"}>{a.severity}</Badge>
                      <Badge tone={a.status === "REVIEWED" ? "green" : a.status === "ACKNOWLEDGED" ? "amber" : "neutral"}>{a.status.replace(/_/g, " ")}</Badge>
                    </div>
                  </div>
                  <div className="mt-2 space-y-1 rounded border border-slate-100 bg-slate-50/70 p-2 text-[10.5px]">
                    <p><span className="eyebrow">What happened</span> <span className="text-slate-600">{a.what}</span></p>
                    <p><span className="eyebrow">Why important</span> <span className="text-slate-600">{a.why}</span></p>
                    <p><span className="eyebrow">Evidence</span> <span className="text-slate-600">{a.evidenceRef}</span></p>
                    <p><span className="eyebrow">Risk impact</span> <span className="font-bold text-red-700">+{a.riskImpact}</span></p>
                    <p><span className="eyebrow">Recommended</span> <span className="font-semibold text-slate-700">{a.recommendedAction}</span></p>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] text-slate-400">{formatDateTime(a.createdAt)} · {relativeTime(a.createdAt, new Date("2026-02-18T10:30:00Z").getTime())}</span>
                    <div className="ml-auto flex flex-wrap gap-1.5">
                      <Btn size="xs" variant="secondary" onClick={() => router.push("/evidence")}>Evidence</Btn>
                      <Btn size="xs" variant="secondary" onClick={() => router.push(`/live-monitoring?institute=${a.instituteId}`)}>CCTV</Btn>
                      <Btn size="xs" variant="navy" onClick={() => setAssignTarget(data.institutes.find((i) => i.id === a.instituteId) ?? null)}>Assign</Btn>
                      <Btn size="xs" variant="ghost" icon={<CheckCheck size={11} />} onClick={() => void markAlert(a.id, "REVIEWED")}>Reviewed</Btn>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Panel title="Alert categories" subtitle="Volume by detection type">
            <BarsChart data={byCategory} horizontal color="#DC2626" height={230} />
          </Panel>
          <Panel title="Severity mix" subtitle="Across all alerts">
            <div className="space-y-2">
              {(["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const).map((s) => {
                const count = data.alerts.filter((a) => a.severity === s).length;
                return (
                  <button key={s} onClick={() => setSeverity(s)} className="flex w-full items-center justify-between rounded border border-slate-200 px-2.5 py-2 text-left hover:bg-slate-50">
                    <span className="flex items-center gap-2 text-[11.5px] font-semibold text-slate-700">
                      <span className={`dot ${s === "CRITICAL" ? "bg-red-500" : s === "HIGH" ? "bg-orange-500" : s === "MEDIUM" ? "bg-amber-500" : "bg-blue-500"}`} />{s}
                    </span>
                    <span className="tabular text-[14px] font-semibold text-slate-900">{count}</span>
                  </button>
                );
              })}
            </div>
          </Panel>
          <Panel title="Alert ledger" dense>
            <DataTable
              rows={rows.slice(0, 60)}
              maxHeight={260}
              columns={[
                { key: "id", header: "Alert", render: (a) => a.id },
                { key: "sev", header: "Sev", render: (a) => <Badge tone={a.severity === "CRITICAL" ? "red" : a.severity === "HIGH" ? "orange" : "amber"}>{a.severity[0]}</Badge> },
                { key: "inst", header: "Institute", render: (a) => <span className="block max-w-[150px] truncate">{a.instituteName}</span> },
                { key: "status", header: "Status", render: (a) => a.status },
              ]}
            />
          </Panel>
        </div>
      </div>

      <AssignInspectionModal open={!!assignTarget} onClose={() => setAssignTarget(null)} institute={assignTarget} />
    </div>
  );
}
