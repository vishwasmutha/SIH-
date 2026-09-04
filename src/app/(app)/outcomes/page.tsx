"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/app-store";
import { AiNotice, Badge, DataTable, DemoBadge, KpiCard, PageHeader, Panel, ProgressBar, RadialScore, Select } from "@/components/ui/kit";
import { BarsChart, RadarScoreChart, TrendChart } from "@/components/ui/charts";
import { stateRollups } from "@/lib/analytics";
import { useState } from "react";
import { formatNumber } from "@/lib/utils";

export default function OutcomesPage() {
  const router = useRouter();
  const { data } = useAppStore();
  const [state, setState] = useState("ALL");

  const scoped = useMemo(() => (data ? (state === "ALL" ? data.institutes : data.institutes.filter((i) => i.stateCode === state)) : []), [data, state]);
  const rollups = useMemo(() => (data ? stateRollups(data) : []), [data]);

  const dims = useMemo(() => {
    const avg = (sel: (i: typeof scoped[number]) => number) => Math.round(scoped.reduce((s, i) => s + sel(i), 0) / Math.max(1, scoped.length));
    return [
      { label: "Operational delivery", score: avg((i) => i.outcomeBreakdown[0]?.score ?? 0) },
      { label: "Beneficiary reach", score: avg((i) => i.outcomeBreakdown[1]?.score ?? 0) },
      { label: "Attendance", score: avg((i) => i.outcomeBreakdown[2]?.score ?? 0) },
      { label: "Feedback", score: avg((i) => i.outcomeBreakdown[3]?.score ?? 0) },
      { label: "Compliance", score: avg((i) => i.outcomeBreakdown[4]?.score ?? 0) },
    ];
  }, [scoped]);

  const overall = Math.round(dims.reduce((s, d) => s + d.score, 0) / dims.length);
  const trend = useMemo(() => {
    const base = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb"];
    return base.map((m, i) => ({ name: m, "Outcome score": Math.max(35, overall - 12 + i + (i % 3)), "Activity score": Math.max(40, overall - 6 + (i % 4)) }));
  }, [overall]);

  if (!data) return <div className="skeleton h-[70vh]" />;

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", "Outcomes"]}
        title="Outcome Intelligence"
        subtitle="Movement from activity monitoring to outcome measurement — what was delivered versus what was achieved for beneficiaries."
        actions={<><DemoBadge /><Select label="State" value={state} onChange={setState} options={[{ value: "ALL", label: "All India" }, ...data.states.map((s) => ({ value: s.code, label: s.name }))]} /></>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard label="Overall outcome score" value={overall} unit="/100" tone="green" interactive={false} />
        <KpiCard label="Avg ground truth" value={Math.round(scoped.reduce((s, i) => s + i.groundTruthScore, 0) / Math.max(1, scoped.length))} tone="blue" interactive={false} />
        <KpiCard label="Beneficiaries reached" value={formatNumber(scoped.reduce((s, i) => s + i.beneficiariesObserved, 0))} tone="purple" interactive={false} />
        <KpiCard label="Activities delivered" value={data.funds.reduce((s, f) => s + f.activities, 0)} tone="navy" interactive={false} />
        <KpiCard label="Institutes below 50 outcome" value={scoped.filter((i) => i.outcomeScore < 50).length} tone="red" interactive={false} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Outcome dimensions" subtitle="National weighted performance">
          <RadarScoreChart data={dims} height={250} />
        </Panel>
        <Panel title="Activity vs outcome" subtitle="Completed activity compared with achieved outcome">
          <TrendChart data={trend} keys={["Activity score", "Outcome score"]} colors={["#94A3B8", "#047857"]} height={250} area />
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
            A widening gap between activity completion and outcome achievement indicates that scheme delivery is not translating
            into beneficiary results — the primary question this module answers.
          </p>
        </Panel>
        <Panel title="Overall score" subtitle="Composite outcome index">
          <div className="flex flex-col items-center py-2">
            <RadialScore value={overall} size={140} tone="green" label="Outcome index" sublabel="Operational + reach + feedback" />
            <div className="mt-3 w-full space-y-2">
              {dims.map((d) => <ProgressBar key={d.label} label={d.label} value={d.score} height={5} />)}
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Panel title="Institute outcome register" subtitle="Activity completed versus outcome achieved" dense>
          <DataTable
            rows={scoped.slice().sort((a, b) => a.outcomeScore - b.outcomeScore).slice(0, 80)}
            maxHeight={420}
            onRowClick={(r) => router.push(`/institutes/${r.id}`)}
            columns={[
              { key: "name", header: "Institute", render: (r) => <span className="font-semibold text-gov-navy-900">{r.name}</span> },
              { key: "dist", header: "District", render: (r) => r.districtName },
              { key: "reach", header: "Reach", render: (r) => <span className="tabular">{Math.round((r.beneficiariesObserved / Math.max(1, r.beneficiariesClaimed)) * 100)}%</span>, sortValue: (r) => r.beneficiariesObserved / r.beneficiariesClaimed },
              { key: "atten", header: "Attendance", render: (r) => <span className="tabular">{r.outcomeBreakdown[2]?.score}</span> },
              { key: "outcome", header: "Outcome score", render: (r) => <span className="tabular font-bold">{r.outcomeScore}</span>, sortValue: (r) => r.outcomeScore },
              { key: "gt", header: "Ground truth", render: (r) => <span className="tabular">{r.groundTruthScore}</span>, sortValue: (r) => r.groundTruthScore },
              { key: "act", header: "Recommended", render: (r) => <Badge tone={r.outcomeScore < 45 ? "red" : r.outcomeScore < 65 ? "amber" : "green"}>{r.outcomeScore < 45 ? "Outcome review" : r.outcomeScore < 65 ? "Monitor" : "On track"}</Badge> },
            ]}
          />
        </Panel>
        <div className="space-y-4">
          <Panel title="State outcome performance" subtitle="Average outcome score by jurisdiction">
            <BarsChart data={rollups.slice(0, 12).map((r) => ({ name: r.name, value: r.avgGroundTruth }))} horizontal color="#047857" height={250} />
          </Panel>
          <Panel title="Why outcome intelligence matters">
            <p className="text-[11.5px] leading-relaxed text-slate-600">
              Traditional monitoring counts activities — funds released, sessions held, utilisation certificates filed.
              Outcome intelligence asks whether the intended change occurred for the beneficiary, and validates the answer against
              independently observed ground truth rather than self-reported figures alone.
            </p>
            <AiNotice>
              Outcome scores combine observed delivery, reach, feedback and compliance. They support outcome budgeting and
              scheme design decisions; they are not performance judgements of individuals.
            </AiNotice>
          </Panel>
        </div>
      </div>
    </div>
  );
}
