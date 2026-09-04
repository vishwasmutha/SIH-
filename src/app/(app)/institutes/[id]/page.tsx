"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAppStore } from "@/store/app-store";
import { AiNotice, Badge, Btn, DataTable, DemoBadge, EmptyState, KeyValue, PageHeader, Panel, ProgressBar, RadialScore, RiskPill, StatusDot, Tabs } from "@/components/ui/kit";
import { BarsChart, TrendChart } from "@/components/ui/charts";
import { AiSummaryCard, CrossSourcePanel, EvidenceChain, GroundTruthCard, InstituteLink, InspectionStatusBadge, RiskBreakdownPanel } from "@/components/domain/blocks";
import { AssignInspectionModal, StartSurpriseButton } from "@/components/inspection/AssignInspectionModal";
import { SimulatedCctv } from "@/components/cctv/SimulatedCctv";
import { CctvLiveModal } from "@/app/(app)/live-monitoring/page";
import { cn, formatDateTime, formatINR, formatNumber, relativeDays, relativeTime } from "@/lib/utils";
import { Camera, ClipboardCheck, FileText, Fingerprint, IndianRupee, MapPin, Phone, Radio, ShieldAlert, Users } from "lucide-react";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "cctv", label: "Live CCTV" },
  { key: "inspections", label: "Inspections" },
  { key: "beneficiaries", label: "Beneficiaries" },
  { key: "attendance", label: "Attendance" },
  { key: "funds", label: "Funds" },
  { key: "projects", label: "Projects" },
  { key: "complaints", label: "Complaints" },
  { key: "evidence", label: "Evidence" },
  { key: "risk", label: "Risk Analysis" },
  { key: "timeline", label: "Timeline" },
  { key: "audit", label: "Audit History" },
];

export default function InstituteDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id ?? "";
  const { data, setAssistantOpen } = useAppStore();
  const [tab, setTab] = useState("overview");
  const [assignOpen, setAssignOpen] = useState(false);
  const [cameraId, setCameraId] = useState<string | null>(null);

  const institute = data?.institutes.find((i) => i.id === id);
  const cameras = useMemo(() => (data?.cameras ?? []).filter((c) => c.instituteId === id), [data, id]);
  const inspections = useMemo(() => (data?.inspections ?? []).filter((i) => i.instituteId === id).sort((a, b) => b.assignedAt.localeCompare(a.assignedAt)), [data, id]);
  const evidence = useMemo(() => (data?.evidence ?? []).filter((e) => e.instituteId === id), [data, id]);
  const alerts = useMemo(() => (data?.alerts ?? []).filter((a) => a.instituteId === id), [data, id]);
  const complaints = useMemo(() => (data?.complaints ?? []).filter((c) => c.instituteId === id), [data, id]);
  const fund = data?.funds.find((f) => f.instituteId === id);
  const beneficiary = data?.beneficiaries.find((b) => b.instituteId === id);
  const audit = useMemo(() => (data?.auditEvents ?? []).filter((a) => a.entityId === id), [data, id]);

  if (!data || !institute) {
    return <EmptyState title="Institute not found" hint="The requested institute is not present in the demonstration dataset." action={<Link href="/institutes"><Btn size="sm">Back to institute register</Btn></Link>} />;
  }

  const activeInspection = inspections.find((i) => ["ASSIGNED", "EN_ROUTE", "ARRIVED", "GEOFENCE_VERIFIED", "INSPECTION_ACTIVE", "EVIDENCE_CAPTURE"].includes(i.status));

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", institute.stateName, institute.districtName, institute.name]}
        title={institute.name}
        subtitle={`${institute.type} · ${institute.scheme} · Est. ${institute.establishedYear} · Registration ${institute.registrationNo}${institute.registrationValid ? "" : " (renewal pending)"}`}
        actions={
          <>
            <DemoBadge />
            <Btn variant="secondary" size="sm" icon={<Camera size={12} />} onClick={() => setTab("cctv")}>CCTV</Btn>
            <Btn variant="secondary" size="sm" icon={<Radio size={12} />} onClick={() => setAssistantOpen(true)}>Ask AI</Btn>
            <Btn variant="navy" size="sm" icon={<ClipboardCheck size={12} />} onClick={() => setAssignOpen(true)}>Assign inspection</Btn>
            <StartSurpriseButton instituteId={institute.id} size="sm" />
          </>
        }
        meta={
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge tone={institute.status === "ACTIVE" ? "green" : "amber"}>{institute.status.replace(/_/g, " ")}</Badge>
            <RiskPill score={institute.riskScore} level={institute.riskLevel} />
            <Badge tone="blue">Ground truth {institute.groundTruthScore}/100</Badge>
            <Badge tone="purple">Outcome {institute.outcomeScore}/100</Badge>
            <Badge tone={cameras.every((c) => c.online) && cameras.length ? "green" : "red"}>CCTV {cameras.filter((c) => c.online).length}/{cameras.length} online</Badge>
            {activeInspection && <Badge tone="navy">● Inspection live · {activeInspection.status.replace(/_/g, " ")}</Badge>}
          </div>
        }
      />

      {/* identity strip */}
      <div className="grid gap-4 xl:grid-cols-[1fr_1fr_1fr]">
        <Panel title="Institute identity" subtitle="Registration and jurisdiction">
          <KeyValue cols={2} items={[
            { label: "Institute ID", value: institute.id },
            { label: "Type", value: institute.type },
            { label: "Scheme", value: institute.scheme },
            { label: "Registration", value: institute.registrationNo, hint: institute.registrationValid ? "Valid" : "Renewal pending" },
            { label: "District", value: institute.districtName },
            { label: "State", value: institute.stateName },
            { label: "Sanctioned capacity", value: formatNumber(institute.capacity) },
            { label: "Established", value: String(institute.establishedYear) },
          ]} />
        </Panel>
        <Panel title="Operational status" subtitle="Reported vs observed">
          <KeyValue cols={2} items={[
            { label: "Beneficiaries claimed", value: formatNumber(institute.beneficiariesClaimed) },
            { label: "Beneficiaries observed", value: formatNumber(institute.beneficiariesObserved) },
            { label: "Staff strength", value: formatNumber(institute.staffStrength) },
            { label: "Staff attendance", value: `${institute.staffAttendancePct}%` },
            { label: "CCTV uptime (30d)", value: `${institute.cctvUptimePct}%` },
            { label: "Inspections completed", value: String(institute.inspectionsDone) },
            { label: "Complaints", value: `${institute.complaintCount} (${institute.complaintTrendPct > 0 ? "+" : ""}${institute.complaintTrendPct}%)` },
            { label: "Evidence integrity", value: `${institute.evidenceIntegrityScore}%` },
          ]} />
        </Panel>
        <Panel title="Inspection cycle" subtitle="Scheduling and compliance">
          <div className="flex items-center justify-between gap-3">
            <RadialScore value={institute.riskScore} size={96} label="Risk score" tone="red" />
            <RadialScore value={institute.groundTruthScore} size={96} label="Ground truth" />
            <RadialScore value={institute.outcomeScore} size={96} label="Outcome" tone="blue" />
          </div>
          <div className="mt-3 space-y-1.5">
            <KeyValue cols={1} items={[
              { label: "Last inspection", value: relativeDays(institute.lastInspectionDaysAgo), hint: institute.lastInspectionDaysAgo > 90 ? `Overdue by ${institute.lastInspectionDaysAgo - 90} days` : "Within cycle" },
              { label: "Next scheduled inspection", value: institute.nextInspectionInDays ? `in ${institute.nextInspectionInDays} days` : "Not disclosed to institute", hint: "Surprise window active" },
              { label: "Location", value: `${institute.lat.toFixed(3)}, ${institute.lng.toFixed(3)}`, hint: "Geo-fence reference point" },
            ]} />
          </div>
        </Panel>
      </div>

      <div className="card">
        <Tabs tabs={TABS.map((t) => ({ ...t, badge: t.key === "inspections" ? inspections.length : t.key === "evidence" ? evidence.length : t.key === "complaints" ? complaints.length : t.key === "cctv" ? cameras.length : undefined }))} active={tab} onChange={setTab} />
        <div className="p-4">
          {tab === "overview" && (
            <div className="space-y-4">
              <AiSummaryCard institute={institute} />
              <GroundTruthCard institute={institute} />
              <CrossSourcePanel institute={institute} />
              <div className="grid gap-4 lg:grid-cols-2">
                <Panel title="Outcome intelligence" subtitle="Activity completed versus outcome achieved">
                  <BarsChart data={institute.outcomeBreakdown.map((o) => ({ name: o.label, value: o.score }))} height={210} />
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                    Overall outcome score <strong className="tabular text-slate-800">{institute.outcomeScore}/100</strong> — movement from
                    activity monitoring to outcome measurement, weighted across delivery, reach, attendance, feedback and compliance.
                  </p>
                </Panel>
                <Panel title="Active AI alerts" subtitle={`${alerts.filter((a) => a.status !== "REVIEWED").length} open indicators`}>
                  {alerts.length === 0 ? <EmptyState compact title="No open alerts" hint="No AI indicators are currently open for this institute." /> : (
                    <ul className="space-y-2">
                      {alerts.slice(0, 5).map((a) => (
                        <li key={a.id} className="rounded border border-slate-200 p-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-[11.5px] font-semibold text-slate-800">{a.title}</p>
                            <Badge tone={a.severity === "CRITICAL" ? "red" : a.severity === "HIGH" ? "orange" : "amber"}>{a.severity}</Badge>
                          </div>
                          <p className="mt-0.5 text-[10.5px] leading-relaxed text-slate-500">{a.what}</p>
                          <p className="mt-1 text-[10px] text-slate-400">Recommended: {a.recommendedAction} · risk +{a.riskImpact}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>
              </div>
            </div>
          )}

          {tab === "cctv" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-3">
                  <StatusDot tone="green" label={`${cameras.filter((c) => c.online).length} live`} pulse />
                  <StatusDot tone="red" label={`${cameras.filter((c) => !c.online).length} offline`} />
                  <StatusDot tone="blue" label={`AI headcount ${cameras.reduce((s, c) => s + c.headcount, 0)}`} />
                  <StatusDot tone="amber" label="Simulated feeds" />
                </div>
                <Link href={`/live-monitoring?institute=${institute.id}`}><Btn size="xs" variant="secondary">Open in live monitoring</Btn></Link>
              </div>
              {cameras.length === 0 ? <EmptyState title="No CCTV connection registered" hint="This institute has no camera registered with the stream gateway. Installation may be pending under the scheme's monitoring condition." icon={<Camera size={22} />} /> : (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {cameras.map((c) => (
                    <div key={c.id} className="card overflow-hidden">
                      <SimulatedCctv camera={c} height={168} />
                      <div className="p-2.5">
                        <div className="flex items-center justify-between">
                          <p className="text-[11.5px] font-semibold text-slate-800">{c.label} · {c.zone.replace(/_/g, " ")}</p>
                          {c.online ? <Badge tone="green">● LIVE</Badge> : <Badge tone="red">OFFLINE</Badge>}
                        </div>
                        <div className="mt-1.5 grid grid-cols-3 gap-1 text-center text-[10px]">
                          <span className="rounded bg-slate-50 py-1"><span className="block text-[9px] uppercase text-slate-400">AI count</span><strong className="tabular">{c.headcount}</strong></span>
                          <span className="rounded bg-slate-50 py-1"><span className="block text-[9px] uppercase text-slate-400">Claimed</span><strong className="tabular">{c.reportedAttendance}</strong></span>
                          <span className="rounded bg-slate-50 py-1"><span className="block text-[9px] uppercase text-slate-400">Capacity</span><strong className="tabular">{c.capacity}</strong></span>
                        </div>
                        <Btn size="xs" variant="secondary" className="mt-2 w-full" onClick={() => setCameraId(c.id)}>OPEN LIVE VIEW</Btn>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "inspections" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Btn size="sm" variant="navy" onClick={() => setAssignOpen(true)}>Create inspection</Btn>
                <StartSurpriseButton instituteId={institute.id} />
                <span className="text-[11px] text-slate-500">{inspections.length} inspections on record · {inspections.filter((i) => i.mode === "RANDOM").length} randomised · {inspections.filter((i) => i.mode === "AI_PRIORITY").length} AI priority</span>
              </div>
              {inspections.length === 0 ? <EmptyState title="No inspections recorded" hint="Assign an inspection to begin field verification for this institute." icon={<ClipboardCheck size={22} />} /> : (
                <DataTable
                  rows={inspections}
                  maxHeight={480}
                  onRowClick={(r) => router.push(`/inspections/${r.id}`)}
                  columns={[
                    { key: "id", header: "Inspection", render: (r) => <Link href={`/inspections/${r.id}`} className="font-semibold text-gov-navy-900 hover:underline">{r.id}</Link> },
                    { key: "insp", header: "Inspector", render: (r) => r.inspectorName },
                    { key: "mode", header: "Mode", render: (r) => <Badge tone="neutral">{r.mode.replace("_", " ")}</Badge> },
                    { key: "status", header: "Status", render: (r) => <InspectionStatusBadge status={r.status} /> },
                    { key: "date", header: "Assigned", render: (r) => formatDateTime(r.assignedAt), sortValue: (r) => r.assignedAt },
                    { key: "risk", header: "Risk Δ", render: (r) => <span className="tabular font-semibold">{r.riskBefore}{r.riskAfter ? ` → ${r.riskAfter}` : ""}</span>, sortValue: (r) => r.riskAfter ?? r.riskBefore },
                    { key: "ev", header: "Evidence", render: (r) => <span className="tabular">{r.evidenceCount}</span> },
                  ]}
                />
              )}
            </div>
          )}

          {tab === "beneficiaries" && beneficiary && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  ["Registered", formatNumber(beneficiary.registered)],
                  ["Served", formatNumber(beneficiary.served)],
                  ["Avg attendance", `${beneficiary.avgAttendancePct}%`],
                  ["Service frequency", `${beneficiary.serviceFrequencyDays} d`],
                  ["Feedback response", `${beneficiary.feedbackResponsePct}%`],
                  ["Unresolved issues", String(beneficiary.unresolved)],
                ].map(([l, v]) => (
                  <div key={l} className="card p-3"><p className="eyebrow">{l}</p><p className="tabular mt-1 text-[19px] font-semibold text-slate-900">{v}</p></div>
                ))}
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <Panel title="Anonymous feedback" subtitle="Aggregated · no personally identifiable data">
                  <div className="space-y-2.5">
                    <ProgressBar label="Service received as entitled" value={beneficiary.serviceReceivedPct} tone="blue" />
                    <ProgressBar label="Satisfied" value={beneficiary.satisfactionPct} tone="green" />
                    <ProgressBar label="Not satisfied" value={beneficiary.notSatisfiedPct} tone="red" />
                    {beneficiary.categories.map((c) => <ProgressBar key={c.label} label={c.label} value={c.pct} height={5} />)}
                  </div>
                </Panel>
                <Panel title="AI insight" subtitle="Feedback intelligence">
                  <p className="text-[12px] leading-relaxed text-slate-600">
                    {beneficiary.satisfactionPct < 60
                      ? `Feedback indicates lower satisfaction (${beneficiary.satisfactionPct}%) than the state average, with service delivery delay the most frequent category. Review recommended.`
                      : `Feedback is broadly consistent with the state average. ${beneficiary.complaints} complaints recorded with ${beneficiary.unresolved} unresolved.`}
                  </p>
                  <AiNotice>
                    Beneficiary feedback is collected anonymously and aggregated to protect identity. Individual responses are
                    role-restricted and never surfaced at national level.
                  </AiNotice>
                </Panel>
              </div>
            </div>
          )}

          {tab === "attendance" && (
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title="Cross-source attendance" subtitle="Reported vs observed across five sources">
                <BarsChart data={[
                  { name: "Institution report", value: institute.beneficiariesClaimed, color: "#10294A" },
                  { name: "Attendance record", value: institute.attendanceReported, color: "#1D4ED8" },
                  { name: "CCTV observation", value: institute.attendanceCctv, color: "#0EA5E9" },
                  { name: "Inspector evidence", value: institute.attendanceInspector, color: "#0F766E" },
                  { name: "Beneficiary confirm.", value: institute.beneficiaryConfirmations, color: "#7C3AED" },
                ]} height={230} />
              </Panel>
              <Panel title="Daily occupancy pattern" subtitle="AI-observed occupancy across operating hours">
                <TrendChart data={(cameras[0]?.occupancyTrend ?? []).map((t) => ({ name: t.hour, "Observed": t.count, "Reported": Math.round(institute.attendanceReported / Math.max(1, cameras.length)) }))} keys={["Observed", "Reported"]} colors={["#0EA5E9", "#CBD5E1"]} height={230} area />
              </Panel>
            </div>
          )}

          {tab === "funds" && fund && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {[
                  ["Allocated", formatINR(institute.fundAllocatedLakh)],
                  ["Released", formatINR(institute.fundReleasedLakh)],
                  ["Utilised", formatINR(institute.fundUtilizedLakh)],
                  ["Utilisation", `${Math.round((institute.fundUtilizedLakh / institute.fundAllocatedLakh) * 100)}%`],
                  ["Activities", String(fund.activities)],
                ].map(([l, v]) => <div key={l} className="card p-3"><p className="eyebrow">{l}</p><p className="tabular mt-1 text-[18px] font-semibold text-slate-900">{v}</p></div>)}
              </div>
              <Panel title="Funds → activities → beneficiaries → outcomes" subtitle="Financial chain with observed ground truth">
                <div className="grid gap-3 md:grid-cols-4">
                  {[
                    { label: "Allocated / released", value: `${Math.round((institute.fundReleasedLakh / institute.fundAllocatedLakh) * 100)}%`, note: formatINR(institute.fundReleasedLakh) },
                    { label: "Utilised", value: `${Math.round((institute.fundUtilizedLakh / institute.fundAllocatedLakh) * 100)}%`, note: formatINR(institute.fundUtilizedLakh) },
                    { label: "Beneficiary reach", value: `${Math.round((institute.beneficiariesObserved / institute.beneficiariesClaimed) * 100)}%`, note: `${formatNumber(institute.beneficiariesObserved)} observed` },
                    { label: "Outcome score", value: `${institute.outcomeScore}`, note: `Ground truth ${institute.groundTruthScore}` },
                  ].map((s) => (
                    <div key={s.label} className="rounded-lg border border-slate-200 p-3">
                      <p className="eyebrow">{s.label}</p>
                      <p className="tabular mt-1 text-[20px] font-semibold text-slate-900">{s.value}</p>
                      <p className="text-[10.5px] text-slate-500">{s.note}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[10.5px] font-semibold text-amber-800">Demo Dataset — financial figures are simulated and not drawn from any live government accounting system.</p>
              </Panel>
            </div>
          )}

          {tab === "projects" && (
            <DataTable
              rows={[
                { id: `PRJ-${institute.id.replace("INS-", "")}-01`, name: `${institute.type} — core service delivery`, scheme: institute.scheme, beneficiaries: Math.round(institute.beneficiariesClaimed * 0.6), status: "ACTIVE", outcome: institute.outcomeScore },
                { id: `PRJ-${institute.id.replace("INS-", "")}-02`, name: "Skill development & livelihood support", scheme: "PM-DAKSH (Skill Development)", beneficiaries: Math.round(institute.beneficiariesClaimed * 0.25), status: "ACTIVE", outcome: Math.max(20, institute.outcomeScore - 8) },
                { id: `PRJ-${institute.id.replace("INS-", "")}-03`, name: "Community outreach & counselling", scheme: institute.scheme, beneficiaries: Math.round(institute.beneficiariesClaimed * 0.15), status: institute.riskScore > 70 ? "REVIEW" : "ACTIVE", outcome: Math.max(18, institute.outcomeScore - 14) },
              ]}
              columns={[
                { key: "id", header: "Project ID", render: (r) => <span className="font-semibold text-gov-navy-900">{r.id}</span> },
                { key: "name", header: "Project", render: (r) => r.name },
                { key: "scheme", header: "Scheme", render: (r) => <span className="text-[11.5px] text-slate-600">{r.scheme}</span> },
                { key: "ben", header: "Beneficiaries", render: (r) => <span className="tabular">{formatNumber(r.beneficiaries)}</span>, sortValue: (r) => r.beneficiaries },
                { key: "status", header: "Status", render: (r) => <Badge tone={r.status === "ACTIVE" ? "green" : "amber"}>{r.status}</Badge> },
                { key: "outcome", header: "Outcome score", render: (r) => <span className="tabular font-semibold">{r.outcome}</span>, sortValue: (r) => r.outcome },
              ]}
            />
          )}

          {tab === "complaints" && (
            <div className="space-y-3">
              {complaints.length === 0 ? <EmptyState compact title="No complaints recorded" hint="No complaints have been received for this institute in the current window." /> : (
                <>
                  <div className="grid gap-3 sm:grid-cols-4">
                    {[["Total", complaints.length], ["Open", complaints.filter((c) => c.status === "OPEN").length], ["Resolved", complaints.filter((c) => c.status === "RESOLVED").length], ["Critical", complaints.filter((c) => c.severity === "CRITICAL").length]].map(([l, v]) => (
                      <div key={String(l)} className="card p-3"><p className="eyebrow">{String(l)}</p><p className="tabular mt-1 text-[19px] font-semibold text-slate-900">{String(v)}</p></div>
                    ))}
                  </div>
                  <DataTable
                    rows={complaints}
                    columns={[
                      { key: "id", header: "Complaint", render: (c) => c.id },
                      { key: "cat", header: "Category", render: (c) => c.category },
                      { key: "status", header: "Status", render: (c) => <Badge tone={c.status === "RESOLVED" ? "green" : c.status === "OPEN" ? "red" : "amber"}>{c.status.replace("_", " ")}</Badge> },
                      { key: "sev", header: "Severity", render: (c) => <Badge tone={c.severity === "CRITICAL" ? "red" : c.severity === "HIGH" ? "orange" : "neutral"}>{c.severity}</Badge> },
                      { key: "channel", header: "Channel", render: (c) => c.channel.replace("_", " ") },
                      { key: "date", header: "Received", render: (c) => formatDateTime(c.receivedAt), sortValue: (c) => c.receivedAt },
                      { key: "res", header: "Resolved in", render: (c) => (c.resolvedInDays ? `${c.resolvedInDays} d` : "—") },
                    ]}
                  />
                </>
              )}
            </div>
          )}

          {tab === "evidence" && (
            <div className="space-y-3">
              {evidence.length === 0 ? <EmptyState title="No evidence on record" hint="Evidence captured during field inspections will be hashed and stored in the tamper-evident vault." icon={<Fingerprint size={22} />} /> : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {evidence.map((e) => (
                    <div key={e.id} className="card p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[12px] font-semibold text-gov-navy-900">{e.id}</p>
                          <p className="truncate text-[10.5px] text-slate-500">{e.type.replace(/_/g, " ")} · {e.inspectionId}</p>
                        </div>
                        <Badge tone={e.status === "VERIFIED" ? "green" : e.status === "FLAGGED" ? "red" : "amber"}>{e.status.replace(/_/g, " ")}</Badge>
                      </div>
                      <div className="mt-2"><ProgressBar label={`Integrity ${e.integrityScore}%`} value={e.integrityScore} invert height={5} /></div>
                      <p className="mt-2 truncate font-mono text-[9.5px] text-slate-400">{e.hash.slice(0, 44)}…</p>
                      <p className="mt-1 text-[10.5px] text-slate-500">{e.inspectorName} · {formatDateTime(e.capturedAt)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "risk" && (
            <div className="space-y-4">
              <GroundTruthCard institute={institute} />
              <RiskBreakdownPanel institute={institute} />
            </div>
          )}

          {tab === "timeline" && (
            <Panel title="Institution timeline" subtitle="Inspections, alerts and evidence in chronological order">
              <ol className="relative space-y-0">
                {[
                  ...inspections.map((i) => ({ at: i.assignedAt, title: `${i.id} · ${i.mode.replace("_", " ")} inspection`, detail: `${i.inspectorName} · ${i.status.replace(/_/g, " ")} · risk ${i.riskBefore}${i.riskAfter ? ` → ${i.riskAfter}` : ""}`, tone: "blue" as const, href: `/inspections/${i.id}` })),
                  ...alerts.map((a) => ({ at: a.createdAt, title: `Alert · ${a.title}`, detail: a.what, tone: (a.severity === "CRITICAL" ? "red" : "amber") as "red" | "amber", href: "/alerts" })),
                  ...evidence.map((e) => ({ at: e.capturedAt, title: `Evidence · ${e.id}`, detail: `${e.type.replace(/_/g, " ")} · integrity ${e.integrityScore}%`, tone: "green" as const, href: "/evidence" })),
                ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 30).map((event, i) => (
                  <li key={`${event.at}-${i}`} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span className={cn("mt-1 h-2.5 w-2.5 rounded-full", event.tone === "red" ? "bg-red-500" : event.tone === "amber" ? "bg-amber-500" : event.tone === "green" ? "bg-emerald-500" : "bg-blue-500")} />
                      <span className="h-full w-[1.5px] flex-1 bg-slate-200" />
                    </div>
                    <div className="min-w-0 pb-3">
                      <p className="truncate text-[11.5px] font-semibold text-slate-800">{event.title}</p>
                      <p className="truncate text-[10.5px] text-slate-500">{event.detail}</p>
                      <p className="text-[10px] text-slate-400">{formatDateTime(event.at)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </Panel>
          )}

          {tab === "audit" && (
            <DataTable
              rows={audit}
              columns={[
                { key: "at", header: "Timestamp", render: (a) => formatDateTime(a.at), sortValue: (a) => a.at },
                { key: "user", header: "User", render: (a) => a.user },
                { key: "action", header: "Action", render: (a) => a.action },
                { key: "entity", header: "Entity", render: (a) => <Badge tone="neutral">{a.entity}</Badge> },
                { key: "status", header: "Status", render: (a) => <Badge tone={a.status === "SUCCESS" ? "green" : "amber"}>{a.status}</Badge> },
                { key: "ip", header: "Source IP", render: (a) => <span className="font-mono text-[10.5px]">{a.ip}</span> },
              ]}
            />
          )}
        </div>
      </div>

      <AssignInspectionModal open={assignOpen} onClose={() => setAssignOpen(false)} institute={institute} />
      <CctvLiveModal cameraId={cameraId} onClose={() => setCameraId(null)} />
    </div>
  );
}
