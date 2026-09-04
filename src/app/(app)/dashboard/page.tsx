"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/app-store";
import {
  cctvHealth, complaintAnalytics, computeKpis, monthlyInspectionActivity, recommendedInspections, riskDistribution, stateRollups,
} from "@/lib/analytics";
import type { Dataset, Institute } from "@/lib/types";
import { Badge, Btn, DataTable, DemoBadge, EmptyState, KpiCard, Modal, PageHeader, Panel, ProgressBar, RiskPill, StatusDot, type Column } from "@/components/ui/kit";
import { BarsChart, DonutChart, StackedBars, TrendChart } from "@/components/ui/charts";
import { MapCanvas, DEFAULT_LAYERS } from "@/components/map/MapCanvas";
import { AssignInspectionModal } from "@/components/inspection/AssignInspectionModal";
import { InstituteLink, LastInspectionCell, StateIntelligencePanel } from "@/components/domain/blocks";
import { cn, formatCompact, formatINRFromCrore, formatNumber, relativeTime } from "@/lib/utils";
import {
  Activity, AlertTriangle, BellRing, Building2, Camera, ClipboardCheck, IndianRupee, LayoutGrid, Radio, ShieldAlert,
  Sparkles, TrendingUp, Users, Video,
} from "lucide-react";

export default function CommandCenterPage() {
  const router = useRouter();
  const { data, stateFilter, setAssistantOpen } = useAppStore();
  const [selectedState, setSelectedState] = useState<string | null>(null);
  const [assignTarget, setAssignTarget] = useState<Institute | null>(null);

  const scoped = useMemo<Dataset | null>(() => {
    if (!data) return null;
    if (stateFilter === "ALL") return data;
    const institutes = data.institutes.filter((i) => i.stateCode === stateFilter);
    const ids = new Set(institutes.map((i) => i.id));
    return {
      ...data, institutes,
      cameras: data.cameras.filter((c) => ids.has(c.instituteId)),
      inspections: data.inspections.filter((i) => ids.has(i.instituteId)),
      evidence: data.evidence.filter((e) => ids.has(e.instituteId)),
      alerts: data.alerts.filter((a) => ids.has(a.instituteId)),
      complaints: data.complaints.filter((c) => ids.has(c.instituteId)),
      funds: data.funds.filter((f) => ids.has(f.instituteId)),
      beneficiaries: data.beneficiaries.filter((b) => ids.has(b.instituteId)),
    };
  }, [data, stateFilter]);

  const k = useMemo(() => (scoped ? computeKpis(scoped) : null), [scoped]);
  const rollups = useMemo(() => (data ? stateRollups(data) : []), [data]);
  const recs = useMemo(() => (scoped ? recommendedInspections(scoped, 6) : []), [scoped]);
  const distribution = useMemo(() => (scoped ? riskDistribution(scoped.institutes) : []), [scoped]);
  const activity = useMemo(() => (scoped ? monthlyInspectionActivity(scoped.inspections) : []), [scoped]);
  const cctv = useMemo(() => (scoped ? cctvHealth(scoped.cameras) : null), [scoped]);
  const complaintsAgg = useMemo(() => (scoped ? complaintAnalytics(scoped.complaints) : null), [scoped]);
  const topRisk = useMemo(() => (scoped ? scoped.institutes.slice().sort((a, b) => b.riskScore - a.riskScore).slice(0, 12) : []), [scoped]);
  const liveAlerts = useMemo(() => (scoped ? scoped.alerts.filter((a) => a.status !== "REVIEWED").slice(0, 8) : []), [scoped]);
  const recent = useMemo(() => (scoped ? scoped.inspections.slice().sort((a, b) => b.assignedAt.localeCompare(a.assignedAt)).slice(0, 9) : []), [scoped]);

  const stateRollup = rollups.find((r) => r.code === selectedState) ?? null;
  const scopeName = stateFilter === "ALL" ? "India" : (data?.states.find((s) => s.code === stateFilter)?.name ?? "");

  if (!data || !scoped || !k) return <DashboardSkeleton />;

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", ...(stateFilter === "ALL" ? [] : [scopeName]), "National Command Center"]}
        title="National Command Center"
        subtitle="Real-time monitoring of government-supported institutions across India — reported data verified against independently observed ground reality."
        actions={
          <>
            <DemoBadge />
            <Btn variant="secondary" size="sm" icon={<Sparkles size={12} />} onClick={() => setAssistantOpen(true)}>Ask JAN-DRISHTI AI</Btn>
            <Btn variant="navy" size="sm" icon={<ClipboardCheck size={12} />} onClick={() => router.push("/inspections?new=1")}>Create inspection</Btn>
          </>
        }
        meta={
          <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
            <StatusDot tone="green" label={`AI risk engine operational`} />
            <StatusDot tone="blue" label={`${k.inspectorsOnline} inspectors connected`} pulse />
            <StatusDot tone="red" label={`${k.criticalAlerts} critical alerts unreviewed`} pulse />
            <span className="tabular">Dataset generated {relativeTime(data.generatedAt)}</span>
          </div>
        }
      />

      {/* Row 1 — KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
        <KpiCard label="Total institutes" value={formatNumber(k.totalInstitutes)} tone="navy" icon={<Building2 size={14} />} onClick={() => router.push("/institutes")} hint="NGOs, institutes & centres" />
        <KpiCard label="Beneficiaries" value={formatCompact(k.totalBeneficiaries)} tone="purple" icon={<Users size={14} />} onClick={() => router.push("/beneficiaries")} delta={{ value: `${formatCompact(k.beneficiariesObserved)} observed`, direction: "flat" }} />
        <KpiCard label="Active inspections" value={formatNumber(k.activeInspections)} tone="blue" icon={<ClipboardCheck size={14} />} onClick={() => router.push("/inspections?filter=ACTIVE")} hint="Live field operations" />
        <KpiCard label="Live CCTV feeds" value={formatNumber(k.liveCctvFeeds)} unit={`/ ${formatNumber(k.totalCctvFeeds)}`} tone="blue" icon={<Video size={14} />} onClick={() => router.push("/live-monitoring")} delta={{ value: `${cctv?.offline ?? 0} offline`, direction: "flat" }} />
        <KpiCard label="High-risk institutes" value={formatNumber(k.highRiskInstitutes)} tone="red" icon={<ShieldAlert size={14} />} onClick={() => router.push("/risk?level=CRITICAL")} hint={`${k.criticalInstitutes} critical`} />
        <KpiCard label="Open alerts" value={formatNumber(k.openAlerts)} tone="amber" icon={<BellRing size={14} />} onClick={() => router.push("/alerts")} hint={`${k.criticalAlerts} critical`} />
        <KpiCard label="Inspections overdue" value={formatNumber(k.inspectionsOverdue)} tone="orange" icon={<AlertTriangle size={14} />} onClick={() => router.push("/inspections?filter=OVERDUE")} hint="Beyond 90-day cycle" />
        <KpiCard label="Funds monitored" value={formatINRFromCrore(k.fundsMonitoredCr)} tone="green" icon={<IndianRupee size={14} />} onClick={() => router.push("/funds")} delta={{ value: `${formatINRFromCrore(k.fundsUtilizedCr)} utilised`, direction: "flat" }} />
      </div>

      {/* Row 2 — map + alerts */}
      <div className="grid gap-4 xl:grid-cols-[1.62fr_1fr]">
        <Panel
          title={`National monitoring map — ${scopeName}`}
          subtitle="Institute states, inspector positions, live inspections, risk heatmap, CCTV and alerts"
          actions={
            <>
              <Badge tone="blue">{rollups.length} states &amp; UTs</Badge>
              <Link href="/map" className="text-[11px] font-semibold text-gov-blue-700 hover:underline">Full map workspace →</Link>
            </>
          }
          dense
        >
          <div className="p-2">
            <MapCanvas data={data} rollups={rollups} layers={DEFAULT_LAYERS} onSelectState={setSelectedState} onSelectInstitute={(i) => router.push(`/institutes/${i.id}`)} height={470} />
          </div>
        </Panel>

        <div className="grid gap-4">
          <Panel
            title="Live alerts"
            subtitle="Explainable AI signals requiring officer attention"
            actions={<Link href="/alerts" className="text-[11px] font-semibold text-gov-blue-700 hover:underline">Alert centre →</Link>}
          >
            {liveAlerts.length === 0 ? (
              <EmptyState title="No open alerts in scope" hint="All AI alerts in the selected jurisdiction have been reviewed." icon={<BellRing size={20} />} />
            ) : (
              <ul className="space-y-2">
                {liveAlerts.map((a) => (
                  <li key={a.id} className="rounded-lg border border-slate-200 p-2.5 transition-colors hover:border-slate-300">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-semibold text-slate-800">{a.title}</p>
                        <p className="truncate text-[10.5px] text-slate-500">{a.instituteName} · {a.districtName}, {a.stateName}</p>
                      </div>
                      <Badge tone={a.severity === "CRITICAL" ? "red" : a.severity === "HIGH" ? "orange" : a.severity === "MEDIUM" ? "amber" : "blue"}>{a.severity}</Badge>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">{a.what}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                      <span className="tabular font-bold text-red-700">Risk impact +{a.riskImpact}</span>
                      <span>Evidence: {a.evidenceRef}</span>
                      <Link href={`/institutes/${a.instituteId}`} className="ml-auto font-semibold text-gov-blue-700 hover:underline">Review →</Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Ground-truth snapshot" subtitle="National consistency between reported and observed data">
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { label: "Avg ground truth", value: `${k.avgGroundTruth}`, sub: "/100" },
                { label: "Avg outcome", value: `${k.avgOutcome}`, sub: "/100" },
                { label: "Attendance flags", value: `${k.attendanceMismatch}`, sub: "institutes" },
              ].map((m) => (
                <div key={m.label} className="rounded border border-slate-200 bg-slate-50/70 p-2.5">
                  <p className="eyebrow">{m.label}</p>
                  <p className="tabular mt-1 text-[20px] font-semibold leading-none text-slate-900">{m.value}</p>
                  <p className="text-[10px] text-slate-400">{m.sub}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-2">
              <ProgressBar label="Reported vs observed beneficiary reach" value={Math.round((k.beneficiariesObserved / Math.max(1, k.totalBeneficiaries)) * 100)} tone="purple" />
              <ProgressBar label="CCTV observation coverage" value={Math.round((k.liveCctvFeeds / Math.max(1, k.totalCctvFeeds)) * 100)} tone="blue" />
              <ProgressBar label="Institutes in high/critical risk band" value={Math.round((k.highRiskInstitutes / Math.max(1, k.totalInstitutes)) * 100)} invert />
            </div>
            <p className="mt-2.5 text-[10.5px] leading-relaxed text-slate-500">
              Indicators are decision-support signals derived from simulated data. Field verification is required before any administrative action.
            </p>
          </Panel>
        </div>
      </div>

      {/* Row 3 — charts */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Risk distribution" subtitle="Institutes by AI risk band" actions={<Badge tone="navy">{scoped.institutes.length}</Badge>}>
          <DonutChart
            data={distribution.map((d) => ({ name: d.label, value: d.count, color: d.color }))}
            centerValue={k.highRiskInstitutes}
            centerLabel="high risk"
            height={224}
          />
        </Panel>
        <Panel title="Inspection activity" subtitle="Monthly completion vs active and assignment mode" actions={<Link href="/inspections" className="text-[11px] font-semibold text-gov-blue-700 hover:underline">Open →</Link>}>
          <StackedBars data={activity.map((a) => ({ name: a.label, "AI priority": a.ai, Random: a.random }))} keys={["AI priority", "Random"]} colors={["#1D4ED8", "#94A3B8"]} height={214} />
          <div className="mt-2 flex items-center justify-between text-[10.5px] text-slate-500">
            <span>Completion rate <strong className="tabular text-slate-800">{Math.round((activity.reduce((s, a) => s + a.completed, 0) / Math.max(1, activity.reduce((s, a) => s + a.completed + a.active, 0))) * 100)}%</strong></span>
            <span>Randomised share <strong className="tabular text-slate-800">{Math.round((activity.reduce((s, a) => s + a.random, 0) / Math.max(1, activity.reduce((s, a) => s + a.random + a.ai, 0))) * 100)}%</strong></span>
          </div>
        </Panel>
        <Panel title="CCTV & AI vision health" subtitle="Stream availability and anomaly detection" actions={<Link href="/live-monitoring" className="text-[11px] font-semibold text-gov-blue-700 hover:underline">Live monitoring →</Link>}>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: "Streams live", value: cctv?.online ?? 0, tone: "text-emerald-700" },
              { label: "Offline", value: cctv?.offline ?? 0, tone: "text-red-700" },
              { label: "AI vision active", value: cctv?.aiActive ?? 0, tone: "text-sky-700" },
              { label: "Attendance mismatch", value: cctv?.mismatches ?? 0, tone: "text-amber-700" },
            ].map((m) => (
              <div key={m.label} className="rounded border border-slate-200 p-2">
                <p className="eyebrow">{m.label}</p>
                <p className={cn("tabular text-[17px] font-semibold", m.tone)}>{m.value}</p>
              </div>
            ))}
          </div>
          <div className="mt-2.5">
            <TrendChart data={activity.map((a) => ({ name: a.label, Inspections: a.completed }))} keys={["Inspections"]} colors={["#0EA5E9"]} height={128} area />
          </div>
          <p className="mt-1.5 text-[10.5px] text-slate-500">Avg stream uptime {cctv?.avgUptime}% · {cctv?.empty ?? 0} empty-room flags · {cctv?.overcapacity ?? 0} crowding flags</p>
        </Panel>
      </div>

      {/* Row 4 — AI recommended inspections */}
      <Panel
        title="AI Recommended Inspections — predictive inspection engine"
        subtitle="Ranked by weighted risk indicators, complaint trajectory and inspection recency"
        actions={<><Badge tone="purple">Predictive</Badge><Link href="/risk" className="text-[11px] font-semibold text-gov-blue-700 hover:underline">Full ranking →</Link></>}
      >
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {recs.map((r) => (
            <div key={r.institute.id} className="card card-hover flex flex-col p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <InstituteLink id={r.institute.id} name={r.institute.name} />
                  <p className="truncate text-[10.5px] text-slate-500">{r.institute.id} · {r.institute.districtName}, {r.institute.stateName}</p>
                </div>
                <RiskPill score={r.institute.riskScore} level={r.institute.riskLevel} />
              </div>

              <div className="mt-2.5 rounded border border-slate-200 bg-slate-50/70 p-2">
                <p className="eyebrow">Why this institute?</p>
                <ul className="mt-1 space-y-1">
                  {r.reasons.slice(0, 4).map((reason) => (
                    <li key={reason.label} className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate text-slate-600">{reason.label}</span>
                      <Badge tone={reason.severity === "HIGH" ? "red" : reason.severity === "MEDIUM" ? "amber" : "neutral"}>{reason.severity}</Badge>
                    </li>
                  ))}
                  {r.reasons.length === 0 && <li className="text-[11px] text-slate-500">No dominant indicators — routine cycle.</li>}
                </ul>
              </div>

              <p className="mt-2 text-[11px] text-slate-600">
                <span className="eyebrow">Recommendation</span>
                <span className="ml-1.5 font-bold text-gov-navy-900">{r.recommendation.replace(/_/g, " ")}</span>
              </p>

              <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5">
                <Btn size="xs" variant="navy" onClick={() => setAssignTarget(r.institute)}>Assign inspection</Btn>
                <Link href={`/institutes/${r.institute.id}#evidence`}><Btn size="xs" variant="secondary">Evidence</Btn></Link>
                <Link href={`/live-monitoring?institute=${r.institute.id}`}><Btn size="xs" variant="secondary">CCTV</Btn></Link>
                <Link href={`/institutes/${r.institute.id}#inspections`}><Btn size="xs" variant="ghost">History</Btn></Link>
              </div>
            </div>
          ))}
          {recs.length === 0 && <EmptyState title="No recommendations in scope" hint="All high-risk institutions already have an active inspection assigned." />}
        </div>
      </Panel>

      {/* Row 5 — top high-risk institutes */}
      <Panel title="Top institutes requiring attention" subtitle="Ranked by AI risk score with ground-truth score and dominant indicator" actions={<Link href="/risk" className="text-[11px] font-semibold text-gov-blue-700 hover:underline">Risk intelligence →</Link>} dense>
        <DataTable
          rows={topRisk}
          maxHeight={360}
          onRowClick={(row) => router.push(`/institutes/${row.id}`)}
          columns={[
            { key: "rank", header: "#", render: (row) => <span className="tabular font-bold text-slate-400">{topRisk.indexOf(row) + 1}</span>, sortValue: (row) => row.riskScore, width: "38px" },
            { key: "institute", header: "Institute", render: (row) => (
              <div className="min-w-0">
                <InstituteLink id={row.id} name={row.name} />
                <p className="truncate text-[10.5px] text-slate-500">{row.id} · {row.districtName}</p>
              </div>
            ), sortValue: (row) => row.name },
            { key: "state", header: "State", render: (row) => row.stateName, sortValue: (row) => row.stateName },
            { key: "risk", header: "Risk", render: (row) => <RiskPill score={row.riskScore} level={row.riskLevel} />, sortValue: (row) => row.riskScore },
            { key: "gt", header: "Ground truth", render: (row) => <span className={cn("tabular font-semibold", row.groundTruthScore < 50 ? "text-red-700" : row.groundTruthScore < 70 ? "text-amber-700" : "text-emerald-700")}>{row.groundTruthScore}</span>, sortValue: (row) => row.groundTruthScore },
            { key: "factor", header: "Main risk factor", render: (row) => row.mainRiskFactor },
            { key: "last", header: "Last inspection", render: (row) => <LastInspectionCell days={row.lastInspectionDaysAgo} />, sortValue: (row) => row.lastInspectionDaysAgo },
            { key: "action", header: "Recommended action", render: (row) => <Badge tone={row.recommendedAction === "SURPRISE_INSPECTION" ? "red" : row.recommendedAction === "PRIORITY_INSPECTION" ? "orange" : "blue"}>{row.recommendedAction.replace(/_/g, " ")}</Badge> },
            { key: "cta", header: "", render: (row) => <Btn size="xs" variant="secondary" onClick={() => setAssignTarget(row)}>Assign</Btn>, width: "80px" },
          ] as Column<Institute>[]}
        />
      </Panel>

      {/* Row 6 & 7 */}
      <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        <Panel title="State performance" subtitle="Jurisdiction-level oversight across institutes, risk, CCTV and funds" actions={<Badge tone="navy">{rollups.length} states &amp; UTs</Badge>} dense>
          <div className="max-h-[380px] overflow-auto">
            <table className="gov-table">
              <thead>
                <tr><th>State / UT</th><th>Institutes</th><th>High risk</th><th>Active insp.</th><th>Overdue</th><th>CCTV</th><th>Beneficiaries</th><th>Funds</th><th>Avg GT</th><th /></tr>
              </thead>
              <tbody>
                {rollups.slice(0, 14).map((r) => (
                  <tr key={r.code} className="cursor-pointer" onClick={() => setSelectedState(r.code)}>
                    <td className="font-semibold text-slate-800">{r.name}</td>
                    <td className="tabular">{r.institutes}</td>
                    <td className="tabular font-semibold text-red-700">{r.highRisk}</td>
                    <td className="tabular text-blue-700">{r.activeInspections}</td>
                    <td className="tabular text-orange-700">{r.overdue}</td>
                    <td className="tabular">{r.cctvOnline}/{r.cctvTotal}</td>
                    <td className="tabular">{formatCompact(r.beneficiaries)}</td>
                    <td className="tabular">{formatINRFromCrore(r.fundsCr)}</td>
                    <td className="tabular font-semibold">{r.avgGroundTruth}</td>
                    <td><span className="text-[11px] font-semibold text-gov-blue-700">View →</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="grid gap-4">
          <Panel title="Complaint trajectory" subtitle="Volume trend and hotspot concentration" actions={<Link href="/complaints" className="text-[11px] font-semibold text-gov-blue-700 hover:underline">Open →</Link>}>
            <BarsChart data={(complaintsAgg?.trend ?? []).map((t) => ({ name: t.label, value: t.count }))} color="#DC2626" height={150} />
            <div className="mt-2 grid grid-cols-3 gap-2 text-center">
              {[
                ["Total", complaintsAgg?.total ?? 0],
                ["Open", complaintsAgg?.open ?? 0],
                ["Avg resolution", `${complaintsAgg?.avgResolutionDays ?? 0} d`],
              ].map(([l, v]) => (
                <div key={String(l)} className="rounded border border-slate-200 py-1.5">
                  <p className="eyebrow">{String(l)}</p>
                  <p className="tabular text-[15px] font-semibold text-slate-900">{String(v)}</p>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Recent inspection timeline" subtitle="Assignments, submissions and live operations" actions={<Link href="/inspections" className="text-[11px] font-semibold text-gov-blue-700 hover:underline">All →</Link>}>
            <ol className="relative space-y-0">
              {recent.map((i) => {
                const live = ["ASSIGNED", "EN_ROUTE", "ARRIVED", "GEOFENCE_VERIFIED", "INSPECTION_ACTIVE", "EVIDENCE_CAPTURE"].includes(i.status);
                return (
                  <li key={i.id} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span className={cn("mt-1 h-2.5 w-2.5 rounded-full", live ? "bg-blue-600" : i.status === "CLOSED" ? "bg-slate-300" : "bg-emerald-500")} />
                      <span className="h-full w-[1.5px] flex-1 bg-slate-200" />
                    </div>
                    <div className="min-w-0 pb-3">
                      <p className="truncate text-[11.5px] font-semibold text-slate-800">{i.instituteName}</p>
                      <p className="truncate text-[10.5px] text-slate-500">
                        {i.id} · {i.inspectorName} · {i.mode.replace("_", " ")} · {i.status.replace(/_/g, " ")}
                      </p>
                      <p className="text-[10px] text-slate-400">{relativeTime(i.assignedAt, new Date("2026-02-18T10:30:00Z").getTime())}{i.evidenceCount ? ` · ${i.evidenceCount} evidence items` : ""}</p>
                    </div>
                    <Link href={`/inspections/${i.id}`} className="ml-auto self-center text-[11px] font-semibold text-gov-blue-700 hover:underline">Open</Link>
                  </li>
                );
              })}
            </ol>
          </Panel>
        </div>
      </div>

      {/* Row: operational rails */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: LayoutGrid, title: "Institutes & digital twins", text: `${scoped.institutes.length} profiles with live CCTV, evidence, funds and risk registers`, href: "/institutes" },
          { icon: Camera, title: "AI CCTV vision", text: `${cctv?.aiActive ?? 0} streams with person detection, occupancy and zone analytics`, href: "/live-monitoring" },
          { icon: Radio, title: "Inspector operations", text: `${k.activeInspections} live inspections · ${k.inspectorsOnline} inspectors connected`, href: "/inspectors" },
          { icon: TrendingUp, title: "Funds → outcomes", text: `${formatINRFromCrore(k.fundsMonitoredCr)} monitored with outcome scoring`, href: "/funds" },
        ].map((tile) => (
          <Link key={tile.title} href={tile.href} className="card card-hover flex items-start gap-3 p-3">
            <span className="grid h-9 w-9 flex-none place-items-center rounded bg-gov-navy-900 text-white"><tile.icon size={16} /></span>
            <span className="min-w-0">
              <span className="block text-[12.5px] font-semibold text-slate-800">{tile.title}</span>
              <span className="block text-[11px] leading-relaxed text-slate-500">{tile.text}</span>
            </span>
            <Activity size={14} className="ml-auto mt-1 flex-none text-slate-300" />
          </Link>
        ))}
      </div>

      {stateRollup && (
        <Modal open onClose={() => setSelectedState(null)} title={`${stateRollup.name} — State Intelligence`} subtitle={`${stateRollup.institutes} institutes · ${stateRollup.activeInspections} active inspections · ${stateRollup.highRisk} high risk`}>
          <StateIntelligencePanel rollup={stateRollup} onClose={() => setSelectedState(null)} />
        </Modal>
      )}
      <AssignInspectionModal open={!!assignTarget} onClose={() => setAssignTarget(null)} institute={assignTarget} />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <div className="skeleton h-16 w-2/3" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
        {Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-[86px]" />)}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.62fr_1fr]">
        <div className="skeleton h-[480px]" />
        <div className="skeleton h-[480px]" />
      </div>
    </div>
  );
}
