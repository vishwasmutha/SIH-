"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/app-store";
import { inspectionStatusBreakdown } from "@/lib/analytics";
import type { Institute, Inspection } from "@/lib/types";
import { Badge, Btn, DataTable, DemoBadge, EmptyState, KpiCard, PageHeader, Panel, Select, type Column } from "@/components/ui/kit";
import { BarsChart, StackedBars } from "@/components/ui/charts";
import { AssignInspectionModal } from "@/components/inspection/AssignInspectionModal";
import { InspectionStatusBadge, InstituteLink } from "@/components/domain/blocks";
import { monthlyInspectionActivity } from "@/lib/analytics";
import { formatDateTime, relativeTime } from "@/lib/utils";
import { ClipboardCheck, Shuffle, Sparkles } from "lucide-react";

const ACTIVE = ["ASSIGNED", "EN_ROUTE", "ARRIVED", "GEOFENCE_VERIFIED", "INSPECTION_ACTIVE", "EVIDENCE_CAPTURE"];

export default function InspectionsPage() {
  const router = useRouter();
  const { data } = useAppStore();
  const [status, setStatus] = useState("ALL");
  const [mode, setMode] = useState("ALL");
  const [state, setState] = useState("ALL");
  const [filter, setFilter] = useState<"ALL" | "ACTIVE" | "OVERDUE">("ALL");
  const [search, setSearch] = useState("");
  const [assignOpen, setAssignOpen] = useState(false);

  const overdue = useMemo(() => new Set((data?.institutes ?? []).filter((i) => i.lastInspectionDaysAgo > 90).map((i) => i.id)), [data]);

  const rows = useMemo(() => {
    let list = data?.inspections ?? [];
    if (status !== "ALL") list = list.filter((i) => i.status === status);
    if (mode !== "ALL") list = list.filter((i) => i.mode === mode);
    if (state !== "ALL") list = list.filter((i) => data?.institutes.find((x) => x.id === i.instituteId)?.stateCode === state);
    if (filter === "ACTIVE") list = list.filter((i) => ACTIVE.includes(i.status));
    if (filter === "OVERDUE") list = list.filter((i) => overdue.has(i.instituteId));
    if (search) list = list.filter((i) => `${i.id} ${i.instituteName} ${i.inspectorName}`.toLowerCase().includes(search.toLowerCase()));
    return list.slice().sort((a, b) => b.assignedAt.localeCompare(a.assignedAt)).slice(0, 150);
  }, [data, status, mode, state, filter, search, overdue]);

  const breakdown = useMemo(() => (data ? inspectionStatusBreakdown(data.inspections) : []), [data]);
  const activity = useMemo(() => (data ? monthlyInspectionActivity(data.inspections) : []), [data]);

  if (!data) return <div className="skeleton h-[70vh]" />;

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", "Inspections"]}
        title="Inspection Operations"
        subtitle="Randomised and AI-priority field inspections with live tracking, geo-fence verification and evidence-linked closure."
        actions={
          <>
            <DemoBadge />
            <Btn variant="secondary" size="sm" icon={<Shuffle size={12} />} onClick={() => { setMode("RANDOM"); setAssignOpen(true); }}>Random assignment</Btn>
            <Btn variant="primary" size="sm" icon={<Sparkles size={12} />} onClick={() => { setMode("AI_PRIORITY"); setAssignOpen(true); }}>AI priority assignment</Btn>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard label="Total inspections" value={data.inspections.length} tone="navy" icon={<ClipboardCheck size={14} />} interactive={false} />
        <KpiCard label="Active now" value={data.inspections.filter((i) => ACTIVE.includes(i.status)).length} tone="blue" onClick={() => setFilter("ACTIVE")} />
        <KpiCard label="Reports submitted" value={data.inspections.filter((i) => i.status === "REPORT_SUBMITTED" || i.status === "CLOSED").length} tone="green" onClick={() => setStatus("REPORT_SUBMITTED")} />
        <KpiCard label="Geo-fence verified" value={data.inspections.filter((i) => i.geofenceVerified).length} tone="purple" interactive={false} />
        <KpiCard label="Institutes overdue" value={overdue.size} tone="orange" onClick={() => setFilter("OVERDUE")} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-3">
          <div className="card flex flex-wrap items-center gap-2 p-2.5">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search inspection ID, institute or inspector…" className="min-w-[240px] flex-1 rounded border border-slate-200 px-2.5 py-1.5 text-[12px] outline-none focus:border-gov-blue-400" aria-label="Search inspections" />
            <div className="flex gap-1.5">
              {(["ALL", "ACTIVE", "OVERDUE"] as const).map((f) => (
                <button key={f} onClick={() => setFilter(f)} className={`rounded px-2 py-1 text-[10.5px] font-bold uppercase tracking-[0.05em] ${filter === f ? "bg-gov-navy-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{f}</button>
              ))}
            </div>
            <Select label="Status" value={status} onChange={setStatus} options={[{ value: "ALL", label: "All statuses" }, ...breakdown.map((b) => ({ value: b.status, label: `${b.status.replace(/_/g, " ")} (${b.count})` }))]} />
            <Select label="Mode" value={mode} onChange={setMode} options={[{ value: "ALL", label: "All modes" }, { value: "AI_PRIORITY", label: "AI priority" }, { value: "RANDOM", label: "Random" }, { value: "MANUAL", label: "Manual" }]} />
            <Select label="State" value={state} onChange={setState} options={[{ value: "ALL", label: "All states" }, ...data.states.map((s) => ({ value: s.code, label: s.name }))]} />
          </div>

          {rows.length === 0 ? (
            <EmptyState title="No inspections match this filter" hint="Clear filters or create a new inspection assignment." icon={<ClipboardCheck size={22} />} />
          ) : (
            <Panel title={`Inspection register · ${rows.length}`} subtitle="Click a row to open the inspection workspace" dense>
              <DataTable
                rows={rows}
                maxHeight={620}
                onRowClick={(r) => router.push(`/inspections/${r.id}`)}
                columns={[
                  { key: "id", header: "Inspection", render: (r) => (
                    <div className="min-w-0">
                      <span className="font-semibold text-gov-navy-900">{r.id}</span>
                      <p className="truncate text-[10.5px] text-slate-500">{r.reason}</p>
                    </div>
                  ), sortValue: (r) => r.id },
                  { key: "inst", header: "Institute", render: (r) => <InstituteLink id={r.instituteId} name={r.instituteName} /> },
                  { key: "insp", header: "Inspector", render: (r) => r.inspectorName },
                  { key: "mode", header: "Mode", render: (r) => <Badge tone={r.mode === "AI_PRIORITY" ? "blue" : r.mode === "RANDOM" ? "neutral" : "purple"}>{r.mode.replace("_", " ")}</Badge> },
                  { key: "status", header: "Status", render: (r) => <InspectionStatusBadge status={r.status} /> },
                  { key: "assigned", header: "Assigned", render: (r) => <span className="text-[11px]">{relativeTime(r.assignedAt, new Date("2026-02-18T10:30:00Z").getTime())}</span>, sortValue: (r) => r.assignedAt },
                  { key: "eta", header: "ETA / duration", render: (r) => <span className="tabular">{ACTIVE.includes(r.status) ? `${r.etaMinutes} min` : `${r.durationMinutes} min`}</span> },
                  { key: "ev", header: "Evidence", render: (r) => <span className="tabular">{r.evidenceCount}</span>, sortValue: (r) => r.evidenceCount },
                  { key: "risk", header: "Risk Δ", render: (r) => <span className="tabular font-semibold">{r.riskBefore}{r.riskAfter ? ` → ${r.riskAfter}` : ""}</span>, sortValue: (r) => r.riskAfter ?? r.riskBefore },
                ] as Column<Inspection>[]}
              />
            </Panel>
          )}
        </div>

        <div className="space-y-4">
          <Panel title="Workflow pipeline" subtitle="Volume by inspection stage">
            <BarsChart data={breakdown.map((b) => ({ name: b.status.replace(/_/g, " "), value: b.count }))} horizontal height={230} color="#1D4ED8" />
          </Panel>
          <Panel title="Assignment mix" subtitle="AI priority vs randomised allocation">
            <StackedBars data={activity.map((a) => ({ name: a.label, "AI priority": a.ai, Random: a.random }))} keys={["AI priority", "Random"]} colors={["#1D4ED8", "#94A3B8"]} height={200} />
            <p className="mt-2 text-[10.5px] leading-relaxed text-slate-500">
              Randomised allocation is maintained alongside AI priority assignment to reduce predictable inspector–institute
              relationships and to preserve an unbiased baseline sample.
            </p>
          </Panel>
          <Panel title="Assignment modes" subtitle="Operational policy">
            <ul className="space-y-2 text-[11.5px]">
              <li className="rounded border border-slate-200 p-2"><strong className="text-slate-800">Random</strong><p className="text-[10.5px] text-slate-500">Unbiased cycle rotation; avoids repeat relationships; supports statistical baseline.</p></li>
              <li className="rounded border border-slate-200 p-2"><strong className="text-slate-800">AI Priority</strong><p className="text-[10.5px] text-slate-500">Targets highest weighted risk indicators — attendance deviation, CCTV gaps, complaint spikes, overdue cycles.</p></li>
              <li className="rounded border border-slate-200 p-2"><strong className="text-slate-800">Manual</strong><p className="text-[10.5px] text-slate-500">Officer-directed assignment following complaint, audit or parliamentary reference.</p></li>
            </ul>
          </Panel>
        </div>
      </div>

      {assignOpen && (
        <AssignInspectionPicker
          onClose={() => setAssignOpen(false)}
          defaultMode={mode === "RANDOM" ? "RANDOM" : mode === "MANUAL" ? "MANUAL" : "AI_PRIORITY"}
        />
      )}
    </div>
  );
}

function AssignInspectionPicker({ onClose, defaultMode }: { onClose: () => void; defaultMode: "RANDOM" | "AI_PRIORITY" | "MANUAL" }) {
  const { data } = useAppStore();
  const [selected, setSelected] = useState<Institute | null>(
    () => (data?.institutes ?? []).slice().sort((a, b) => b.riskScore - a.riskScore)[0] ?? null,
  );
  const candidates = useMemo(
    () => (data?.institutes ?? []).slice().sort((a, b) => b.riskScore - a.riskScore)
      .filter((i) => !(data?.inspections ?? []).some((x) => x.instituteId === i.id && ACTIVE.includes(x.status)))
      .slice(0, 40),
    [data],
  );
  return (
    <>
      <Panel title="Select institute for assignment" subtitle="Ranked by AI priority · institutes with a live inspection excluded" dense className="mb-4">
        <div className="max-h-56 overflow-auto">
          <DataTable
            rows={candidates}
            maxHeight={210}
            onRowClick={(r) => setSelected(r)}
            columns={[
              { key: "name", header: "Institute", render: (r) => <span className={selected?.id === r.id ? "font-bold text-gov-blue-700" : ""}>{r.name}</span> },
              { key: "state", header: "State", render: (r) => r.stateName },
              { key: "risk", header: "Risk", render: (r) => <span className="tabular font-semibold">{r.riskScore}</span>, sortValue: (r) => r.riskScore },
              { key: "factor", header: "Main factor", render: (r) => r.mainRiskFactor },
            ]}
          />
        </div>
      </Panel>
      <AssignInspectionModal open onClose={onClose} institute={selected} />
    </>
  );
}
