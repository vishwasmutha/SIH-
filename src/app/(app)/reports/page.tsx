"use client";

import { useMemo, useState } from "react";
import { useAppStore } from "@/store/app-store";
import { beneficiarySummary, complaintAnalytics, computeKpis, cctvHealth, fundSummary, riskDistribution, stateRollups } from "@/lib/analytics";
import { Badge, Btn, DataTable, DemoBadge, EmptyState, PageHeader, Panel, ProgressBar, Select } from "@/components/ui/kit";
import { DonutChart } from "@/components/ui/charts";
import { downloadFile, formatDateTime, formatINRFromCrore, formatNumber, toCsvRow } from "@/lib/utils";
import { Download, FileBarChart, FileText, Printer, Table } from "lucide-react";

const REPORTS = [
  { key: "national", label: "National Monitoring Report", desc: "Consolidated national oversight snapshot across all states and schemes" },
  { key: "state", label: "State Performance Report", desc: "Jurisdiction performance across risk, inspections, CCTV and funds" },
  { key: "district", label: "District Inspection Report", desc: "Inspection coverage, closure quality and overdue cycle analysis" },
  { key: "institute", label: "Institute Inspection Report", desc: "Institute-level inspection history, findings and evidence chain" },
  { key: "risk", label: "Risk Report", desc: "Explainable risk register with dominant indicators and recommendations" },
  { key: "anomaly", label: "Anomaly Report", desc: "AI anomaly signals with evidence references and verification status" },
  { key: "funds", label: "Funds & Outcomes Report", desc: "Allocation, release, utilisation against observed delivery" },
  { key: "feedback", label: "Beneficiary Feedback Report", desc: "Aggregated anonymous feedback and grievance analysis" },
];

export default function ReportsPage() {
  const { data } = useAppStore();
  const [type, setType] = useState("national");
  const [state, setState] = useState("ALL");
  const [scheme, setScheme] = useState("ALL");
  const [granularity, setGranularity] = useState("monthly");
  const [generated, setGenerated] = useState(false);

  const scoped = useMemo(() => (data ? (state === "ALL" ? data : { ...data, institutes: data.institutes.filter((i) => i.stateCode === state) }) : null), [data, state]);
  const kpis = useMemo(() => (scoped ? computeKpis(scoped) : null), [scoped]);
  const risk = useMemo(() => (scoped ? riskDistribution(scoped.institutes) : []), [scoped]);
  const funds = useMemo(() => (scoped ? fundSummary(scoped) : null), [scoped]);
  const complaints = useMemo(() => (scoped ? complaintAnalytics(scoped.complaints) : null), [scoped]);
  const ben = useMemo(() => (scoped ? beneficiarySummary(scoped) : null), [scoped]);
  const cctv = useMemo(() => (scoped ? cctvHealth(scoped.cameras) : null), [scoped]);
  const rollups = useMemo(() => (data ? stateRollups(data) : []), [data]);
  const report = REPORTS.find((r) => r.key === type)!;

  if (!data || !scoped || !kpis || !funds || !complaints || !ben || !cctv) return <div className="skeleton h-[70vh]" />;

  const rows = scoped.institutes.slice().sort((a, b) => b.riskScore - a.riskScore).slice(0, 20);

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", "Reports & Analytics"]}
        title="Reports & Analytics"
        subtitle="Standard monitoring reports with preview, PDF and CSV export. Reports are generated from the live platform dataset."
        actions={<><DemoBadge /><Btn size="sm" variant="secondary" icon={<Printer size={12} />} onClick={() => window.print()}>Print</Btn><Btn size="sm" variant="navy" icon={<FileBarChart size={12} />} onClick={() => setGenerated(true)}>Generate report</Btn></>}
      />

      <div className="grid gap-4 xl:grid-cols-[320px_1fr]">
        <div className="space-y-4">
          <Panel title="Report type" subtitle="Select the standard report">
            <ul className="space-y-1.5">
              {REPORTS.map((r) => (
                <li key={r.key}>
                  <button onClick={() => { setType(r.key); setGenerated(false); }} className={`w-full rounded border p-2.5 text-left transition-colors ${type === r.key ? "border-gov-blue-500 bg-blue-50/70" : "border-slate-200 hover:bg-slate-50"}`}>
                    <p className="text-[12px] font-semibold text-slate-800">{r.label}</p>
                    <p className="mt-0.5 text-[10.5px] leading-relaxed text-slate-500">{r.desc}</p>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Filters" subtitle="Scope and period">
            <div className="space-y-2.5">
              <Select className="w-full" label="State" value={state} onChange={setState} options={[{ value: "ALL", label: "All India" }, ...data.states.map((s) => ({ value: s.code, label: s.name }))]} />
              <Select className="w-full" label="Scheme" value={scheme} onChange={setScheme} options={[{ value: "ALL", label: "All schemes" }, ...[...new Set(data.institutes.map((i) => i.scheme))].map((s) => ({ value: s, label: s.length > 40 ? `${s.slice(0, 38)}…` : s }))]} />
              <Select className="w-full" label="Granularity" value={granularity} onChange={setGranularity} options={[{ value: "daily", label: "Daily" }, { value: "weekly", label: "Weekly" }, { value: "monthly", label: "Monthly" }, { value: "quarterly", label: "Quarterly" }]} />
              <Btn variant="navy" size="sm" className="w-full" icon={<FileBarChart size={12} />} onClick={() => setGenerated(true)}>Generate report</Btn>
              <div className="flex gap-2">
                <Btn variant="secondary" size="sm" className="flex-1" icon={<Download size={11} />} onClick={() => { setGenerated(true); window.print(); }}>Export PDF</Btn>
                <Btn variant="secondary" size="sm" className="flex-1" icon={<Table size={11} />} onClick={() => {
                  const header = toCsvRow(["Institute", "State", "Risk", "Ground truth", "Main factor", "Recommended action"]);
                  const lines = rows.map((r) => toCsvRow([r.name, r.stateName, r.riskScore, r.groundTruthScore, r.mainRiskFactor, r.recommendedAction.replace(/_/g, " ")]));
                  downloadFile(`${report.key}-report.csv`, [header, ...lines].join("\n"), "text/csv");
                }}>Export CSV</Btn>
              </div>
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          {generated ? (
            <>
              <Panel title={report.label} subtitle={`Preview · ${granularity} granularity · generated ${formatDateTime(new Date().toISOString())}`} actions={<Badge tone="navy">Draft preview</Badge>}>
                <div className="space-y-3">
                  <div className="rounded border border-slate-200 bg-slate-50/70 p-3">
                    <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-slate-500">Ministry of Social Justice and Empowerment · Government of India</p>
                    <h3 className="mt-1 text-[16px] font-semibold text-slate-900">{report.label}</h3>
                    <p className="text-[11px] text-slate-500">
                      JAN-DRISHTI platform extract · {state === "ALL" ? "All India" : data.states.find((s) => s.code === state)?.name} · FY 2025-26 · Demonstration dataset
                    </p>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-4">
                    {[
                      ["Institutes", formatNumber(kpis.totalInstitutes)],
                      ["Beneficiaries", formatNumber(kpis.totalBeneficiaries)],
                      ["Active inspections", formatNumber(kpis.activeInspections)],
                      ["High risk", formatNumber(kpis.highRiskInstitutes)],
                      ["Overdue inspections", formatNumber(kpis.inspectionsOverdue)],
                      ["Funds monitored", formatINRFromCrore(kpis.fundsMonitoredCr)],
                      ["CCTV live", `${formatNumber(kpis.liveCctvFeeds)} / ${formatNumber(kpis.totalCctvFeeds)}`],
                      ["Open alerts", formatNumber(kpis.openAlerts)],
                    ].map(([l, v]) => (
                      <div key={l} className="rounded border border-slate-200 p-2.5"><p className="eyebrow">{l}</p><p className="tabular mt-0.5 text-[15px] font-semibold text-slate-900">{v}</p></div>
                    ))}
                  </div>

                  <div className="grid gap-3 lg:grid-cols-2">
                    <div>
                      <p className="eyebrow mb-1.5">Risk distribution</p>
                      <DonutChart data={risk.map((r) => ({ name: r.label, value: r.count, color: r.color }))} height={200} />
                    </div>
                    <div>
                      <p className="eyebrow mb-1.5">Key performance indicators</p>
                      <div className="space-y-2">
                        <ProgressBar label="Ground truth average" value={kpis.avgGroundTruth} height={5} />
                        <ProgressBar label="Outcome average" value={kpis.avgOutcome} height={5} />
                        <ProgressBar label="CCTV availability" value={Math.round((cctv.online / Math.max(1, cctv.total)) * 100)} tone="blue" height={5} />
                        <ProgressBar label="Fund utilisation" value={funds.utilizationPct} tone="green" height={5} />
                        <ProgressBar label="Beneficiary satisfaction" value={ben.satisfaction} tone="purple" height={5} />
                        <ProgressBar label="Complaint resolution" value={Math.round((complaints.resolved / Math.max(1, complaints.total)) * 100)} tone="navy" height={5} />
                      </div>
                    </div>
                  </div>

                  <div>
                    <p className="eyebrow mb-1.5">Annexure A — top institutions by risk score</p>
                    <DataTable
                      rows={rows}
                      maxHeight={240}
                      columns={[
                        { key: "n", header: "#", width: "36px", render: (r) => rows.indexOf(r) + 1 },
                        { key: "inst", header: "Institute", render: (r) => <span className="font-semibold text-gov-navy-900">{r.name}</span> },
                        { key: "st", header: "State", render: (r) => r.stateName },
                        { key: "risk", header: "Risk", render: (r) => r.riskScore, sortValue: (r) => r.riskScore },
                        { key: "gt", header: "GT", render: (r) => r.groundTruthScore },
                        { key: "factor", header: "Main factor", render: (r) => r.mainRiskFactor },
                        { key: "act", header: "Action", render: (r) => r.recommendedAction.replace(/_/g, " ") },
                      ]}
                    />
                  </div>

                  <div>
                    <p className="eyebrow mb-1.5">Annexure B — state performance extract</p>
                    <DataTable
                      rows={rollups.slice(0, 10)}
                      maxHeight={220}
                      keyOf={(r) => r.code}
                      columns={[
                        { key: "state", header: "State", render: (r) => r.name },
                        { key: "inst", header: "Institutes", render: (r) => r.institutes },
                        { key: "hr", header: "High risk", render: (r) => r.highRisk },
                        { key: "over", header: "Overdue", render: (r) => r.overdue },
                        { key: "cctv", header: "CCTV online", render: (r) => `${r.cctvOnline}/${r.cctvTotal}` },
                        { key: "funds", header: "Funds (₹ Cr)", render: (r) => r.fundsCr },
                        { key: "gt", header: "Avg GT", render: (r) => r.avgGroundTruth },
                      ]}
                    />
                  </div>

                  <p className="rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[10.5px] font-semibold text-amber-800">
                    Demonstration environment — this report is generated from simulated data for prototype evaluation and must not be used for any official purpose.
                  </p>
                </div>
              </Panel>
            </>
          ) : (
            <EmptyState
              title={`Generate the ${report.label}`}
              hint="Select filters and click Generate report to build a preview. PDF and CSV export write to the audit trail on dispatch."
              icon={<FileText size={24} />}
              action={<Btn size="sm" variant="navy" onClick={() => setGenerated(true)}>Generate report</Btn>}
            />
          )}
        </div>
      </div>
    </div>
  );
}
