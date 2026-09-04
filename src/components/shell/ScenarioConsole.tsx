"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore, SCENARIO_STEPS, type ScenarioStep } from "@/store/app-store";
import { Badge, Btn, KeyValue, Modal, ProgressBar, RadialScore } from "@/components/ui/kit";
import { formatNumber } from "@/lib/utils";
import { CheckCircle2, Circle, Loader2, Play, Phone, RotateCcw, ShieldAlert, Video } from "lucide-react";

const FLAGSHIP = "INS-KA-10427";

export function ScenarioConsole({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { data, scenarioStep, scenarioInspectionId, startSurpriseInspection, runScenarioStep, resetScenario, startVideoCall, advanceInspection, addObservation } = useAppStore();
  const [busy, setBusy] = useState(false);
  const [vcOpen, setVcOpen] = useState<Record<string, unknown> | null>(null);
  const institute = data?.institutes.find((i) => i.id === FLAGSHIP);
  const stepIdx = SCENARIO_STEPS.findIndex((s) => s.key === scenarioStep);
  const inspection = data?.inspections.find((i) => i.id === scenarioInspectionId);
  const inspector = data?.inspectors.find((i) => i.id === inspection?.inspectorId);

  async function start() {
    setBusy(true);
    await startSurpriseInspection(FLAGSHIP);
    setBusy(false);
  }
  async function advance() {
    setBusy(true);
    await runScenarioStep();
    setBusy(false);
  }
  async function vc() {
    const res = await startVideoCall(scenarioInspectionId);
    setVcOpen(res);
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      width="max-w-5xl"
      title="Demo Scenario · High-Risk NGO Surprise Inspection"
      subtitle="Coordinated storyline for jury demonstration — all values simulated"
      actions={scenarioStep !== "IDLE" ? <Btn size="xs" variant="secondary" icon={<RotateCcw size={11} />} onClick={() => resetScenario()}>Reset scenario</Btn> : undefined}
    >
      {!institute ? (
        <p className="text-[12px] text-slate-500">Dataset loading…</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1.05fr_1fr]">
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="eyebrow">Target institute</p>
                  <h3 className="mt-0.5 text-[15px] font-semibold text-slate-900">{institute.name}</h3>
                  <p className="text-[11.5px] text-slate-500">{institute.id} · {institute.districtName}, {institute.stateName} · {institute.scheme}</p>
                </div>
                <Badge tone="red">Risk {institute.riskScore} · {institute.riskLevel}</Badge>
              </div>
              <div className="mt-3">
                <KeyValue cols={2} items={[
                  { label: "Reported beneficiaries (day)", value: formatNumber(institute.attendanceReported) },
                  { label: "CCTV observed (AI)", value: formatNumber(institute.attendanceCctv) },
                  { label: "Mismatch", value: `${institute.attendanceReported - institute.attendanceCctv} (${Math.round(((institute.attendanceReported - institute.attendanceCctv) / institute.attendanceReported) * 100)}%)`, hint: "Potential reporting inconsistency" },
                  { label: "Complaint trend", value: `+${institute.complaintTrendPct}%`, hint: "19 open items" },
                  { label: "Last inspection", value: `${institute.lastInspectionDaysAgo} days ago`, hint: "Cycle 90 days" },
                  { label: "CCTV", value: `${institute.cctvOnline}/${institute.cctvCameras} LIVE`, hint: "96.4% uptime" },
                ]} />
              </div>
              <div className="mt-3 flex items-center gap-4">
                <RadialScore value={institute.riskScore} size={92} label="Risk score" tone="red" />
                <RadialScore value={institute.groundTruthScore} size={92} label="Ground truth" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="eyebrow">AI recommendation</p>
                  <p className="text-[13px] font-bold text-red-700">SURPRISE INSPECTION</p>
                  <p className="text-[11px] leading-relaxed text-slate-500">Randomised inspector selection with geo-fence verification and live evidence capture. Location is withheld from the institute until the inspector confirms the assignment.</p>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-3.5">
              <p className="eyebrow mb-2">Real-time workflow</p>
              <ol className="space-y-1.5">
                {SCENARIO_STEPS.map((s, i) => {
                  const done = stepIdx > i || scenarioStep === "RISK_UPDATED";
                  const current = SCENARIO_STEPS[stepIdx]?.key === s.key && scenarioStep !== "RISK_UPDATED";
                  return (
                    <li key={s.key} className={`flex gap-2.5 rounded px-2 py-1.5 ${current ? "bg-blue-50 ring-1 ring-blue-200" : ""}`}>
                      <span className="mt-[2px] flex-none">
                        {done ? <CheckCircle2 size={14} className="text-emerald-600" /> : current ? <Loader2 size={14} className="animate-spin text-gov-blue-600" /> : <Circle size={14} className="text-slate-300" />}
                      </span>
                      <span className="min-w-0">
                        <span className={`block text-[12px] font-semibold ${current ? "text-gov-blue-700" : done ? "text-slate-700" : "text-slate-400"}`}>{s.label}</span>
                        <span className="block text-[10.5px] leading-relaxed text-slate-500">{s.detail}</span>
                      </span>
                    </li>
                  );
                })}
              </ol>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                {scenarioStep === "IDLE" ? (
                  <Btn variant="danger" size="md" icon={<Play size={13} />} onClick={() => void start()} disabled={busy}>
                    {busy ? "Generating…" : "START SURPRISE INSPECTION"}
                  </Btn>
                ) : (
                  <>
                    <Btn variant="primary" size="md" icon={<ShieldAlert size={13} />} onClick={() => void advance()} disabled={busy || scenarioStep === "RISK_UPDATED"}>
                      {scenarioStep === "RISK_UPDATED" ? "Scenario complete" : busy ? "Advancing…" : "Advance step"}
                    </Btn>
                    <Btn variant="secondary" size="sm" icon={<Video size={12} />} onClick={() => void vc()}>Start random VC</Btn>
                    {inspection && <Btn variant="ghost" size="sm" onClick={() => { onClose(); router.push(`/inspections/${inspection.id}`); }}>Open inspection</Btn>}
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="rounded-lg border border-slate-200 p-3.5">
              <p className="eyebrow mb-2">Live inspector telemetry</p>
              {inspector ? (
                <>
                  <p className="text-[13px] font-semibold text-slate-800">{inspector.name}</p>
                  <p className="text-[11px] text-slate-500">{inspector.id} · {inspector.region}</p>
                  <div className="mt-2.5"><ProgressBar label="Route progress to institute" value={progressFor(scenarioStep)} tone="blue" /></div>
                  <dl className="mt-3 space-y-1.5 text-[11.5px]">
                    <div className="flex justify-between"><dt className="text-slate-500">Assignment</dt><dd className="font-semibold">{inspection?.id ?? "—"}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">Status</dt><dd className="font-semibold text-gov-blue-700">{inspection?.status.replace(/_/g, " ") ?? "PENDING"}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">Geo-fence</dt><dd className={inspection?.geofenceVerified ? "font-semibold text-emerald-600" : "font-semibold text-slate-400"}>{inspection?.geofenceVerified ? "VERIFIED" : "NOT ENTERED"}</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">Evidence captured</dt><dd className="tabular font-semibold">{inspection?.evidenceCount ?? 0} items</dd></div>
                    <div className="flex justify-between"><dt className="text-slate-500">Location disclosure</dt><dd className="font-semibold">{inspection?.locationHidden ? "Withheld from institute" : "Released to inspector"}</dd></div>
                  </dl>
                </>
              ) : (
                <p className="text-[11.5px] text-slate-500">No active assignment. Start the surprise inspection to allocate an inspector.</p>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 p-3.5">
              <p className="eyebrow mb-2">Cross-source verification</p>
              <ul className="space-y-2 text-[11.5px]">
                {[
                  { label: "Institution report", value: institute.attendanceReported, color: "bg-gov-navy-800" },
                  { label: "Attendance record", value: 88, color: "bg-gov-blue-600" },
                  { label: "CCTV observation", value: institute.attendanceCctv, color: "bg-sky-500" },
                  { label: "Inspector observation", value: 47, color: "bg-teal-600" },
                  { label: "Beneficiary confirmations", value: 54, color: "bg-violet-500" },
                ].map((row) => (
                  <li key={row.label}>
                    <div className="mb-1 flex justify-between"><span className="text-slate-600">{row.label}</span><span className="tabular font-semibold text-slate-800">{row.value}</span></div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full rounded-full ${row.color}`} style={{ width: `${Math.min(100, (row.value / institute.attendanceReported) * 100)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-3 rounded border border-amber-200 bg-amber-50 p-2 text-[11px] leading-relaxed text-amber-900">
                <strong>Potential anomaly detected.</strong> Observed occupancy is 53% lower than reported attendance for the same window. Verification required — this is a decision-support signal, not a finding of wrongdoing.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 p-3.5">
              <p className="eyebrow mb-2">Outcome of scenario</p>
              <p className="text-[11.5px] leading-relaxed text-slate-600">
                {scenarioStep === "RISK_UPDATED"
                  ? "Report submitted, evidence hashed into the vault and risk/ground-truth scores recalculated. Recommended administrative action is queued for officer review with the full evidence chain attached."
                  : "Advance the workflow to see GPS activation, geo-fence verification, live evidence capture, AI anomaly comparison, report generation and risk recalculation."}
              </p>
            </div>
          </div>
        </div>
      )}

      {vcOpen && (
        <Modal open onClose={() => setVcOpen(null)} title={`Random video conference · ${String(vcOpen.sessionId ?? "")}`} subtitle="Simulated WebRTC session · location verified at session start" width="max-w-2xl">
          <div className="grid gap-3 sm:grid-cols-3">
            {((vcOpen.participants as { id: string; name: string; role: string }[]) ?? []).map((p) => (
              <div key={p.id} className="overflow-hidden rounded-lg border border-slate-200">
                <div className="grid-lines relative flex h-28 items-center justify-center bg-gov-navy-900 text-[11px] font-semibold uppercase tracking-[0.08em] text-white/70">
                  <span className="dot dot-live absolute left-2 top-2 bg-red-500" /> {p.role}
                </div>
                <p className="p-2 text-[11.5px] font-semibold text-slate-700">{p.name}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Btn icon={<Phone size={11} />} variant="secondary" onClick={() => scenarioInspectionId && void advanceInspection(scenarioInspectionId, "EVIDENCE_CAPTURE")}>Capture evidence</Btn>
            <Btn variant="ghost" onClick={() => {
              const text = window.prompt("Add an observation for this inspection:");
              if (text && text.trim() && scenarioInspectionId) void addObservation(scenarioInspectionId, text.trim());
            }}>Add observation</Btn>
            <Btn variant="danger" onClick={() => setVcOpen(null)}>End call</Btn>
          </div>
        </Modal>
      )}
    </Modal>
  );
}

function progressFor(step: ScenarioStep) {
  const map: Record<ScenarioStep, number> = {
    IDLE: 0, ASSIGNED: 8, EN_ROUTE: 42, GEOFENCE_VERIFIED: 96, INSPECTION_ACTIVE: 100,
    LIVE_EVIDENCE: 100, ANOMALY_DETECTED: 100, REPORT_GENERATED: 100, RISK_UPDATED: 100,
  };
  return map[step];
}
