"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/app-store";
import { fundSummary } from "@/lib/analytics";
import { Badge, Btn, DataTable, DemoBadge, KpiCard, PageHeader, Panel, ProgressBar, Select, Tabs } from "@/components/ui/kit";
import { BarsChart, DonutChart, StackedBars } from "@/components/ui/charts";
import { formatINR, formatINRFromCrore, formatNumber } from "@/lib/utils";
import { AlertTriangle, IndianRupee, TrendingUp } from "lucide-react";

export default function FundsPage() {
  const router = useRouter();
  const { data } = useAppStore();
  const [state, setState] = useState("ALL");
  const [tab, setTab] = useState("flow");
  const [minLakh, setMinLakh] = useState("0");

  const scoped = useMemo(() => (data ? (state === "ALL" ? data.institutes : data.institutes.filter((i) => i.stateCode === state)) : []), [data, state]);
  const summary = useMemo(() => (data ? fundSummary({ ...data, institutes: scoped }) : null), [data, scoped]);
  const records = useMemo(
    () => (data?.funds ?? [])
      .filter((f) => scoped.some((i) => i.id === f.instituteId) && f.allocatedLakh >= Number(minLakh))
      .map((f) => ({ ...f, instituteName: scoped.find((i) => i.id === f.instituteId)?.name ?? "—" }))
      .sort((a, b) => b.allocatedLakh - a.allocatedLakh),
    [data, scoped, minLakh],
  );
  const stateSplit = useMemo(() => {
    const map = new Map<string, number>();
    scoped.forEach((i) => map.set(i.stateName, (map.get(i.stateName) ?? 0) + i.fundAllocatedLakh));
    return [...map.entries()].map(([name, lakh]) => ({ name, value: Math.round((lakh / 100) * 10) / 10 })).sort((a, b) => b.value - a.value).slice(0, 10);
  }, [scoped]);

  if (!data || !summary) return <div className="skeleton h-[70vh]" />;

  const utilisationBands = [
    { name: "Below 45% (under-utilised)", value: scoped.filter((i) => i.fundUtilizedLakh / i.fundAllocatedLakh < 0.45).length, color: "#D97706" },
    { name: "45-75% (normal)", value: scoped.filter((i) => { const u = i.fundUtilizedLakh / i.fundAllocatedLakh; return u >= 0.45 && u < 0.75; }).length, color: "#047857" },
    { name: "75-95% (normal)", value: scoped.filter((i) => { const u = i.fundUtilizedLakh / i.fundAllocatedLakh; return u >= 0.75 && u < 0.95; }).length, color: "#1D4ED8" },
    { name: "Above 95% (review)", value: scoped.filter((i) => i.fundUtilizedLakh / i.fundAllocatedLakh >= 0.95).length, color: "#DC2626" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", "Funds & Outcomes"]}
        title="Funds & Outcomes Intelligence"
        subtitle="Connecting allocation → release → utilisation → activities → beneficiaries → observed evidence → outcomes."
        actions={
          <>
            <DemoBadge />
            <Badge tone="amber">Demo Dataset</Badge>
            <Select label="State" value={state} onChange={setState} options={[{ value: "ALL", label: "All India" }, ...data.states.map((s) => ({ value: s.code, label: s.name }))]} />
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard label="Total monitored" value={formatINRFromCrore(summary.allocatedCr)} tone="navy" icon={<IndianRupee size={14} />} interactive={false} />
        <KpiCard label="Released" value={formatINRFromCrore(summary.releasedCr)} tone="blue" interactive={false} />
        <KpiCard label="Utilised" value={formatINRFromCrore(summary.utilizedCr)} tone="green" interactive={false} />
        <KpiCard label="Utilisation" value={`${summary.utilizationPct}%`} tone="purple" interactive={false} />
        <KpiCard label="Flagged for review" value={summary.flagged} tone="red" icon={<AlertTriangle size={14} />} interactive={false} />
      </div>

      <div className="card">
        <Tabs tabs={[{ key: "flow", label: "Fund flow" }, { key: "schemes", label: "Scheme split" }, { key: "register", label: "Institute register" }, { key: "outcomes", label: "Outcome linkage" }]} active={tab} onChange={setTab} />
        <div className="p-4">
          {tab === "flow" && (
            <div className="space-y-4">
              <div className="grid gap-3 md:grid-cols-6">
                {[
                  { label: "Allocated", value: summary.allocatedCr },
                  { label: "Released", value: summary.releasedCr },
                  { label: "Utilised", value: summary.utilizedCr },
                  { label: "Activities", value: records.reduce((s, r) => s + r.activities, 0) },
                  { label: "Beneficiaries", value: scoped.reduce((s, i) => s + i.beneficiariesClaimed, 0) },
                  { label: "Observed", value: scoped.reduce((s, i) => s + i.beneficiariesObserved, 0) },
                ].map((step, idx) => (
                  <div key={step.label} className="relative rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                    <p className="eyebrow">{idx + 1}. {step.label}</p>
                    <p className="tabular mt-1 text-[17px] font-semibold text-slate-900">{typeof step.value === "number" && step.value > 10000 ? formatNumber(step.value) : step.value}</p>
                    <div className="mt-1.5"><ProgressBar value={idx < 3 ? Math.round((summary.utilizedCr / Math.max(1, summary.allocatedCr)) * 100) : 70} tone={["navy", "blue", "green", "purple", "amber", "slate"][idx]} height={4} /></div>
                  </div>
                ))}
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <Panel title="Utilisation bands" subtitle="Distribution across institutions">
                  <BarsChart data={utilisationBands} horizontal height={200} />
                </Panel>
                <Panel title="Top allocations by state" subtitle="Monitored allocation (₹ Cr)">
                  <BarsChart data={stateSplit} horizontal color="#1D4ED8" height={200} />
                </Panel>
              </div>
              <p className="rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[10.5px] font-semibold text-amber-800">
                Demo Dataset — financial figures are simulated for the prototype and are not drawn from PFMS or any live government accounting system.
              </p>
            </div>
          )}

          {tab === "schemes" && (
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title="Allocation by scheme" subtitle="₹ crore, current financial year">
                <BarsChart data={summary.schemeSplit.map((s) => ({ name: s.scheme.length > 30 ? `${s.scheme.slice(0, 28)}…` : s.scheme, value: s.value }))} horizontal color="#0F766E" height={280} />
              </Panel>
              <Panel title="Scheme share" subtitle="Proportion of monitored allocation">
                <DonutChart data={summary.schemeSplit.slice(0, 6).map((s) => ({ name: s.scheme.length > 26 ? `${s.scheme.slice(0, 24)}…` : s.scheme, value: s.value }))} height={300} />
              </Panel>
            </div>
          )}

          {tab === "register" && (
            <DataTable
              rows={records.slice(0, 100)}
              maxHeight={520}
              onRowClick={(r) => router.push(`/institutes/${r.instituteId}`)}
              columns={[
                { key: "inst", header: "Institute", render: (r) => <Link href={`/institutes/${r.instituteId}`} className="font-semibold text-gov-navy-900 hover:underline">{r.instituteName}</Link> },
                { key: "scheme", header: "Scheme", render: (r) => <span className="text-[11px] text-slate-600">{r.scheme.length > 34 ? `${r.scheme.slice(0, 32)}…` : r.scheme}</span> },
                { key: "fy", header: "FY", render: (r) => r.fy },
                { key: "alloc", header: "Allocated", render: (r) => <span className="tabular">{formatINR(r.allocatedLakh)}</span>, sortValue: (r) => r.allocatedLakh },
                { key: "rel", header: "Released", render: (r) => <span className="tabular">{formatINR(r.releasedLakh)}</span> },
                { key: "util", header: "Utilised", render: (r) => <span className="tabular">{formatINR(r.utilizedLakh)}</span>, sortValue: (r) => r.utilizedLakh },
                { key: "pct", header: "Utilisation", render: (r) => (
                  <div className="w-24">
                    <span className="tabular text-[11.5px] font-semibold">{Math.round((r.utilizedLakh / r.allocatedLakh) * 100)}%</span>
                    <div className="mt-0.5"><ProgressBar value={(r.utilizedLakh / r.allocatedLakh) * 100} invert height={3} /></div>
                  </div>
                ) },
                { key: "ben", header: "Beneficiaries", render: (r) => <span className="tabular">{formatNumber(r.beneficiaries)}</span>, sortValue: (r) => r.beneficiaries },
                { key: "gt", header: "Ground truth", render: (r) => <span className="tabular font-semibold">{r.groundTruthScore}</span>, sortValue: (r) => r.groundTruthScore },
                { key: "flag", header: "Status", render: (r) => <Badge tone={r.flagged ? "red" : "green"}>{r.flagged ? "Review" : "Normal"}</Badge> },
              ]}
            />
          )}

          {tab === "outcomes" && (
            <div className="space-y-4">
              <Panel title="Activity vs outcome" subtitle="Financial utilisation compared with measured outcome score">
                <StackedBars
                  data={records.slice(0, 12).map((r) => ({ name: r.instituteName.split(" ").slice(0, 2).join(" "), "Utilisation %": Math.round((r.utilizedLakh / r.allocatedLakh) * 100), "Outcome score": r.outcomeScore }))}
                  keys={["Utilisation %", "Outcome score"]} colors={["#94A3B8", "#047857"]} height={260}
                />
                <p className="mt-2 text-[11.5px] leading-relaxed text-slate-600">
                  Institutes where utilisation is high but the outcome score is low represent the highest-value review targets —
                  money spent without proportional delivery. This is a review trigger, not a conclusion.
                </p>
              </Panel>
              <Panel title="Highest-value review targets" subtitle="Allocation × ground-truth gap">
                <DataTable
                  rows={records.filter((r) => r.groundTruthScore < 60).slice(0, 12)}
                  maxHeight={260}
                  columns={[
                    { key: "inst", header: "Institute", render: (r) => r.instituteName },
                    { key: "alloc", header: "Allocated", render: (r) => formatINR(r.allocatedLakh), sortValue: (r) => r.allocatedLakh },
                    { key: "gt", header: "Ground truth", render: (r) => r.groundTruthScore, sortValue: (r) => r.groundTruthScore },
                    { key: "out", header: "Outcome", render: (r) => r.outcomeScore, sortValue: (r) => r.outcomeScore },
                    { key: "note", header: "Analysis note", render: (r) => <span className="text-[11px] text-slate-600">{r.note}</span> },
                  ]}
                />
              </Panel>
            </div>
          )}
        </div>
      </div>

      <Panel title="Financial intelligence notes" actions={<Badge tone="amber">Demo Dataset</Badge>}>
        <div className="flex flex-wrap items-start gap-3">
          <TrendingUp size={16} className="mt-0.5 flex-none text-gov-blue-600" />
          <p className="text-[11.5px] leading-relaxed text-slate-600">
            The platform reconciles three financial states — allocated, released and utilised — against observed delivery (CCTV
            occupancy, inspector counts and beneficiary feedback). Deviation between financial utilisation and observed delivery
            is surfaced as a review signal for desk audit followed by field inspection. In production this module integrates with
            PFMS and state treasury systems through a scheduled reconciliation service.
          </p>
          <Link href="/outcomes"><Btn size="sm" variant="secondary">Outcome intelligence →</Btn></Link>
        </div>
      </Panel>
    </div>
  );
}
