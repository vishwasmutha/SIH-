"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/app-store";
import { filterInstitutes } from "@/lib/analytics";
import type { Institute } from "@/lib/types";
import { Badge, Btn, DataTable, DemoBadge, EmptyState, KpiCard, PageHeader, Panel, RiskPill, Select, type Column } from "@/components/ui/kit";
import { AssignInspectionModal } from "@/components/inspection/AssignInspectionModal";
import { InstituteLink, LastInspectionCell } from "@/components/domain/blocks";
import { cn, formatCompact, formatINR, formatNumber } from "@/lib/utils";
import { Building2, LayoutGrid, Rows3, Search, ShieldAlert } from "lucide-react";

export default function InstitutesPage() {
  const router = useRouter();
  const { data } = useAppStore();
  const [state, setState] = useState("ALL");
  const [district, setDistrict] = useState("ALL");
  const [scheme, setScheme] = useState("ALL");
  const [risk, setRisk] = useState("ALL");
  const [cctv, setCctv] = useState("ALL");
  const [inspection, setInspection] = useState("ALL");
  const [complaint, setComplaint] = useState("ALL");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"table" | "grid">("table");
  const [limit, setLimit] = useState(60);
  const [assignTarget, setAssignTarget] = useState<Institute | null>(null);

  const rows = useMemo(
    () => (data ? filterInstitutes(data, { state, district, scheme, risk, cctv, inspection, complaint, search }) : []),
    [data, state, district, scheme, risk, cctv, inspection, complaint, search],
  );
  const sorted = useMemo(() => rows.slice().sort((a, b) => b.riskScore - a.riskScore), [rows]);
  const schemes = useMemo(() => [...new Set((data?.institutes ?? []).map((i) => i.scheme))].sort(), [data]);

  if (!data) return <div className="skeleton h-[70vh]" />;

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", "Institutes & NGOs"]}
        title="Institutes & NGOs"
        subtitle="Every government-supported institution with a continuously updated digital twin — registration, schemes, ground truth, funds, evidence and compliance."
        actions={<><DemoBadge /><Btn variant="secondary" size="sm" icon={view === "table" ? <LayoutGrid size={12} /> : <Rows3 size={12} />} onClick={() => setView(view === "table" ? "grid" : "table")}>Switch to {view === "table" ? "cards" : "table"}</Btn></>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard label="Institutes in scope" value={formatNumber(rows.length)} tone="navy" icon={<Building2 size={14} />} interactive={false} />
        <KpiCard label="Critical risk" value={rows.filter((i) => i.riskScore > 80).length} tone="red" icon={<ShieldAlert size={14} />} interactive={false} />
        <KpiCard label="High risk" value={rows.filter((i) => i.riskScore > 60 && i.riskScore <= 80).length} tone="amber" interactive={false} />
        <KpiCard label="Beneficiaries" value={formatCompact(rows.reduce((s, i) => s + i.beneficiariesClaimed, 0))} tone="purple" interactive={false} />
        <KpiCard label="Funds monitored" value={formatINR(rows.reduce((s, i) => s + i.fundAllocatedLakh, 0))} tone="green" interactive={false} />
      </div>

      <Panel title="Filters" subtitle="State · district · scheme · risk band · CCTV · inspection status · complaint level" dense>
        <div className="flex flex-wrap items-end gap-2 p-3">
          <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded border border-slate-200 px-2.5 py-1.5">
            <Search size={13} className="text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Institute name, ID, district…" className="min-w-0 flex-1 text-[12px] outline-none" aria-label="Search institutes" />
          </label>
          <Select label="State" value={state} onChange={(v) => { setState(v); setDistrict("ALL"); }} options={[{ value: "ALL", label: "All states" }, ...data.states.map((s) => ({ value: s.code, label: s.name }))]} />
          <Select label="District" value={district} onChange={setDistrict} options={[{ value: "ALL", label: "All districts" }, ...data.districts.filter((d) => state === "ALL" || d.stateCode === state).map((d) => ({ value: d.code, label: d.name }))]} />
          <Select label="Scheme" value={scheme} onChange={setScheme} options={[{ value: "ALL", label: "All schemes" }, ...schemes.map((s) => ({ value: s, label: s.length > 42 ? `${s.slice(0, 40)}…` : s }))]} />
          <Select label="Risk" value={risk} onChange={setRisk} options={[{ value: "ALL", label: "All bands" }, { value: "CRITICAL", label: "Critical (81-100)" }, { value: "HIGH", label: "High (61-80)" }, { value: "MODERATE", label: "Moderate (31-60)" }, { value: "LOW", label: "Low (0-30)" }]} />
          <Select label="CCTV" value={cctv} onChange={setCctv} options={[{ value: "ALL", label: "Any" }, { value: "OFFLINE", label: "Has offline cameras" }, { value: "ONLINE", label: "Fully online" }]} />
          <Select label="Inspection" value={inspection} onChange={setInspection} options={[{ value: "ALL", label: "Any" }, { value: "OVERDUE", label: "Overdue" }]} />
          <Select label="Complaints" value={complaint} onChange={setComplaint} options={[{ value: "ALL", label: "Any" }, { value: "HIGH", label: "High volume" }]} />
          <Btn variant="ghost" size="sm" onClick={() => { setState("ALL"); setDistrict("ALL"); setScheme("ALL"); setRisk("ALL"); setCctv("ALL"); setInspection("ALL"); setComplaint("ALL"); setSearch(""); }}>Clear</Btn>
        </div>
      </Panel>

      {rows.length === 0 ? (
        <EmptyState title="No institutes match the current filters" hint="Loosen one or more filters to widen the search across the 312-institute demonstration dataset." icon={<Building2 size={22} />} />
      ) : view === "table" ? (
        <Panel title={`Institute register · ${rows.length} results`} subtitle="Sorted by AI risk score · click any row to open the digital twin" dense>
          <DataTable
            rows={sorted.slice(0, limit)}
            maxHeight={620}
            onRowClick={(row) => router.push(`/institutes/${row.id}`)}
            columns={[
              { key: "name", header: "Institute", render: (r) => (
                <div className="min-w-0">
                  <InstituteLink id={r.id} name={r.name} />
                  <p className="truncate text-[10.5px] text-slate-500">{r.id} · {r.type}</p>
                </div>
              ), sortValue: (r) => r.name },
              { key: "loc", header: "Location", render: (r) => <span>{r.districtName}<br /><span className="text-[10.5px] text-slate-500">{r.stateName}</span></span> },
              { key: "scheme", header: "Scheme", render: (r) => <span className="text-[11.5px] text-slate-600">{r.scheme.length > 34 ? `${r.scheme.slice(0, 32)}…` : r.scheme}</span> },
              { key: "risk", header: "Risk", render: (r) => <RiskPill score={r.riskScore} level={r.riskLevel} />, sortValue: (r) => r.riskScore },
              { key: "gt", header: "GT", render: (r) => <span className={cn("tabular font-semibold", r.groundTruthScore < 50 ? "text-red-700" : r.groundTruthScore < 70 ? "text-amber-700" : "text-emerald-700")}>{r.groundTruthScore}</span>, sortValue: (r) => r.groundTruthScore },
              { key: "outcome", header: "Outcome", render: (r) => <span className="tabular">{r.outcomeScore}</span>, sortValue: (r) => r.outcomeScore },
              { key: "ben", header: "Claimed / observed", render: (r) => <span className="tabular">{formatNumber(r.beneficiariesClaimed)} / {formatNumber(r.beneficiariesObserved)}</span>, sortValue: (r) => r.beneficiariesClaimed },
              { key: "cctv", header: "CCTV", render: (r) => <span className="tabular">{r.cctvOnline}/{r.cctvCameras}</span>, sortValue: (r) => r.cctvUptimePct },
              { key: "last", header: "Last insp.", render: (r) => <LastInspectionCell days={r.lastInspectionDaysAgo} />, sortValue: (r) => r.lastInspectionDaysAgo },
              { key: "funds", header: "Allocation", render: (r) => <span className="tabular">{formatINR(r.fundAllocatedLakh)}</span>, sortValue: (r) => r.fundAllocatedLakh },
              { key: "act", header: "", render: (r) => <Btn size="xs" variant="secondary" onClick={() => setAssignTarget(r)}>Assign</Btn>, width: "76px" },
            ] as Column<Institute>[]}
            footer={limit < sorted.length ? (
              <div className="flex items-center justify-between border-t border-slate-200 px-3 py-2">
                <span className="text-[11px] text-slate-500">Showing {Math.min(limit, sorted.length)} of {sorted.length} · paginated for performance</span>
                <Btn size="xs" variant="secondary" onClick={() => setLimit(limit + 60)}>Load 60 more</Btn>
              </div>
            ) : undefined}
          />
        </Panel>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {sorted.slice(0, limit).map((i) => (
            <div key={i.id} className="card card-hover flex flex-col p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <InstituteLink id={i.id} name={i.name} />
                  <p className="truncate text-[10.5px] text-slate-500">{i.id} · {i.districtName}, {i.stateName}</p>
                </div>
                <RiskPill score={i.riskScore} level={i.riskLevel} />
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
                {[["Ground truth", i.groundTruthScore], ["Outcome", i.outcomeScore], ["Beneficiaries", formatCompact(i.beneficiariesClaimed)], ["CCTV", `${i.cctvOnline}/${i.cctvCameras}`]].map(([l, v]) => (
                  <div key={String(l)} className="rounded border border-slate-200 bg-slate-50/70 px-2 py-1">
                    <p className="text-[9px] uppercase tracking-[0.06em] text-slate-400">{String(l)}</p>
                    <p className="tabular font-semibold text-slate-800">{String(v)}</p>
                  </div>
                ))}
              </div>
              <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-slate-500">{i.aiSummary}</p>
              <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2.5">
                <Badge tone={i.recommendedAction === "SURPRISE_INSPECTION" ? "red" : i.recommendedAction === "PRIORITY_INSPECTION" ? "orange" : "blue"}>{i.recommendedAction.replace(/_/g, " ")}</Badge>
                <Btn size="xs" variant="navy" className="ml-auto" onClick={() => setAssignTarget(i)}>Assign inspection</Btn>
              </div>
            </div>
          ))}
        </div>
      )}

      <AssignInspectionModal open={!!assignTarget} onClose={() => setAssignTarget(null)} institute={assignTarget} />
    </div>
  );
}
