"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAppStore } from "@/store/app-store";
import { Badge, Btn, DemoBadge, EmptyState, KeyValue, Modal, PageHeader, Panel, ProgressBar, StatusDot, Tabs } from "@/components/ui/kit";
import { MapCanvas } from "@/components/map/MapCanvas";
import { EvidenceChain, InstituteLink, InspectionStatusBadge, WorkflowTimeline } from "@/components/domain/blocks";
import { stateRollups } from "@/lib/analytics";
import { cn, downloadFile, formatDateTime, formatNumber, relativeTime } from "@/lib/utils";
import { Bot, Camera, ClipboardCheck, Crosshair, FileText, MapPin, Mic, PhoneOff, Radio, ScreenShare, ShieldAlert, Video as VideoIcon } from "lucide-react";

const ACTIVE = ["ASSIGNED", "EN_ROUTE", "ARRIVED", "GEOFENCE_VERIFIED", "INSPECTION_ACTIVE", "EVIDENCE_CAPTURE"];

export default function InspectionDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id ?? "";
  const { data, advanceInspection, startVideoCall, addObservation, escalateInspection } = useAppStore();
  const [tab, setTab] = useState("live");
  const [vc, setVc] = useState<Record<string, unknown> | null>(null);
  const [vcBusy, setVcBusy] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cameraOn, setCameraOn] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);

  const inspection = data?.inspections.find((i) => i.id === id);
  const institute = data?.institutes.find((i) => i.id === inspection?.instituteId);
  const inspector = data?.inspectors.find((i) => i.id === inspection?.inspectorId);
  const evidence = useMemo(() => (data?.evidence ?? []).filter((e) => e.inspectionId === id), [data, id]);
  const cameras = useMemo(() => (data?.cameras ?? []).filter((c) => c.instituteId === inspection?.instituteId), [data, inspection]);
  const rollups = useMemo(() => (data ? stateRollups(data) : []), [data]);

  if (!data || !inspection || !institute) {
    return <EmptyState title="Inspection not found" hint="The requested inspection record is not present in the demonstration dataset." action={<Link href="/inspections"><Btn size="sm">Back to inspections</Btn></Link>} />;
  }

  const isLive = ACTIVE.includes(inspection.status);
  const distance = Math.round(Math.sqrt(((inspector?.lat ?? institute.lat) - institute.lat) ** 2 + ((inspector?.lng ?? institute.lng) - institute.lng) ** 2) * 111 * 10) / 10;

  async function initiateVc() {
    setVcBusy(true);
    setMuted(false);
    setCameraOn(true);
    setScreenSharing(false);
    const res = await startVideoCall(inspection!.id);
    setVc(res);
    setVcBusy(false);
  }

  async function captureEvidenceInCall() {
    await advanceInspection(inspection!.id, "EVIDENCE_CAPTURE");
  }

  function addObservationPrompt() {
    const text = window.prompt("Add an observation for this inspection:");
    if (text && text.trim()) void addObservation(inspection!.id, text.trim());
  }

  function downloadReport() {
    const report = {
      inspectionId: inspection!.id, institute: institute!.name, state: institute!.stateName, district: institute!.districtName,
      status: inspection!.status, score: inspection!.score, riskBefore: inspection!.riskBefore, riskAfter: inspection!.riskAfter,
      evidenceCount: inspection!.evidenceCount, occupancyObserved: inspection!.occupancyObserved,
      durationMinutes: inspection!.durationMinutes, findings: inspection!.findings, generatedAt: new Date().toISOString(),
    };
    downloadFile(`${inspection!.id}-report.json`, JSON.stringify(report, null, 2), "application/json");
  }

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", institute.stateName, institute.districtName, institute.name, inspection.id]}
        title={`Inspection ${inspection.id}`}
        subtitle={`${inspection.reason} · ${inspection.inspectorName} · assigned ${formatDateTime(inspection.assignedAt)}`}
        actions={
          <>
            <DemoBadge />
            <InspectionStatusBadge status={inspection.status} />
            <Btn size="sm" variant="secondary" icon={<Camera size={12} />} onClick={() => router.push(`/live-monitoring?institute=${institute.id}`)}>CCTV</Btn>
            <Btn size="sm" variant="secondary" icon={<VideoIcon size={12} />} disabled={vcBusy} onClick={() => void initiateVc()}>{vcBusy ? "Starting…" : "Random VC"}</Btn>
          </>
        }
        meta={
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <StatusDot tone={isLive ? "blue" : "green"} label={isLive ? "Live field operation" : "Closed operation"} pulse={isLive} />
            <StatusDot tone={inspection.geofenceVerified ? "green" : "amber"} label={inspection.geofenceVerified ? "Geo-fence verified" : "Geo-fence pending"} />
            <StatusDot tone={inspection.locationHidden ? "amber" : "green"} label={inspection.locationHidden ? "Location withheld from institute" : "Location released to inspector"} />
            <span className="text-[11px] text-slate-500">Risk {inspection.riskBefore}{inspection.riskAfter ? ` → ${inspection.riskAfter}` : ""}</span>
          </div>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[300px_1fr_330px]">
        {/* workflow + inspector */}
        <div className="space-y-4">
          <Panel title="Inspection workflow" subtitle="Status streamed from the inspector mobile app">
            <WorkflowTimeline status={inspection.status} onAdvance={(next) => void advanceInspection(inspection.id, next as typeof inspection.status)} />
          </Panel>
          <Panel title="Assigned inspector" subtitle="Field officer profile">
            {inspector ? (
              <>
                <p className="text-[13px] font-semibold text-slate-800">{inspector.name}</p>
                <p className="text-[11px] text-slate-500">{inspector.id} · {inspector.region}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge tone={inspector.status === "ON_INSPECTION" ? "blue" : inspector.status === "ONLINE" ? "green" : "neutral"}>{inspector.status.replace(/_/g, " ")}</Badge>
                  <Badge tone="neutral">Integrity {inspector.integrityScore}</Badge>
                  <Badge tone="neutral">{inspector.inspectionsCompleted} completed</Badge>
                </div>
                <div className="mt-2.5 space-y-1.5">
                  <ProgressBar label="Evidence quality" value={inspector.evidenceQualityPct} tone="blue" height={5} />
                  <ProgressBar label="Avg inspection duration" value={Math.min(100, Math.round(inspector.avgInspectionMinutes / 2))} tone="navy" height={5} />
                </div>
                <p className="mt-2 text-[10.5px] leading-relaxed text-slate-500">{inspector.integrityNote}</p>
              </>
            ) : <EmptyState compact title="Inspector record unavailable" />}
          </Panel>
        </div>

        {/* main workspace */}
        <div className="space-y-4">
          <div className="card">
            <Tabs tabs={[
              { key: "live", label: "Live tracking" },
              { key: "findings", label: "Findings" },
              { key: "evidence", label: "Evidence", badge: evidence.length },
              { key: "cctv", label: "CCTV", badge: cameras.length },
              { key: "report", label: "Report" },
            ]} active={tab} onChange={setTab} />
            <div className="p-4">
              {tab === "live" && (
                <div className="space-y-3">
                  <MapCanvas
                    data={{ ...data, institutes: [institute, ...data.institutes.filter((i) => i.id !== institute.id).slice(0, 60)] }}
                    rollups={rollups}
                    layers={{ institutes: true, inspections: true, heatmap: false, inspectors: true, cctv: false, alerts: false, funds: false, beneficiaries: false, boundaries: true }}
                    focusInstituteId={institute.id}
                    onSelectInstitute={() => undefined}
                    height={380}
                  />
                  <div className="grid gap-2 sm:grid-cols-4">
                    {[
                      ["Assignment time", formatDateTime(inspection.assignedAt)],
                      ["Distance to institute", `${distance} km`],
                      ["ETA", inspection.etaMinutes ? `${inspection.etaMinutes} min` : "on site"],
                      ["Geo-fence", inspection.geofenceVerified ? "VERIFIED" : "NOT ENTERED"],
                    ].map(([l, v]) => (
                      <div key={l} className="rounded border border-slate-200 bg-slate-50/70 p-2.5">
                        <p className="eyebrow">{l}</p>
                        <p className="mt-0.5 text-[12px] font-semibold text-slate-800">{v}</p>
                      </div>
                    ))}
                  </div>
                  <AiPanel inspection={inspection} institute={institute} />
                </div>
              )}

              {tab === "findings" && (
                inspection.findings.length === 0 ? (
                  <EmptyState title="Findings pending" hint="Findings are recorded by the inspector during the field visit and validated against CCTV observation on submission." icon={<ClipboardCheck size={22} />} />
                ) : (
                  <div className="space-y-2">
                    {inspection.findings.map((f) => (
                      <div key={f.label} className={cn("rounded-lg border p-3", f.severity === "HIGH" ? "border-red-200 bg-red-50/60" : f.severity === "MEDIUM" ? "border-amber-200 bg-amber-50/60" : "border-slate-200")}>
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[12px] font-semibold text-slate-800">{f.label}</p>
                          <Badge tone={f.severity === "HIGH" ? "red" : f.severity === "MEDIUM" ? "amber" : f.severity === "LOW" ? "amber" : "green"}>{f.severity}</Badge>
                        </div>
                        <p className="mt-1 text-[11.5px] leading-relaxed text-slate-600">{f.text}</p>
                      </div>
                    ))}
                  </div>
                )
              )}

              {tab === "evidence" && (
                evidence.length === 0 ? (
                  <EmptyState title="No evidence captured yet" hint="Geo-tagged evidence will appear here in real time as the inspector captures it in the mobile application." icon={<FileText size={22} />} />
                ) : (
                  <div className="space-y-3">
                    {evidence.map((e) => (
                      <div key={e.id} className="rounded-lg border border-slate-200 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-[12.5px] font-semibold text-gov-navy-900">{e.id}</p>
                            <p className="text-[10.5px] text-slate-500">{e.type.replace(/_/g, " ")} · {e.inspectorName} · {formatDateTime(e.capturedAt)}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge tone={e.status === "VERIFIED" ? "green" : e.status === "FLAGGED" ? "red" : "amber"}>{e.status.replace(/_/g, " ")}</Badge>
                            <Badge tone="neutral">Integrity {e.integrityScore}%</Badge>
                          </div>
                        </div>
                        <div className="mt-2"><EvidenceChain integrityScore={e.integrityScore} status={e.status} /></div>
                        <p className="mt-2 font-mono text-[10px] text-slate-400">{e.hash}</p>
                      </div>
                    ))}
                  </div>
                )
              )}

              {tab === "cctv" && (
                <div className="space-y-2">
                  <p className="text-[11.5px] text-slate-600">CCTV observation compared against inspector count at the time of visit.</p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {cameras.map((c) => (
                      <div key={c.id} className="rounded border border-slate-200 p-2.5">
                        <p className="text-[11.5px] font-semibold text-slate-800">{c.label} · {c.zone.replace(/_/g, " ")}</p>
                        <p className="text-[10.5px] text-slate-500">AI count {c.headcount} · reported {c.reportedAttendance}</p>
                        <div className="mt-1.5"><ProgressBar value={Math.round((c.headcount / Math.max(1, c.capacity)) * 100)} tone="blue" height={5} /></div>
                      </div>
                    ))}
                    {cameras.length === 0 && <EmptyState compact title="No CCTV registered" />}
                  </div>
                </div>
              )}

              {tab === "report" && (
                <div className="space-y-3">
                  {inspection.status === "ASSIGNED" || inspection.status === "EN_ROUTE" ? (
                    <EmptyState title="Report pending" hint="The inspection report is generated after evidence capture and AI comparison are complete." icon={<FileText size={22} />} />
                  ) : (
                    <>
                      <div className="grid gap-2 sm:grid-cols-4">
                        {[
                          ["Inspection score", inspection.score ? `${inspection.score}/100` : "—"],
                          ["Risk before", String(inspection.riskBefore)],
                          ["Risk after", inspection.riskAfter ? String(inspection.riskAfter) : "pending"],
                          ["Evidence items", String(inspection.evidenceCount)],
                        ].map(([l, v]) => (
                          <div key={l} className="rounded border border-slate-200 p-2.5"><p className="eyebrow">{l}</p><p className="tabular mt-0.5 text-[15px] font-semibold text-slate-900">{v}</p></div>
                        ))}
                      </div>
                      <Panel title="Recommended administrative action" subtitle="Generated by the action-recommendation engine">
                        <p className="text-[12.5px] leading-relaxed text-slate-700">
                          {inspection.riskAfter && inspection.riskAfter > 70
                            ? "Potential reporting inconsistency verified on site. Recommended: conditional continuation of grant with quarterly review, enhanced CCTV monitoring and re-inspection within 60 days."
                            : "Observations are broadly consistent with reported data. Recommended: routine monitoring cycle with annual verification."}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Btn size="sm" variant="navy" disabled={inspection.status === "CLOSED"} onClick={() => void advanceInspection(inspection.id, "CLOSED")}>
                            {inspection.status === "CLOSED" ? "Recommendation approved" : "Approve recommendation"}
                          </Btn>
                          <Btn size="sm" variant="secondary" onClick={() => void escalateInspection(inspection.id)}>Escalate to state</Btn>
                          <Btn size="sm" variant="ghost" onClick={downloadReport}>Download report</Btn>
                        </div>
                      </Panel>
                      <KeyValue cols={3} items={[
                        { label: "Occupancy observed", value: inspection.occupancyObserved ? formatNumber(inspection.occupancyObserved) : "—" },
                        { label: "Duration", value: `${inspection.durationMinutes} min` },
                        { label: "Video conference", value: inspection.vcInitiated ? "Conducted" : "Not conducted" },
                      ]} />
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* right rail */}
        <div className="space-y-4">
          <Panel title="Institute snapshot">
            <KeyValue cols={1} items={[
              { label: "Institute", value: <InstituteLink id={institute.id} name={institute.name} /> },
              { label: "Location", value: `${institute.districtName}, ${institute.stateName}` },
              { label: "Risk score", value: `${institute.riskScore} / 100` },
              { label: "Ground truth", value: `${institute.groundTruthScore} / 100` },
              { label: "Reported attendance", value: formatNumber(institute.attendanceReported) },
              { label: "CCTV observed", value: formatNumber(institute.attendanceCctv) },
            ]} />
            <div className="mt-2 flex flex-wrap gap-2">
              <Link href={`/institutes/${institute.id}`}><Btn size="xs" variant="secondary">Digital twin</Btn></Link>
              <Link href={`/risk?state=${institute.stateCode}`}><Btn size="xs" variant="ghost">Risk register</Btn></Link>
            </div>
          </Panel>

          <Panel title="Verification checks">
            <ul className="space-y-2 text-[11.5px]">
              {[
                ["Assignment generated", true],
                ["Inspector notified", true],
                ["GPS tracking active", isLive],
                ["Geo-fence verified", inspection.geofenceVerified],
                ["Evidence hashed", evidence.length > 0],
                ["AI comparison complete", inspection.riskAfter !== null],
                ["Report generated", inspection.status === "REPORT_SUBMITTED" || inspection.status === "CLOSED"],
              ].map(([label, done]) => (
                <li key={String(label)} className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">{String(label)}</span>
                  <Badge tone={done ? "green" : "neutral"}>{done ? "DONE" : "PENDING"}</Badge>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Audit trail" subtitle="Actions recorded for this inspection">
            <ol className="space-y-2">
              {(data.auditEvents.filter((a) => a.entityId === inspection.id || a.entityId === institute.id).slice(0, 8).length
                ? data.auditEvents.filter((a) => a.entityId === inspection.id || a.entityId === institute.id).slice(0, 8)
                : [{ id: "0", at: inspection.assignedAt, user: "Dr. A. Raghavan, IAS", role: "NATIONAL_ADMIN", action: "Inspector assigned", entity: "INSPECTION", entityId: inspection.id, status: "SUCCESS", ip: "10.24.11.8" }]
              ).map((a) => (
                <li key={a.id} className="border-b border-dashed border-slate-100 pb-1.5">
                  <p className="text-[11.5px] font-semibold text-slate-700">{a.action}</p>
                  <p className="text-[10px] text-slate-500">{a.user} · {relativeTime(a.at, new Date("2026-02-18T10:30:00Z").getTime())}</p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>

      {/* Random VC modal */}
      {vc && (
        <Modal open onClose={() => setVc(null)} width="max-w-3xl" title={`Random video conference · ${String(vc.sessionId ?? "")}`} subtitle={`${inspection.id} · location verified · ${formatDateTime(new Date().toISOString())}`}>
          <div className="grid gap-3 sm:grid-cols-3">
            {((vc.participants as { id: string; name: string; role: string }[]) ?? []).map((p, i) => (
              <div key={p.id} className="overflow-hidden rounded-lg border border-slate-200">
                <div className="grid-lines relative flex h-32 items-center justify-center bg-gov-navy-900">
                  {i === 0 && <span className="dot dot-live absolute left-2 top-2 bg-red-500" />}
                  <div className="flex flex-col items-center text-white/70">
                    <VideoIcon size={20} />
                    <span className="mt-1 text-[10.5px] font-semibold uppercase tracking-[0.08em]">{p.role}</span>
                  </div>
                </div>
                <div className="p-2">
                  <p className="text-[11.5px] font-semibold text-slate-800">{p.name}</p>
                  <p className="text-[10px] text-slate-500">Connected · simulated stream</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Btn size="sm" variant={muted ? "danger" : "secondary"} icon={<Mic size={12} />} onClick={() => setMuted((m) => !m)}>{muted ? "Unmute" : "Mute"}</Btn>
            <Btn size="sm" variant={cameraOn ? "secondary" : "danger"} icon={<VideoIcon size={12} />} onClick={() => setCameraOn((c) => !c)}>{cameraOn ? "Camera" : "Camera off"}</Btn>
            <Btn size="sm" variant={screenSharing ? "primary" : "secondary"} icon={<ScreenShare size={12} />} onClick={() => setScreenSharing((s) => !s)}>{screenSharing ? "Stop sharing" : "Screen"}</Btn>
            <Btn size="sm" variant="primary" icon={<FileText size={12} />} onClick={() => void captureEvidenceInCall()}>Capture evidence</Btn>
            <Btn size="sm" variant="secondary" icon={<Bot size={12} />} onClick={addObservationPrompt}>Add observation</Btn>
            <Btn size="sm" variant="danger" icon={<PhoneOff size={12} />} onClick={() => setVc(null)}>End call</Btn>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <div className="rounded border border-emerald-200 bg-emerald-50 p-2.5"><p className="eyebrow text-emerald-700">Location verified</p><p className="text-[11.5px] font-semibold text-emerald-900">Geo-fence match confirmed</p></div>
            <div className="rounded border border-slate-200 p-2.5"><p className="eyebrow">Inspection ID</p><p className="text-[11.5px] font-semibold text-slate-800">{inspection.id}</p></div>
            <div className="rounded border border-slate-200 p-2.5"><p className="eyebrow">Timestamp</p><p className="text-[11.5px] font-semibold text-slate-800">{formatDateTime(new Date().toISOString())}</p></div>
          </div>
          <p className="mt-2 text-[10px] text-slate-400">Simulated WebRTC session for prototype demonstration. Production uses a DTLS-SRTP SFU with WORM recording into the evidence vault.</p>
        </Modal>
      )}
    </div>
  );
}

function AiPanel({ inspection, institute }: { inspection: { occupancyObserved: number | null; status: string; riskBefore: number; riskAfter: number | null }; institute: { attendanceReported: number; attendanceCctv: number; districtName: string } }) {
  const observed = inspection.occupancyObserved ?? institute.attendanceCctv;
  return (
    <Panel title="AI comparison" subtitle="Reported vs observed during the inspection window">
      <div className="grid gap-3 sm:grid-cols-4">
        {[
          ["Reported", institute.attendanceReported],
          ["CCTV observed", institute.attendanceCctv],
          ["Inspector count", observed],
          ["Deviation", `${Math.round(((institute.attendanceReported - observed) / Math.max(1, institute.attendanceReported)) * 100)}%`],
        ].map(([l, v]) => (
          <div key={String(l)} className="rounded border border-slate-200 p-2.5">
            <p className="eyebrow">{String(l)}</p>
            <p className="tabular mt-0.5 text-[17px] font-semibold text-slate-900">{String(v)}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-start gap-2 rounded border border-amber-200 bg-amber-50 p-2.5">
        <ShieldAlert size={14} className="mt-[2px] flex-none text-amber-600" />
        <p className="text-[11.5px] leading-relaxed text-amber-900">
          Potential mismatch identified between reported attendance and both CCTV and inspector observation. Verification of
          attendance registers is recommended. This is a decision-support signal and not a finding of wrongdoing.
        </p>
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-[10.5px] text-slate-500">
        <span className="flex items-center gap-1"><MapPin size={11} /> {institute.districtName}</span>
        <span className="flex items-center gap-1"><Crosshair size={11} /> Geo-verified</span>
        <span className="flex items-center gap-1"><Radio size={11} /> Mobile sync live</span>
      </div>
    </Panel>
  );
}
