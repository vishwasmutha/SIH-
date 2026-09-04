"use client";

import { useMemo, useState } from "react";
import { useAppStore } from "@/store/app-store";
import { Badge, Btn, DataTable, DemoBadge, EmptyState, KpiCard, PageHeader, Panel, ProgressBar, Select, StatusDot } from "@/components/ui/kit";
import { MapCanvas } from "@/components/map/MapCanvas";
import { stateRollups } from "@/lib/analytics";
import type { Inspector } from "@/lib/types";
import { relativeDays } from "@/lib/utils";
import { Radio, ShieldCheck, UserCheck, Users } from "lucide-react";

const STATUS_TONE: Record<string, "green" | "blue" | "amber" | "neutral"> = {
  ONLINE: "green", ON_INSPECTION: "blue", AVAILABLE: "amber", OFFLINE: "neutral",
};

export default function InspectorsPage() {
  const { data, tick } = useAppStore();
  const [state, setState] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [flagged, setFlagged] = useState(false);

  const rollups = useMemo(() => (data ? stateRollups(data) : []), [data]);
  const rows = useMemo(() => (data?.inspectors ?? []).filter((i) => {
    if (state !== "ALL" && i.stateCode !== state) return false;
    if (status !== "ALL" && i.status !== status) return false;
    if (flagged && i.integrityFlags.length === 0) return false;
    return true;
  }), [data, state, status, flagged]);

  if (!data) return <div className="skeleton h-[70vh]" />;

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", "Inspectors"]}
        title="Inspector Command View"
        subtitle="Field force positions, live assignments and inspection integrity indicators derived from statistical patterns — no conclusions of wrongdoing are drawn."
        actions={<><DemoBadge /><Badge tone="navy">{data.inspectors.length} officers</Badge></>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard label="Total inspectors" value={data.inspectors.length} tone="navy" icon={<Users size={14} />} interactive={false} />
        <KpiCard label="Online" value={data.inspectors.filter((i) => i.status === "ONLINE").length} tone="green" icon={<Radio size={14} />} onClick={() => setStatus("ONLINE")} />
        <KpiCard label="On inspection" value={data.inspectors.filter((i) => i.status === "ON_INSPECTION").length} tone="blue" icon={<UserCheck size={14} />} onClick={() => setStatus("ON_INSPECTION")} />
        <KpiCard label="Available" value={data.inspectors.filter((i) => i.status === "AVAILABLE").length} tone="amber" onClick={() => setStatus("AVAILABLE")} />
        <KpiCard label="Pattern indicators" value={data.inspectors.filter((i) => i.integrityFlags.length > 0).length} tone="orange" icon={<ShieldCheck size={14} />} onClick={() => setFlagged(true)} hint="Review recommended" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <Panel title="Inspector register" subtitle="Live positions and assignment state" dense
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Select label="State" value={state} onChange={setState} options={[{ value: "ALL", label: "All states" }, ...data.states.map((s) => ({ value: s.code, label: s.name }))]} />
              <Select label="Status" value={status} onChange={setStatus} options={[{ value: "ALL", label: "Any" }, ...Object.keys(STATUS_TONE).map((s) => ({ value: s, label: s.replace("_", " ") }))]} />
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                <input type="checkbox" checked={flagged} onChange={(e) => setFlagged(e.target.checked)} className="h-3.5 w-3.5 accent-gov-blue-600" />
                Pattern indicators only
              </label>
            </div>
          }
        >
          <DataTable
            rows={rows}
            maxHeight={560}
            columns={[
              { key: "name", header: "Inspector", render: (r) => (
                <div className="min-w-0">
                  <p className="truncate font-semibold text-gov-navy-900">{r.name}</p>
                  <p className="truncate text-[10.5px] text-slate-500">{r.id} · {r.phoneMasked}</p>
                </div>
              ), sortValue: (r) => r.name },
              { key: "region", header: "Region", render: (r) => <span>{r.region}</span> },
              { key: "status", header: "Status", render: (r) => <Badge tone={STATUS_TONE[r.status]}>{r.status.replace("_", " ")}</Badge>, sortValue: (r) => r.status },
              { key: "assign", header: "Current assignment", render: (r) => r.currentAssignment ?? <span className="text-slate-400">—</span> },
              { key: "last", header: "Last inspection", render: (r) => <span className="tabular">{relativeDays(r.lastInspectionDaysAgo)}</span>, sortValue: (r) => r.lastInspectionDaysAgo },
              { key: "done", header: "Completed", render: (r) => <span className="tabular">{r.inspectionsCompleted}</span>, sortValue: (r) => r.inspectionsCompleted },
              { key: "dur", header: "Avg duration", render: (r) => <span className="tabular">{r.avgInspectionMinutes} min</span>, sortValue: (r) => r.avgInspectionMinutes },
              { key: "evq", header: "Evidence quality", render: (r) => <div className="w-24"><ProgressBar value={r.evidenceQualityPct} tone="blue" height={5} /></div>, sortValue: (r) => r.evidenceQualityPct },
              { key: "integrity", header: "Integrity indicator", render: (r) => (
                <div className="min-w-[110px]">
                  <span className={`tabular text-[12px] font-bold ${r.integrityScore < 72 ? "text-orange-700" : r.integrityScore < 85 ? "text-amber-700" : "text-emerald-700"}`}>{r.integrityScore}</span>
                  {r.integrityFlags.length > 0 && <p className="text-[10px] font-semibold text-orange-700">Review recommended</p>}
                </div>
              ), sortValue: (r) => r.integrityScore },
            ]}
          />
        </Panel>

        <div className="space-y-4">
          <Panel title="Live inspector map" subtitle="Positions streamed from the mobile application" dense>
            <div className="p-2">
              <MapCanvas
                data={data}
                rollups={rollups}
                layers={{ institutes: false, inspectors: true, inspections: true, heatmap: false, cctv: false, alerts: false, funds: false, beneficiaries: false, boundaries: true }}
                height={320}
              />
            </div>
          </Panel>

          <Panel title="Inspection integrity indicators" subtitle="Statistical pattern review — not an accusation">
            {rows.filter((r) => r.integrityFlags.length > 0).slice(0, 6).length === 0 ? (
              <EmptyState compact title="No pattern indicators in scope" hint="No unusual assignment patterns detected for the filtered cohort." />
            ) : (
              <ul className="space-y-2">
                {rows.filter((r: Inspector) => r.integrityFlags.length > 0).slice(0, 6).map((r) => (
                  <li key={r.id} className="rounded border border-slate-200 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[12px] font-semibold text-slate-800">{r.name}</p>
                      <Badge tone="orange">Indicator {r.integrityScore}</Badge>
                    </div>
                    <ul className="mt-1 space-y-0.5">
                      {r.integrityFlags.map((f) => <li key={f} className="text-[10.5px] text-slate-600">• {f}</li>)}
                    </ul>
                    <p className="mt-1 text-[10px] text-slate-500">{r.integrityNote}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Indicator methodology">
            <ul className="space-y-1.5 text-[11px] text-slate-600">
              {[
                "Unusual repeated assignments to the same institute",
                "Unusually similar inspection outcomes across institutes",
                "Abnormal inspection duration patterns",
                "Evidence completeness below regional median",
                "Repeated inspector–institute relationships over time",
              ].map((m) => <li key={m} className="flex gap-2"><span className="mt-[6px] h-1 w-1 flex-none rounded-full bg-slate-400" />{m}</li>)}
            </ul>
            <p className="mt-2 rounded border border-blue-200 bg-blue-50 p-2 text-[10.5px] leading-relaxed text-slate-700">
              Where an indicator is present the platform increases randomised assignment for that region and marks the record
              “Review recommended”. No automated adverse inference is made about any officer.
            </p>
          </Panel>
        </div>
      </div>

      <Panel title="Force summary" subtitle={`${rows.length} officers in scope`}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Avg evidence quality", `${Math.round(rows.reduce((s, r) => s + r.evidenceQualityPct, 0) / Math.max(1, rows.length))}%`],
            ["Avg inspection duration", `${Math.round(rows.reduce((s, r) => s + r.avgInspectionMinutes, 0) / Math.max(1, rows.length))} min`],
            ["Avg integrity indicator", `${Math.round(rows.reduce((s, r) => s + r.integrityScore, 0) / Math.max(1, rows.length))}`],
            ["Live assignments", `${rows.filter((r) => r.currentAssignment).length}`],
          ].map(([l, v]) => (
            <div key={l} className="rounded border border-slate-200 p-3">
              <p className="eyebrow">{l}</p>
              <p className="tabular mt-1 text-[19px] font-semibold text-slate-900">{v}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-3">
          <StatusDot tone="green" label={`${data.inspectors.filter((i) => i.status === "ONLINE").length} online`} pulse />
          <StatusDot tone="blue" label={`${data.inspectors.filter((i) => i.status === "ON_INSPECTION").length} on inspection`} />
          <StatusDot tone="amber" label={`${data.inspectors.filter((i) => i.status === "AVAILABLE").length} available`} />
          <StatusDot tone="slate" label={`${data.inspectors.filter((i) => i.status === "OFFLINE").length} offline`} />
          <span className="text-[10.5px] text-slate-400">Sync heartbeat refreshed {tick % 2 === 0 ? "just now" : "moments ago"}</span>
        </div>
      </Panel>
    </div>
  );
}
