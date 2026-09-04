"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/app-store";
import { recommendedInspections, riskDistribution } from "@/lib/analytics";
import type { Institute } from "@/lib/types";
import { AiNotice, Badge, Btn, DataTable, DemoBadge, KpiCard, PageHeader, Panel, ProgressBar, RadialScore, RiskPill, Select, type Column } from "@/components/ui/kit";
import { BarsChart, DonutChart } from "@/components/ui/charts";
import { AssignInspectionModal, StartSurpriseButton } from "@/components/inspection/AssignInspectionModal";
import { InstituteLink, LastInspectionCell } from "@/components/domain/blocks";
import { cn } from "@/lib/utils";
import { ShieldAlert, Sparkles } from "lucide-react";

export default function RiskIntelligencePage() {
  const router = useRouter();
  const { data } = useAppStore();
  const [state, setState] = useState("ALL");
  const [risk, setRisk] = useState("ALL");
  const [fundMin, setFundMin] = useState("0");
  const [cctv, setCctv] = useState("ALL");
  const [search, setSearch] = useState("");
  const [assignTarget, setAssignTarget] = useState<Institute | null>(null);

  const rows = useMemo(() => (data?.institutes ?? []).filter((i) => {
    if (state !== "ALL" && i.stateCode !== state) return false;
    if (risk !== "ALL" && i.riskLevel !== risk) return false;
    if (i.fundAllocatedLakh < Number(fundMin)) return false;
    if (cctv === "OFFLINE" && i.cctvOnline === i.cctvCameras) return false;
    if (search && !`${i.name} ${i.districtName} ${i.mainRiskFactor}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }).sort((a, b) => b.riskScore - a.riskScore), [data, state, risk, fundMin, cctv, search]);

  const distribution = useMemo(() => riskDistribution(rows), [rows]);
  const recs = useMemo(() => (data ? recommendedInspections({ ...data, institutes: rows }, 8) : []), [data, rows]);
  const factorFreq = useMemo(() => {
    const map = new Map<string, number>();
    rows.forEach((i) => map.set(i.mainRiskFactor, (map.get(i.mainRiskFactor) ?? 0) + 1));
    return [...map.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 7);
  }, [rows]);

  if (!data) return <div className="skeleton h-[70vh]" />;

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", "Risk Intelligence"]}
        title="AI Risk Intelligence"
        subtitle="Weighted, explainable risk scoring across every institution — attendance deviation, evidence integrity, CCTV reliability, compliance, feedback and financial consistency."
        actions={<><DemoBadge /><Badge tone="purple">Explainable scoring</Badge></>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard label="Institutes scored" value={rows.length} tone="navy" icon={<ShieldAlert size={14} />} interactive={false} />
        <KpiCard label="Critical (81-100)" value={rows.filter((i) => i.riskScore > 80).length} tone="red" onClick={() => setRisk("CRITICAL")} />
        <KpiCard label="High (61-80)" value={rows.filter((i) => i.riskScore > 60 && i.riskScore <= 80).length} tone="orange" onClick={() => setRisk("HIGH")} />
        <KpiCard label="Moderate (31-60)" value={rows.filter((i) => i.riskScore > 30 && i.riskScore <= 60).length} tone="amber" onClick={() => setRisk("MODERATE")} />
        <KpiCard label="Low (0-30)" value={rows.filter((i) => i.riskScore <= 30).length} tone="green" onClick={() => setRisk("LOW")} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Risk distribution" subtitle="Score band composition in current scope">
          <DonutChart data={distribution.map((d) => ({ name: d.label, value: d.count, color: d.color }))} centerValue={rows.filter((i) => i.riskScore > 60).length} centerLabel="high + critical" height={220} />
        </Panel>
        <Panel title="Dominant risk factors" subtitle="Most frequent primary indicator">
          <BarsChart data={factorFreq} horizontal color="#DC2626" height={220} />
        </Panel>
        <Panel title="Scoring methodology" subtitle="Transparent, auditable, rule-based">
          <div className="space-y-2">
            <p className="text-[11.5px] leading-relaxed text-slate-600">
              Each indicator contributes weighted risk points. The composite score determines the band and the recommended action.
            </p>
            <ul className="space-y-1.5">
              {[
                ["Attendance mismatch", "+14 to +18"],
                ["CCTV downtime", "+8 to +12"],
                ["Complaint increase", "+6 to +9"],
                ["Inspection overdue", "+4 to +8"],
                ["Registration validity", "+10"],
                ["Fund utilisation anomaly", "+6"],
                ["Operational inactivity", "+6 to +9"],
              ].map(([f, p]) => (
                <li key={f} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-600">{f}</span>
                  <span className="tabular font-bold text-red-700">{p}</span>
                </li>
              ))}
            </ul>
            <AiNotice>
              Risk scores are prioritisation indicators for government review. They are not findings of fraud and must be verified
              through field inspection and due process before any administrative action.
            </AiNotice>
          </div>
        </Panel>
      </div>

      <Panel title="Predictive inspection engine" subtitle="AI-recommended inspections with reasoning" actions={<Badge tone="purple">Top {recs.length}</Badge>}>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {recs.map((r) => (
            <div key={r.institute.id} className="card card-hover p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <InstituteLink id={r.institute.id} name={r.institute.name} />
                  <p className="truncate text-[10.5px] text-slate-500">{r.institute.districtName}, {r.institute.stateName}</p>
                </div>
                <RadialScore value={r.institute.riskScore} size={58} tone="red" thickness={6} />
              </div>
              <div className="mt-2 space-y-1">
                {r.reasons.slice(0, 4).map((reason) => (
                  <div key={reason.label} className="flex items-center justify-between gap-2 text-[10.5px]">
                    <span className="truncate text-slate-600">{reason.label}</span>
                    <Badge tone={reason.severity === "HIGH" ? "red" : reason.severity === "MEDIUM" ? "amber" : "neutral"}>{reason.severity}</Badge>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[11px] font-bold text-gov-navy-900">{r.recommendation.replace(/_/g, " ")}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Btn size="xs" variant="navy" onClick={() => setAssignTarget(r.institute)}>ASSIGN</Btn>
                <Btn size="xs" variant="secondary" onClick={() => router.push(`/institutes/${r.institute.id}#evidence`)}>Evidence</Btn>
                <Btn size="xs" variant="secondary" onClick={() => router.push(`/live-monitoring?institute=${r.institute.id}`)}>CCTV</Btn>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel
        title="Top institutes requiring attention"
        subtitle="Ranked register with dominant indicator and recommended action"
        dense
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" className="w-40 rounded border border-slate-200 px-2 py-1 text-[11.5px]" aria-label="Search risk register" />
            <Select label="State" value={state} onChange={setState} options={[{ value: "ALL", label: "All states" }, ...data.states.map((s) => ({ value: s.code, label: s.name }))]} />
            <Select label="Band" value={risk} onChange={setRisk} options={[{ value: "ALL", label: "All bands" }, { value: "CRITICAL", label: "Critical" }, { value: "HIGH", label: "High" }, { value: "MODERATE", label: "Moderate" }, { value: "LOW", label: "Low" }]} />
            <Select label="Funds ≥" value={fundMin} onChange={setFundMin} options={[{ value: "0", label: "Any" }, { value: "50", label: "₹50 L" }, { value: "100", label: "₹1 Cr" }, { value: "200", label: "₹2 Cr" }]} />
            <Select label="CCTV" value={cctv} onChange={setCctv} options={[{ value: "ALL", label: "Any" }, { value: "OFFLINE", label: "Has offline" }]} />
          </div>
        }
      >
        <DataTable
          rows={rows.slice(0, 120)}
          maxHeight={560}
          onRowClick={(r) => router.push(`/institutes/${r.id}`)}
          columns={[
            { key: "rank", header: "Rank", width: "52px", render: (r) => <span className="tabular font-bold text-slate-400">{rows.indexOf(r) + 1}</span>, sortValue: (r) => r.riskScore },
            { key: "inst", header: "Institute", render: (r) => (
              <div className="min-w-0">
                <InstituteLink id={r.id} name={r.name} />
                <p className="truncate text-[10.5px] text-slate-500">{r.districtName}, {r.stateName}</p>
              </div>
            ) },
            { key: "risk", header: "Risk score", render: (r) => <div className="w-28"><RiskPill score={r.riskScore} level={r.riskLevel} /><div className="mt-1"><ProgressBar value={r.riskScore} invert height={4} /></div></div>, sortValue: (r) => r.riskScore },
            { key: "gt", header: "Ground truth", render: (r) => <span className={cn("tabular font-semibold", r.groundTruthScore < 50 ? "text-red-700" : r.groundTruthScore < 70 ? "text-amber-700" : "text-emerald-700")}>{r.groundTruthScore}</span>, sortValue: (r) => r.groundTruthScore },
            { key: "factor", header: "Main risk factor", render: (r) => r.mainRiskFactor },
            { key: "factors", header: "Indicators", render: (r) => <span className="tabular">{r.riskFactors.length}</span>, sortValue: (r) => r.riskFactors.length },
            { key: "last", header: "Last inspection", render: (r) => <LastInspectionCell days={r.lastInspectionDaysAgo} />, sortValue: (r) => r.lastInspectionDaysAgo },
            { key: "action", header: "Recommended action", render: (r) => <Badge tone={r.recommendedAction === "SURPRISE_INSPECTION" ? "red" : r.recommendedAction === "PRIORITY_INSPECTION" ? "orange" : "blue"}>{r.recommendedAction.replace(/_/g, " ")}</Badge> },
            { key: "cta", header: "", width: "150px", render: (r) => (
              <div className="flex gap-1.5">
                <Btn size="xs" variant="secondary" onClick={() => setAssignTarget(r)}>Assign</Btn>
                <StartSurpriseButton instituteId={r.id} label="Surprise" size="xs" />
              </div>
            ) },
          ] as Column<Institute>[]}
        />
      </Panel>

      <AssignInspectionModal open={!!assignTarget} onClose={() => setAssignTarget(null)} institute={assignTarget} />
    </div>
  );
}
