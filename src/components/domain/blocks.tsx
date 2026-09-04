"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useAppStore } from "@/store/app-store";
import { AiNotice, Badge, Btn, EmptyState, KeyValue, Panel, ProgressBar, RadialScore, RiskPill } from "@/components/ui/kit";
import { BarsChart, RadarScoreChart } from "@/components/ui/charts";
import { crossSourceComparison, type StateRollup } from "@/lib/analytics";
import type { Camera, Institute, Inspection } from "@/lib/types";
import { SimulatedCctv } from "@/components/cctv/SimulatedCctv";
import { cn, formatINR, formatNumber, relativeDays, riskTone } from "@/lib/utils";
import { AlertTriangle, CheckCircle2, Crosshair, ExternalLink, Fingerprint, Lightbulb, Lock, Radio, ShieldAlert, Video, XCircle } from "lucide-react";

/* ============ GROUND TRUTH SCORE ============ */

export function GroundTruthCard({ institute, compact }: { institute: Institute; compact?: boolean }) {
  const reasons = institute.riskFactors.slice().sort((a, b) => b.points - a.points);
  return (
    <Panel
      title="Ground Truth Score"
      subtitle="Consistency between reported institutional data and independently observed evidence"
      actions={<Badge tone="navy">Explainable AI</Badge>}
      className={compact ? "" : "lg:col-span-2"}
    >
      <div className="grid gap-4 lg:grid-cols-[190px_1fr]">
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
          <RadialScore value={institute.groundTruthScore} label="Ground Truth Score" sublabel={`${institute.groundTruthScore < 55 ? "Low consistency" : institute.groundTruthScore < 75 ? "Moderate consistency" : "High consistency"}`} />
          <div className="w-full space-y-1.5">
            <ProgressBar label="Attendance consistency" value={institute.groundTruthBreakdown[0]?.score ?? 0} invert height={5} />
            <ProgressBar label="Evidence integrity" value={institute.groundTruthBreakdown[1]?.score ?? 0} invert height={5} />
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <p className="eyebrow mb-1.5">Score dimensions</p>
            <div className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
              {institute.groundTruthBreakdown.map((b) => (
                <div key={b.key} title={b.note}>
                  <ProgressBar label={`${b.label} · ${Math.round(b.weight * 100)}% weight`} value={b.score} invert height={5} />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-red-200 bg-red-50/60 p-3">
            <p className="eyebrow text-red-700">Why the score is low — risk contribution</p>
            <ul className="mt-1.5 space-y-1.5">
              {reasons.length === 0 && <li className="text-[11.5px] text-slate-600">No material risk indicators recorded in the current window.</li>}
              {reasons.slice(0, 5).map((r) => (
                <li key={r.label} className="flex items-start justify-between gap-3 text-[11.5px]">
                  <span className="text-slate-700">
                    <strong className="font-semibold">{r.label}:</strong> {r.detail}
                  </span>
                  <span className="tabular flex-none font-bold text-red-700">+{r.points}</span>
                </li>
              ))}
            </ul>
          </div>

          <AiNotice>
            The Ground Truth Score estimates consistency between reported institutional data and independently observed evidence. It is a
            prioritisation indicator for review and verification, and is not a finding of wrongdoing.
          </AiNotice>
        </div>
      </div>
    </Panel>
  );
}

/* ============ CROSS-SOURCE VERIFICATION ============ */

export function CrossSourcePanel({ institute }: { institute: Institute }) {
  const data = crossSourceComparison(institute).filter((d) => d.value > 0);
  const max = Math.max(...data.map((d) => d.value));
  const spread = Math.max(...data.map((d) => d.value)) - Math.min(...data.map((d) => d.value));
  const consistency = Math.max(5, Math.round(100 - (spread / Math.max(1, max)) * 100));
  return (
    <Panel title="Cross-source verification" subtitle="Reported vs independently observed across five independent sources" actions={<Badge tone={consistency < 50 ? "red" : consistency < 75 ? "amber" : "green"}>{consistency < 50 ? "Inconsistent" : consistency < 75 ? "Partial" : "Consistent"}</Badge>}>
      <div className="grid gap-3 lg:grid-cols-[1fr_240px]">
        <div>
          <BarsChart data={data.map((d) => ({ name: d.source.replace(" confirmations", ""), value: d.value, color: d.color }))} horizontal height={190} />
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["Institution report", institute.beneficiariesClaimed],
              ["Attendance record", institute.attendanceReported],
              ["CCTV observation", institute.attendanceCctv],
              ["Inspector evidence", institute.attendanceInspector],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded border border-slate-200 p-2">
                <p className="eyebrow">{String(label)}</p>
                <p className="tabular text-[15px] font-semibold text-slate-900">{formatNumber(Number(value))}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="eyebrow">AI conclusion</p>
            <p className="mt-1 text-[12px] font-semibold leading-snug text-slate-800">
              {consistency < 55 ? "Significant cross-source inconsistency detected." : consistency < 80 ? "Partial variation across sources." : "Sources reconcile within tolerance."}
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
              Ground-truth consistency {consistency}/100 · attendance discrepancy {consistency < 55 ? "HIGH" : consistency < 80 ? "MEDIUM" : "LOW"} · risk contribution {consistency < 55 ? "HIGH" : "LOW"}.
            </p>
          </div>
          <KeyValue cols={1} items={[
            { label: "Beneficiary confirmations", value: formatNumber(institute.beneficiaryConfirmations) },
            { label: "Deviation (report vs CCTV)", value: `${institute.attendanceReported - institute.attendanceCctv} (${Math.round(((institute.attendanceReported - institute.attendanceCctv) / Math.max(1, institute.attendanceReported)) * 100)}%)` },
            { label: "Recommended action", value: consistency < 55 ? "Surprise inspection recommended" : "Desk review" },
          ]} />
        </div>
      </div>
    </Panel>
  );
}

/* ============ AI SUMMARY ============ */

export function AiSummaryCard({ institute }: { institute: Institute }) {
  const findings = institute.aiFindings.filter((f) => f.kind === "FINDING").slice(0, 3);
  const warnings = institute.aiFindings.filter((f) => f.kind === "WARNING").slice(0, 2);
  const action = institute.aiFindings.find((f) => f.kind === "ACTION");
  return (
    <Panel title="AI summary" subtitle="Generated from inspection, CCTV, feedback and financial signals" actions={<Badge tone="purple">Decision support</Badge>}>
      <p className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-[12.5px] leading-relaxed text-slate-700">{institute.aiSummary}</p>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        <div>
          <p className="eyebrow mb-1.5">Key findings</p>
          <ul className="space-y-1.5">
            {findings.map((f, i) => (
              <li key={i} className="flex gap-2 text-[11.5px] leading-relaxed text-slate-600"><CheckCircle2 size={13} className="mt-[2px] flex-none text-slate-400" />{f.text}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-1.5">Warnings</p>
          <ul className="space-y-1.5">
            {warnings.map((f, i) => (
              <li key={i} className="flex gap-2 text-[11.5px] leading-relaxed text-slate-600"><AlertTriangle size={13} className="mt-[2px] flex-none text-amber-500" />{f.text}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-2.5">
          <p className="eyebrow text-gov-blue-700">Recommended action</p>
          <p className="mt-1 text-[12px] font-semibold text-slate-800">{institute.recommendedAction.replace(/_/g, " ")}</p>
          {action && <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{action.text}</p>}
        </div>
      </div>
    </Panel>
  );
}

/* ============ RISK EXPLAINABILITY ============ */

export function RiskBreakdownPanel({ institute }: { institute: Institute }) {
  return (
    <Panel title="Risk register" subtitle={`Risk score ${institute.riskScore}/100 · ${institute.riskLevel} · explainable weighted indicators`} actions={<RiskPill score={institute.riskScore} level={institute.riskLevel} />}>
      <div className="grid gap-3 lg:grid-cols-[1fr_260px]">
        <div className="overflow-hidden rounded-lg border border-slate-200">
          <table className="gov-table">
            <thead><tr><th>Indicator</th><th>Severity</th><th>Risk points</th><th>Evidence</th></tr></thead>
            <tbody>
              {institute.riskFactors.map((f) => (
                <tr key={f.label}>
                  <td className="font-semibold text-slate-800">{f.label}</td>
                  <td><Badge tone={f.severity === "HIGH" ? "red" : f.severity === "MEDIUM" ? "amber" : "neutral"}>{f.severity}</Badge></td>
                  <td className="tabular font-bold text-red-700">+{f.points}</td>
                  <td className="max-w-[320px] text-slate-600">{f.detail}</td>
                </tr>
              ))}
              {institute.riskFactors.length === 0 && <tr><td colSpan={4}><EmptyState compact title="No risk indicators recorded" hint="Institute is operating within expected tolerance bands for the review window." /></td></tr>}
            </tbody>
          </table>
        </div>
        <div className="space-y-2">
          <div className="rounded-lg border border-slate-200 p-3">
            <p className="eyebrow">Outcome dimensions</p>
            <div className="mt-2 space-y-2">
              {institute.outcomeBreakdown.map((o) => <ProgressBar key={o.label} label={o.label} value={o.score} height={5} />)}
            </div>
            <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">Overall outcome score <strong className="tabular text-slate-800">{institute.outcomeScore}/100</strong></p>
          </div>
          <div className="rounded-lg border border-slate-200 p-2">
            <p className="eyebrow mb-1">Ground truth dimensions</p>
            <RadarScoreChart data={institute.groundTruthBreakdown.map((b) => ({ label: b.label, score: b.score }))} height={186} />
          </div>
        </div>
      </div>
    </Panel>
  );
}

/* ============ CCTV CARD ============ */

export function CctvMiniCard({ cameraId, onOpen }: { cameraId: string; onOpen: (id: string) => void }) {
  const { data } = useAppStore();
  const camera = data?.cameras.find((c) => c.id === cameraId);
  if (!camera) return null;
  const mismatch = Math.max(0, camera.reportedAttendance - camera.headcount);
  return (
    <div className="card card-hover overflow-hidden">
      <div className="relative">
        <CctvCanvas camera={camera} height={168} />
      </div>
      <div className="p-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[12px] font-semibold text-slate-800">{camera.instituteName}</p>
            <p className="truncate text-[10.5px] text-slate-500">{camera.districtName}, {camera.stateName} · {camera.label} · {camera.zone.replace(/_/g, " ")}</p>
          </div>
          {camera.online ? <Badge tone="green">● LIVE</Badge> : <Badge tone="red">OFFLINE</Badge>}
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
          {[
            ["AI headcount", camera.headcount, "text-sky-700"],
            ["Claimed", camera.reportedAttendance, "text-slate-700"],
            ["Mismatch", mismatch, mismatch > 12 ? "text-red-700" : "text-slate-700"],
          ].map(([label, value, tone]) => (
            <div key={String(label)} className="rounded border border-slate-200 bg-slate-50 py-1">
              <p className="text-[9px] font-bold uppercase tracking-[0.06em] text-slate-400">{String(label)}</p>
              <p className={cn("tabular text-[14px] font-semibold", String(tone))}>{String(value)}</p>
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-[10px] text-slate-400">{camera.online ? `Last frame ${camera.lastFrameSecondsAgo}s ago` : `Last online ${camera.lastOnlineMinutesAgo} min ago`}</span>
          <Btn size="xs" variant="secondary" icon={<Video size={11} />} onClick={() => onOpen(camera.id)}>Open live view</Btn>
        </div>
        {camera.anomaly === "ATTENDANCE_MISMATCH" && (
          <p className="mt-2 rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[10.5px] leading-relaxed text-amber-900">
            Potential attendance mismatch detected — verification required.
          </p>
        )}
      </div>
    </div>
  );
}

function CctvCanvas({ camera, height }: { camera: Camera; height: number }) {
  return <SimulatedCctv camera={camera} height={height} />;
}

/* ============ STATE INTELLIGENCE PANEL ============ */

export function StateIntelligencePanel({ rollup, onClose }: { rollup: StateRollup; onClose?: () => void }) {
  const { data } = useAppStore();
  const top = useMemo(
    () => (data?.institutes ?? []).filter((i) => i.stateCode === rollup.code).sort((a, b) => b.riskScore - a.riskScore).slice(0, 5),
    [data, rollup.code],
  );
  return (
    <div className="fade-in space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="eyebrow">State intelligence</p>
          <h3 className="text-[17px] font-semibold tracking-[-0.01em] text-slate-900">{rollup.name.toUpperCase()}</h3>
          <p className="text-[11px] text-slate-500">{rollup.region} region · {(data?.districts ?? []).filter((d) => d.stateCode === rollup.code).length} districts monitored</p>
        </div>
        {onClose && <button onClick={onClose} className="rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-50">Close</button>}
      </div>
      <KeyValue cols={3} items={[
        { label: "Institutes", value: formatNumber(rollup.institutes) },
        { label: "Active inspections", value: formatNumber(rollup.activeInspections) },
        { label: "High risk", value: formatNumber(rollup.highRisk) },
        { label: "CCTV online", value: `${rollup.cctvOnline}/${rollup.cctvTotal}` },
        { label: "Overdue inspections", value: formatNumber(rollup.overdue) },
        { label: "Beneficiaries", value: formatNumber(rollup.beneficiaries) },
        { label: "Funds monitored", value: formatINR(rollup.fundsCr * 100) },
        { label: "Avg risk score", value: `${rollup.avgRisk}/100` },
        { label: "Avg ground truth", value: `${rollup.avgGroundTruth}/100` },
      ]} />
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-200 p-2.5">
          <p className="eyebrow mb-1.5">Top institutes requiring attention</p>
          <ul className="space-y-1.5">
            {top.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-2">
                <Link href={`/institutes/${i.id}`} className="min-w-0 flex-1 truncate text-[11.5px] font-semibold text-gov-navy-900 hover:underline">{i.name}</Link>
                <RiskPill score={i.riskScore} level={i.riskLevel} />
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-slate-200 p-2.5">
          <p className="eyebrow mb-1.5">Jurisdiction signals</p>
          <ul className="space-y-1.5 text-[11.5px] text-slate-600">
            <li className="flex items-center gap-2"><ShieldAlert size={13} className="text-orange-500" /> {rollup.critical} institutes in critical band</li>
            <li className="flex items-center gap-2"><Crosshair size={13} className="text-blue-600" /> {rollup.activeInspections} inspections live now</li>
            <li className="flex items-center gap-2"><Radio size={13} className="text-emerald-600" /> {Math.round((rollup.cctvOnline / Math.max(1, rollup.cctvTotal)) * 100)}% cameras online</li>
            <li className="flex items-center gap-2"><Lightbulb size={13} className="text-violet-600" /> Beneficiary satisfaction {rollup.satisfaction}%</li>
          </ul>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href={`/institutes?state=${rollup.code}`}><Btn variant="primary" size="sm" icon={<ExternalLink size={11} />}>View state intelligence</Btn></Link>
        <Link href={`/risk?state=${rollup.code}`}><Btn variant="secondary" size="sm">Risk register</Btn></Link>
        <Link href={`/inspections?state=${rollup.code}`}><Btn variant="secondary" size="sm">Inspections</Btn></Link>
      </div>
    </div>
  );
}

/* ============ INSPECTION WORKFLOW ============ */

export const WORKFLOW_STEPS = [
  { key: "ASSIGNED", label: "Assigned" },
  { key: "EN_ROUTE", label: "En route" },
  { key: "ARRIVED", label: "Arrived" },
  { key: "GEOFENCE_VERIFIED", label: "Geo-fence verified" },
  { key: "INSPECTION_ACTIVE", label: "Inspection active" },
  { key: "EVIDENCE_CAPTURE", label: "Evidence capture" },
  { key: "REPORT_SUBMITTED", label: "Report submitted" },
  { key: "CLOSED", label: "Closed" },
] as const;

export function WorkflowTimeline({ status, onAdvance }: { status: string; onAdvance?: (next: string) => void }) {
  const idx = WORKFLOW_STEPS.findIndex((s) => s.key === status);
  return (
    <div className="space-y-3">
      <ol className="relative space-y-0">
        {WORKFLOW_STEPS.map((s, i) => {
          const done = i < idx; const current = i === idx;
          return (
            <li key={s.key} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span className={cn("grid h-6 w-6 place-items-center rounded-full border text-[10px] font-bold",
                  done ? "border-emerald-500 bg-emerald-500 text-white" : current ? "border-gov-blue-600 bg-blue-50 text-gov-blue-700" : "border-slate-200 bg-white text-slate-400")}>
                  {done ? <CheckCircle2 size={13} /> : i + 1}
                </span>
                {i < WORKFLOW_STEPS.length - 1 && <span className={cn("h-7 w-[2px]", done ? "bg-emerald-400" : "bg-slate-200")} />}
              </div>
              <div className="pb-2">
                <p className={cn("text-[12px] font-semibold", current ? "text-gov-blue-700" : done ? "text-slate-700" : "text-slate-400")}>{s.label}</p>
                {current && <p className="text-[10.5px] text-slate-500">Current stage · streamed from inspector mobile application</p>}
              </div>
            </li>
          );
        })}
      </ol>
      {onAdvance && idx >= 0 && idx < WORKFLOW_STEPS.length - 1 && (
        <Btn variant="primary" size="sm" onClick={() => onAdvance(WORKFLOW_STEPS[idx + 1].key)}>Advance to {WORKFLOW_STEPS[idx + 1].label}</Btn>
      )}
    </div>
  );
}

/* ============ EVIDENCE CHAIN ============ */

const CHAIN = [
  { key: "CAPTURED", label: "Captured", icon: Radio },
  { key: "GEO_VERIFIED", label: "Geo verified", icon: Crosshair },
  { key: "TIMESTAMP_VERIFIED", label: "Timestamp verified", icon: Lock },
  { key: "HASH_GENERATED", label: "Hash generated", icon: Fingerprint },
  { key: "UPLOADED", label: "Uploaded to vault", icon: ExternalLink },
  { key: "AI_ANALYZED", label: "AI analysed", icon: ShieldAlert },
  { key: "OFFICIAL_REVIEWED", label: "Official reviewed", icon: CheckCircle2 },
];

export function EvidenceChain({ integrityScore, status }: { integrityScore: number; status: string }) {
  const cutoff = integrityScore > 90 ? 7 : integrityScore > 78 ? 5 : 3;
  return (
    <ol className="grid gap-2 sm:grid-cols-2">
      {CHAIN.map((c, i) => {
        const done = i < cutoff;
        const Icon = c.icon;
        return (
          <li key={c.key} className={cn("flex items-center gap-2 rounded border px-2.5 py-2", done ? "border-emerald-200 bg-emerald-50/60" : status === "FLAGGED" ? "border-red-200 bg-red-50/60" : "border-slate-200 bg-slate-50")}>
            <Icon size={14} className={done ? "text-emerald-600" : status === "FLAGGED" ? "text-red-500" : "text-slate-400"} />
            <span className="min-w-0">
              <span className="block text-[11.5px] font-semibold text-slate-800">{c.label}</span>
              <span className="block text-[10px] text-slate-500">{done ? "Completed" : status === "FLAGGED" ? "Requires manual verification" : "Pending"}</span>
            </span>
            {done ? <CheckCircle2 size={13} className="ml-auto text-emerald-600" /> : <XCircle size={13} className="ml-auto text-slate-300" />}
          </li>
        );
      })}
    </ol>
  );
}

/* ============ SMALL HELPERS ============ */

export function InstituteLink({ id, name }: { id: string; name: string }) {
  return <Link href={`/institutes/${id}`} className="font-semibold text-gov-navy-900 hover:underline">{name}</Link>;
}

export function LastInspectionCell({ days }: { days: number }) {
  return (
    <span className={cn("tabular font-semibold", days > 150 ? "text-red-700" : days > 90 ? "text-orange-700" : "text-slate-700")}>
      {relativeDays(days)}
    </span>
  );
}

export function InspectionStatusBadge({ status }: { status: Inspection["status"] }) {
  const tone = status === "CLOSED" ? "neutral" : status === "REPORT_SUBMITTED" ? "blue"
    : status === "INSPECTION_ACTIVE" || status === "EVIDENCE_CAPTURE" ? "green" : "amber";
  return <Badge tone={tone as "neutral" | "blue" | "green" | "amber"}>{status.replace(/_/g, " ")}</Badge>;
}

export function riskToneOf(level: string) {
  return riskTone[level as keyof typeof riskTone];
}
