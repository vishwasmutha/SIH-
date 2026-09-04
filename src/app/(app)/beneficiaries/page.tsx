"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/app-store";
import { beneficiarySummary } from "@/lib/analytics";
import { AiNotice, Badge, DataTable, DemoBadge, EmptyState, KpiCard, PageHeader, Panel, ProgressBar, Select } from "@/components/ui/kit";
import { BarsChart, DonutChart } from "@/components/ui/charts";
import { formatCompact, formatNumber } from "@/lib/utils";
import { Users } from "lucide-react";

export default function BeneficiariesPage() {
  const router = useRouter();
  const { data } = useAppStore();
  const [state, setState] = useState("ALL");

  const scoped = useMemo(() => {
    if (!data) return null;
    const institutes = state === "ALL" ? data.institutes : data.institutes.filter((i) => i.stateCode === state);
    const ids = new Set(institutes.map((i) => i.id));
    return { institutes, ben: data.beneficiaries.filter((b) => ids.has(b.instituteId)), complaints: data.complaints.filter((c) => ids.has(c.instituteId)) };
  }, [data, state]);

  const summary = useMemo(() => (scoped && data ? beneficiarySummary({ ...data, institutes: scoped.institutes, beneficiaries: scoped.ben, complaints: scoped.complaints }) : null), [scoped, data]);

  const districts = useMemo(() => (data?.districts ?? []).map((d) => {
    const inst = (scoped?.institutes ?? []).filter((i) => i.districtCode === d.code);
    const ben = (scoped?.ben ?? []).filter((b) => inst.some((i) => i.id === b.instituteId));
    return {
      district: d.name, stateCode: d.stateCode, registered: ben.reduce((s, b) => s + b.registered, 0), served: ben.reduce((s, b) => s + b.served, 0),
      satisfaction: Math.round(ben.reduce((s, b) => s + b.satisfactionPct, 0) / Math.max(1, ben.length)),
      complaints: (scoped?.complaints ?? []).filter((c) => inst.some((i) => i.id === c.instituteId)).length,
    };
  }).filter((d) => d.registered > 0).sort((a, b) => a.satisfaction - b.satisfaction), [data, scoped]);

  if (!data || !summary || !scoped) return <div className="skeleton h-[70vh]" />;

  const lowest = districts.slice(0, 6);
  const stateAvg = Math.round(summary.satisfaction);

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", "Beneficiary Insights"]}
        title="Beneficiary Insights"
        subtitle="Aggregated, anonymised beneficiary intelligence — reach, service delivery, satisfaction and grievance patterns. No personally identifiable data is exposed."
        actions={<><DemoBadge /><Badge tone="navy">Privacy preserving</Badge><Select label="State" value={state} onChange={setState} options={[{ value: "ALL", label: "All India" }, ...data.states.map((s) => ({ value: s.code, label: s.name }))]} /></>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <KpiCard label="Registered" value={formatCompact(summary.registered)} tone="navy" icon={<Users size={14} />} interactive={false} />
        <KpiCard label="Served (observed)" value={formatCompact(summary.served)} tone="purple" interactive={false} />
        <KpiCard label="Reach" value={`${summary.reachPct}%`} tone="blue" interactive={false} />
        <KpiCard label="Satisfaction" value={`${summary.satisfaction}%`} tone="green" interactive={false} />
        <KpiCard label="Feedback response" value={`${summary.feedbackResponse}%`} tone="amber" interactive={false} />
        <KpiCard label="Unresolved issues" value={summary.unresolved} tone="red" interactive={false} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Panel title="Anonymous feedback" subtitle="Aggregated across all institutions in scope">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2.5">
                <ProgressBar label="Service received as entitled" value={summary.serviceReceived} tone="blue" />
                <ProgressBar label="Satisfied" value={summary.satisfaction} tone="green" />
                <ProgressBar label="Not satisfied" value={100 - summary.satisfaction} tone="red" />
                <ProgressBar label="Average attendance" value={summary.avgAttendancePct} tone="navy" />
              </div>
              <DonutChart data={[{ name: "Satisfied", value: summary.satisfaction, color: "#047857" }, { name: "Not satisfied", value: 100 - summary.satisfaction, color: "#DC2626" }]} height={200} centerValue={`${summary.satisfaction}%`} centerLabel="satisfied" />
            </div>
          </Panel>

          <Panel title="District feedback performance" subtitle="Lowest satisfaction districts first — review recommended">
            <BarsChart data={lowest.map((d) => ({ name: d.district, value: d.satisfaction, color: d.satisfaction < stateAvg ? "#DC2626" : "#047857" }))} horizontal height={220} />
            <p className="mt-2 text-[11.5px] leading-relaxed text-slate-600">
              {lowest[0] ? `Feedback indicates lower satisfaction in ${lowest[0].district} (${lowest[0].satisfaction}%) compared with the state average of ${stateAvg}%.` : ""}
              {" "}Districts below the average are prioritised for complaint review and inspection scheduling.
            </p>
          </Panel>

          <Panel title="Institute-level beneficiary aggregates" subtitle="Aggregated only · individual responses role-restricted" dense>
            <DataTable
              rows={scoped.institutes.slice().sort((a, b) => a.groundTruthScore - b.groundTruthScore).slice(0, 60)}
              maxHeight={330}
              onRowClick={(r) => router.push(`/institutes/${r.id}`)}
              columns={[
                { key: "name", header: "Institute", render: (r) => (
                  <Link href={`/institutes/${r.id}`} className="font-semibold text-gov-navy-900 hover:underline">{r.name}</Link>
                ) },
                { key: "dist", header: "District", render: (r) => r.districtName },
                { key: "reg", header: "Registered", render: (r) => <span className="tabular">{formatNumber(r.beneficiariesClaimed)}</span>, sortValue: (r) => r.beneficiariesClaimed },
                { key: "obs", header: "Observed", render: (r) => <span className="tabular">{formatNumber(r.beneficiariesObserved)}</span>, sortValue: (r) => r.beneficiariesObserved },
                { key: "sat", header: "Satisfaction", render: (r) => {
                  const b = scoped.ben.find((x) => x.instituteId === r.id);
                  return <span className="tabular font-semibold">{b?.satisfactionPct ?? "—"}%</span>;
                } },
                { key: "cmp", header: "Complaints", render: (r) => <span className="tabular">{r.complaintCount}</span>, sortValue: (r) => r.complaintCount },
              ]}
            />
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Feedback categories" subtitle="What beneficiaries report">
            <BarsChart data={[
              { name: "Service received", value: summary.serviceReceived },
              { name: "Staff behaviour", value: Math.max(30, summary.satisfaction - 3) },
              { name: "Facilities adequate", value: Math.max(28, summary.satisfaction - 10) },
              { name: "Would recommend", value: Math.max(24, summary.satisfaction - 14) },
            ]} horizontal color="#7C3AED" height={200} />
          </Panel>
          <Panel title="Grievance summary">
            <div className="grid grid-cols-2 gap-2">
              {[["Total", summary.complaints], ["Unresolved", summary.unresolved], ["Resolved", summary.complaints - summary.unresolved], ["Avg attendance", `${summary.avgAttendancePct}%`]].map(([l, v]) => (
                <div key={String(l)} className="rounded border border-slate-200 p-2.5"><p className="eyebrow">{String(l)}</p><p className="tabular mt-0.5 text-[17px] font-semibold text-slate-900">{String(v)}</p></div>
              ))}
            </div>
          </Panel>
          <Panel title="Privacy framework">
            <ul className="space-y-1.5 text-[11px] text-slate-600">
              {["Feedback collected anonymously", "No beneficiary names stored in analytics", "Aggregation threshold of 10 responses", "Individual responses role-restricted", "CCTV analysis stores counts, not identities", "Evidence media masked by default"].map((p) => (
                <li key={p} className="flex gap-2"><span className="mt-[6px] h-1 w-1 flex-none rounded-full bg-emerald-500" />{p}</li>
              ))}
            </ul>
            <AiNotice>
              Beneficiary voice is an essential ground-truth signal. The platform reports it only in aggregate so that
              participation never exposes an individual beneficiary to risk.
            </AiNotice>
          </Panel>
        </div>
      </div>
      {scoped.institutes.length === 0 && <EmptyState title="No institutions in scope" />}
    </div>
  );
}
