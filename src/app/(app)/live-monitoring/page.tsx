"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useAppStore } from "@/store/app-store";
import type { Camera } from "@/lib/types";
import { AiNotice, Badge, Btn, DemoBadge, EmptyState, KeyValue, Modal, PageHeader, Panel, ProgressBar, Select, StatusDot } from "@/components/ui/kit";
import { BarsChart, TrendChart } from "@/components/ui/charts";
import { SimulatedCctv } from "@/components/cctv/SimulatedCctv";
import { LiveCctv, LiveCctvCard } from "@/components/cctv/LiveCctv";
import { cn } from "@/lib/utils";
import { AlertTriangle, Camera as CameraIcon, Cpu, Radio, Signal, Video, WifiOff } from "lucide-react";

/** Sentinel camera ID for the real AI engine feed */
const AI_ENGINE_CAMERA_ID = "CAM-AI-ENGINE";

const ANOMALY_LABEL: Record<string, { label: string; tone: "red" | "amber" | "blue" }> = {
  ATTENDANCE_MISMATCH: { label: "Attendance mismatch", tone: "red" },
  CAMERA_OFFLINE: { label: "Camera offline", tone: "red" },
  EMPTY_DURING_OPERATING_HOURS: { label: "Empty during operating hours", tone: "amber" },
  OVERCAPACITY: { label: "Crowding detected", tone: "amber" },
};

export function CctvLiveModal({ cameraId, onClose }: { cameraId: string | null; onClose: () => void }) {
  const { data } = useAppStore();
  const camera = data?.cameras.find((c) => c.id === cameraId) ?? null;
  const institute = data?.institutes.find((i) => i.id === camera?.instituteId);
  const [streamInfo, setStreamInfo] = useState<Record<string, unknown> | null>(null);

  async function loadStream(id: string) {
    const res = await fetch(`/api/cctv/${id}/stream`);
    setStreamInfo(await res.json());
  }

  /* ── AI Engine dedicated modal ─────────────────────────────────────────── */
  if (cameraId === AI_ENGINE_CAMERA_ID) {
    return (
      <Modal
        open
        onClose={onClose}
        width="max-w-6xl"
        title="AI Engine · Real-Time YOLOv8 Person Detection"
        subtitle="CAM-AI-ENGINE · Hope Foundation · IP Webcam 192.168.0.194:8080 · YOLOv8n (:8082)"
        actions={<Badge tone="green">● LIVE FEED</Badge>}
      >
        <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
          <div className="space-y-3">
            <LiveCctv height={370} />
            <div className="flex flex-wrap items-center gap-2 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1.5">
              <Radio size={13} className="text-emerald-600" />
              <p className="text-[11px] font-semibold text-emerald-900">REAL AI ENGINE FEED — YOLOv8 person detection running on your IP Webcam stream</p>
              <span className="ml-auto text-[10px] text-emerald-800">Pipeline: IP Webcam → OpenCV → YOLOv8 → MJPEG (:8082)</span>
            </div>
          </div>
          <div className="space-y-3">
            <Panel title="AI vision pipeline" subtitle="Real-time person detection on live video">
              <ol className="space-y-1.5 text-[11.5px] text-slate-600">
                {["IP Webcam (192.168.0.194:8080)", "OpenCV VideoCapture", "YOLOv8n person detection", "Bounding box annotation", "MJPEG stream encoding (:8082)", "Telemetry POST to dashboard", "Live dashboard overlay"].map((s, i) => (
                  <li key={s} className="flex items-center gap-2">
                    <span className="grid h-5 w-5 flex-none place-items-center rounded-full bg-emerald-700 text-[9.5px] font-bold text-white">{i + 1}</span>
                    {s}
                    {i === 2 && <Cpu size={11} className="text-emerald-500" />}
                  </li>
                ))}
              </ol>
              <div className="mt-2.5 space-y-1.5 border-t border-slate-100 pt-2.5">
                <StatusDot tone="green" label="AI vision ACTIVE" pulse />
                <StatusDot tone="blue" label="YOLOv8n — nano model for real-time speed" />
                <StatusDot tone="slate" label="Confidence threshold: 35%" />
              </div>
            </Panel>
            <Panel title="Stream configuration" subtitle="AI engine connection details">
              <KeyValue cols={2} items={[
                { label: "Source", value: "IP Webcam" },
                { label: "Source URL", value: "192.168.0.194:8080" },
                { label: "Model", value: "YOLOv8n" },
                { label: "MJPEG port", value: "8082" },
                { label: "Detection class", value: "Person (class 0)" },
                { label: "Telemetry interval", value: "~1.5s" },
              ]} />
            </Panel>
            <AiNotice>
              This is a real AI detection feed from your IP Webcam. The YOLOv8 engine detects persons with bounding boxes
              and confidence scores. No facial recognition or personal identification is performed.
            </AiNotice>
          </div>
        </div>
      </Modal>
    );
  }

  if (!cameraId || !camera) return null;

  const anomaly = camera.anomaly ? ANOMALY_LABEL[camera.anomaly] : null;
  const mismatch = Math.max(0, camera.reportedAttendance - camera.headcount);

  return (
    <Modal
      open
      onClose={onClose}
      width="max-w-6xl"
      title={`${camera.instituteName} · ${camera.label}`}
      subtitle={`${camera.id} · ${camera.zone.replace(/_/g, " ")} · ${camera.districtName}, ${camera.stateName}`}
      actions={
        <>
          {camera.online ? <Badge tone="green">● LIVE</Badge> : <Badge tone="red">OFFLINE</Badge>}
          <Btn size="xs" variant="secondary" icon={<Signal size={11} />} onClick={() => void loadStream(camera.id)}>Stream descriptor</Btn>
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-3">
          {cameraId === AI_ENGINE_CAMERA_ID ? (
            <>
              <LiveCctv height={330} />
              <div className="flex flex-wrap items-center gap-2 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1.5">
                <Radio size={13} className="text-emerald-600" />
                <p className="text-[11px] font-semibold text-emerald-900">REAL AI ENGINE FEED — YOLOv8 person detection on IP Webcam stream (192.168.0.194:8080)</p>
                <span className="ml-auto text-[10px] text-emerald-800">Pipeline: IP Webcam → YOLOv8 → MJPEG (:8082)</span>
              </div>
            </>
          ) : (
            <>
              <SimulatedCctv camera={camera} height={330} />
              <div className="flex flex-wrap items-center gap-2 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5">
                <AlertTriangle size={13} className="text-amber-600" />
                <p className="text-[11px] font-semibold text-amber-900">SIMULATED FEED — demonstration render, not a government CCTV stream.</p>
                <span className="ml-auto text-[10px] text-amber-800">Production: RTSP → media gateway → WebRTC (HLS fallback)</span>
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["AI headcount", camera.headcount, "text-sky-700"],
              ["Peak", camera.peakHeadcount, "text-slate-800"],
              ["Average", camera.avgHeadcount, "text-slate-800"],
              ["Occupancy", `${Math.round((camera.headcount / Math.max(1, camera.capacity)) * 100)}%`, camera.headcount / camera.capacity > 0.9 ? "text-red-700" : "text-emerald-700"],
            ].map(([l, v, tone]) => (
              <div key={String(l)} className="rounded border border-slate-200 bg-slate-50/70 p-2">
                <p className="eyebrow">{String(l)}</p>
                <p className={cn("tabular text-[17px] font-semibold", String(tone))}>{String(v)}</p>
              </div>
            ))}
          </div>

          <Panel title="Temporal analytics" subtitle="Observed occupancy across the operating day" dense>
            <div className="p-3">
              <TrendChart data={camera.occupancyTrend.map((t) => ({ name: t.hour, "AI observed": t.count }))} keys={["AI observed"]} colors={["#0EA5E9"]} height={168} area />
            </div>
          </Panel>

          {streamInfo && (
            <Panel title="Stream descriptor (API)" subtitle={`GET /api/cctv/${camera.id}/stream`} dense>
              <pre className="scroll-thin max-h-64 overflow-auto p-3 text-[10.5px] leading-relaxed text-slate-600">{JSON.stringify(streamInfo, null, 2)}</pre>
            </Panel>
          )}
        </div>

        <div className="space-y-3">
          <Panel title="AI vision pipeline" subtitle="Person detection → tracking → occupancy → anomaly">
            <ol className="space-y-1.5 text-[11.5px] text-slate-600">
              {["RTSP stream (simulated)", "Video stream gateway", "Frame sampling", "AI object detection", "Person detection", "Object tracking", "Occupancy analytics", "Temporal analytics", "Anomaly detection", "Dashboard insight"].map((s, i) => (
                <li key={s} className="flex items-center gap-2">
                  <span className="grid h-5 w-5 flex-none place-items-center rounded-full bg-gov-navy-900 text-[9.5px] font-bold text-white">{i + 1}</span>
                  {s}
                  {i === 3 && <Cpu size={11} className="text-gov-blue-600" />}
                </li>
              ))}
            </ol>
            <div className="mt-2.5 space-y-1.5 border-t border-slate-100 pt-2.5">
              <StatusDot tone={camera.aiVision === "ACTIVE" ? "green" : "red"} label={`AI vision ${camera.aiVision.toLowerCase()}`} pulse={camera.aiVision === "ACTIVE"} />
              <StatusDot tone="blue" label={`Detection confidence ${(camera.detectionConfidence * 100).toFixed(0)}%`} />
              <StatusDot tone="slate" label={`${Math.min(camera.headcount, 16)} tracked IDs in frame`} />
            </div>
          </Panel>

          <Panel title="Report vs observed" subtitle="Institution-reported attendance against AI observation">
            <div className="space-y-2.5">
              <ProgressBar label="Reported attendance (per camera share)" value={Math.min(100, (camera.reportedAttendance / Math.max(1, camera.capacity)) * 100)} tone="navy" />
              <ProgressBar label="AI observed occupancy" value={Math.round((camera.headcount / Math.max(1, camera.capacity)) * 100)} tone="blue" />
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
              {[["Reported", camera.reportedAttendance], ["Observed", camera.headcount], ["Mismatch", mismatch]].map(([l, v]) => (
                <div key={String(l)} className="rounded border border-slate-200 py-1.5">
                  <p className="eyebrow">{String(l)}</p>
                  <p className={cn("tabular text-[16px] font-semibold", String(l) === "Mismatch" && mismatch > 12 ? "text-red-700" : "text-slate-900")}>{String(v)}</p>
                </div>
              ))}
            </div>
            {anomaly ? (
              <div className={cn("mt-2.5 rounded border p-2.5 text-[11px] leading-relaxed", anomaly.tone === "red" ? "border-red-200 bg-red-50 text-red-900" : "border-amber-200 bg-amber-50 text-amber-900")}>
                <p className="font-bold">{anomaly.label} — potential anomaly</p>
                <p className="mt-0.5">Observed occupancy is {Math.round((mismatch / Math.max(1, camera.reportedAttendance)) * 100)}% below reported attendance in the same window. Verification required.</p>
                <p className="mt-1 text-[10px] opacity-80">Evidence: {camera.id}, {camera.label} · decision-support signal only.</p>
              </div>
            ) : (
              <p className="mt-2.5 rounded border border-emerald-200 bg-emerald-50 p-2 text-[11px] text-emerald-900">No occupancy anomaly flagged for this camera in the current window.</p>
            )}
          </Panel>

          <Panel title="Camera health" subtitle="Stream, inference and connectivity">
            <KeyValue cols={2} items={[
              { label: "Stream status", value: camera.streamStatus },
              { label: "FPS", value: camera.fps.toFixed(1) },
              { label: "Latency", value: `${camera.latencyMs} ms` },
              { label: "Quality", value: camera.quality.replace("_", " ") },
              { label: "Last frame", value: camera.online ? `${camera.lastFrameSecondsAgo}s ago` : `${camera.lastOnlineMinutesAgo} min ago` },
              { label: "Zone", value: camera.zone.replace(/_/g, " ") },
            ]} />
            {institute && (
              <div className="mt-2.5 flex flex-wrap gap-2 border-t border-slate-100 pt-2.5">
                <Link href={`/institutes/${institute.id}`}><Btn size="xs" variant="secondary">Institute twin</Btn></Link>
                <Link href={`/institutes/${institute.id}#cctv`}><Btn size="xs" variant="ghost">All cameras</Btn></Link>
                <Link href={`/inspections?new=1&institute=${institute.id}`}><Btn size="xs" variant="danger">Surprise inspection</Btn></Link>
              </div>
            )}
          </Panel>

          <AiNotice>
            Detection covers person presence, occupancy counting and deviation from reported attendance. The system does not attempt to
            identify individuals or infer intent. Outputs are decision-support signals requiring field verification.
          </AiNotice>
        </div>
      </div>
      <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <p className="eyebrow mb-1.5">Zone analytics · institution-defined areas</p>
        <div className="flex flex-wrap gap-1.5">
          {[...new Set((data?.cameras ?? []).filter((c) => c.instituteId === camera.instituteId).map((c) => c.zone))].map((z) => {
            const zoneCameras = (data?.cameras ?? []).filter((c) => c.instituteId === camera.instituteId && c.zone === z);
            const people = zoneCameras.reduce((sum, c) => sum + c.headcount, 0);
            return (
              <span key={z} className="rounded border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-700">
                {z.replace(/_/g, " ")} · {people} persons · {zoneCameras.length} cam
              </span>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}

export default function LiveMonitoringPage() {
  const { data, tick } = useAppStore();
  const [status, setStatus] = useState("ALL");
  const [state, setState] = useState("ALL");
  const [search, setSearch] = useState("");
  const [openCamera, setOpenCamera] = useState<string | null>(null);

  const cameras = useMemo(() => {
    let rows = data?.cameras ?? [];
    if (state !== "ALL") rows = rows.filter((c) => data?.institutes.find((i) => i.id === c.instituteId)?.stateCode === state);
    if (status === "LIVE") rows = rows.filter((c) => c.online);
    if (status === "OFFLINE") rows = rows.filter((c) => !c.online);
    if (status === "MISMATCH") rows = rows.filter((c) => c.anomaly === "ATTENDANCE_MISMATCH");
    if (status === "EMPTY") rows = rows.filter((c) => c.anomaly === "EMPTY_DURING_OPERATING_HOURS");
    if (search) rows = rows.filter((c) => `${c.instituteName} ${c.id} ${c.districtName}`.toLowerCase().includes(search.toLowerCase()));
    return rows.slice(0, 48);
  }, [data, status, state, search, tick]);

  const stats = useMemo(() => {
    const all = data?.cameras ?? [];
    return {
      total: all.length,
      live: all.filter((c) => c.online).length,
      offline: all.filter((c) => !c.online).length,
      ai: all.filter((c) => c.aiVision === "ACTIVE").length,
      mismatch: all.filter((c) => c.anomaly === "ATTENDANCE_MISMATCH").length,
      headcount: all.reduce((s, c) => s + c.headcount, 0),
      reported: all.reduce((s, c) => s + c.reportedAttendance, 0),
    };
  }, [data, tick]);

  const zoneAgg = useMemo(() => {
    const map = new Map<string, { count: number; people: number }>();
    (data?.cameras ?? []).forEach((c) => {
      const entry = map.get(c.zone) ?? { count: 0, people: 0 };
      entry.count += 1; entry.people += c.headcount;
      map.set(c.zone, entry);
    });
    return [...map.entries()].map(([zone, v]) => ({ name: zone.replace(/_/g, " "), value: v.people, cameras: v.count })).sort((a, b) => b.value - a.value);
  }, [data, tick]);

  if (!data) return <div className="skeleton h-[70vh]" />;

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", "Live Monitoring"]}
        title="Live Monitoring Center"
        subtitle="AI CCTV vision across registered streams — person detection, occupancy analytics, zone analytics and attendance reconciliation."
        actions={<><DemoBadge /><Badge tone="amber">SIMULATED FEEDS</Badge><Btn size="sm" variant="secondary" icon={<Radio size={12} />} onClick={() => setOpenCamera(data.cameras.find((c) => c.anomaly === "ATTENDANCE_MISMATCH")?.id ?? data.cameras[0].id)}>Open flagged camera</Btn></>}
      />

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Registered streams", value: stats.total, tone: "navy" as const, icon: <CameraIcon size={14} /> },
          { label: "Live now", value: stats.live, tone: "green" as const, icon: <Video size={14} /> },
          { label: "Offline", value: stats.offline, tone: "red" as const, icon: <WifiOff size={14} /> },
          { label: "AI vision active", value: stats.ai, tone: "blue" as const, icon: <Cpu size={14} /> },
          { label: "Attendance mismatch", value: stats.mismatch, tone: "amber" as const, icon: <AlertTriangle size={14} /> },
          { label: "AI observed persons", value: stats.headcount, tone: "purple" as const, icon: <Radio size={14} /> },
        ].map((s) => (
          <div key={s.label} className="card card-hover p-3">
            <div className="flex items-center justify-between"><p className="eyebrow">{s.label}</p><span className="text-slate-300">{s.icon}</span></div>
            <p className="tabular mt-1.5 text-[22px] font-semibold text-slate-900">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className="space-y-3">
          <div className="card flex flex-wrap items-center gap-2 p-2.5">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search institute, camera ID or district…"
              className="min-w-[220px] flex-1 rounded border border-slate-200 px-2.5 py-1.5 text-[12px] outline-none focus:border-gov-blue-400"
              aria-label="Search cameras"
            />
            <div className="flex flex-wrap gap-1.5">
              {[
                ["ALL", "All"], ["LIVE", "Live"], ["OFFLINE", "Offline"], ["MISMATCH", "Mismatch"], ["EMPTY", "Empty rooms"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setStatus(key)}
                  className={cn("rounded px-2 py-1 text-[10.5px] font-bold uppercase tracking-[0.05em]", status === key ? "bg-gov-navy-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200")}
                >
                  {label}
                </button>
              ))}
            </div>
            <Select label="State" value={state} onChange={setState} options={[{ value: "ALL", label: "All states" }, ...data.states.map((s) => ({ value: s.code, label: s.name }))]} />
          </div>

          {/* ── AI Engine Real Feed Card (always shown at top) ── */}
          <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
            <LiveCctvCard onOpen={() => setOpenCamera(AI_ENGINE_CAMERA_ID)} />
          </div>

          {cameras.length === 0 ? (
            <EmptyState title="No CCTV connection matches this filter" hint="Adjust the state, status or search filter. Offline cameras retain their last known health snapshot." icon={<WifiOff size={22} />} />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {cameras.map((c) => <CctvCard key={c.id} camera={c} onOpen={setOpenCamera} />)}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Panel title="AI occupancy by zone" subtitle="Person counts aggregated across institution-defined zones">
            <BarsChart data={zoneAgg} horizontal color="#0EA5E9" height={210} />
          </Panel>
          <Panel title="Attendance reconciliation" subtitle="National aggregate across all live cameras">
            <div className="grid grid-cols-3 gap-2 text-center">
              {[["Reported", stats.reported], ["Observed", stats.headcount], ["Deviation", `${Math.round(((stats.reported - stats.headcount) / Math.max(1, stats.reported)) * 100)}%`]].map(([l, v]) => (
                <div key={String(l)} className="rounded border border-slate-200 py-2">
                  <p className="eyebrow">{String(l)}</p>
                  <p className="tabular text-[16px] font-semibold text-slate-900">{String(v)}</p>
                </div>
              ))}
            </div>
            <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500">
              Aggregate deviation drives the national attendance-consistency dimension of the Ground Truth Score. Deviation is a
              review trigger, not a conclusion.
            </p>
          </Panel>
          <Panel title="Detection capability" subtitle="What the vision engine measures">
            <ul className="space-y-1.5 text-[11.5px] text-slate-600">
              {["Person detection with bounding boxes", "People counting and occupancy", "Object tracking to prevent double counting", "Zone-wise occupancy", "Temporal occupancy trends", "Deviation from reported attendance", "Camera offline / empty room / crowding flags"].map((f) => (
                <li key={f} className="flex gap-2"><span className="mt-[6px] h-1 w-1 flex-none rounded-full bg-gov-blue-500" />{f}</li>
              ))}
            </ul>
            <AiNotice>
              The engine does not perform facial recognition, emotion detection or behaviour classification. No personally
              identifiable data is stored from CCTV analysis.
            </AiNotice>
          </Panel>
        </div>
      </div>

      <CctvLiveModal cameraId={openCamera} onClose={() => setOpenCamera(null)} />
    </div>
  );
}

function CctvCard({ camera, onOpen }: { camera: Camera; onOpen: (id: string) => void }) {
  const mismatch = Math.max(0, camera.reportedAttendance - camera.headcount);
  const anomaly = camera.anomaly ? ANOMALY_LABEL[camera.anomaly] : null;
  return (
    <div className="card card-hover overflow-hidden">
      <SimulatedCctv camera={camera} height={172} />
      <div className="p-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link href={`/institutes/${camera.instituteId}`} className="block truncate text-[12px] font-semibold text-gov-navy-900 hover:underline">{camera.instituteName}</Link>
            <p className="truncate text-[10.5px] text-slate-500">{camera.districtName} · {camera.id} · {camera.zone.replace(/_/g, " ")}</p>
          </div>
          {camera.online ? <Badge tone="green">● LIVE</Badge> : <Badge tone="red">OFFLINE</Badge>}
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
          {[
            ["AI count", camera.headcount],
            ["Claimed", camera.reportedAttendance],
            ["Mismatch", mismatch],
          ].map(([l, v]) => (
            <div key={String(l)} className="rounded border border-slate-200 bg-slate-50/70 py-1">
              <p className="text-[9px] font-bold uppercase tracking-[0.05em] text-slate-400">{String(l)}</p>
              <p className={cn("tabular text-[14px] font-semibold", String(l) === "Mismatch" && mismatch > 12 ? "text-red-700" : "text-slate-800")}>{String(v)}</p>
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-[10px] text-slate-400">{camera.online ? `Last frame ${camera.lastFrameSecondsAgo}s ago · ${camera.fps.toFixed(0)} FPS` : `Last online ${camera.lastOnlineMinutesAgo} min ago`}</span>
          <Btn size="xs" variant="secondary" icon={<Video size={11} />} onClick={() => onOpen(camera.id)}>OPEN LIVE VIEW</Btn>
        </div>
        {anomaly && (
          <p className={cn("mt-2 rounded border px-2 py-1 text-[10.5px] font-semibold", anomaly.tone === "red" ? "border-red-200 bg-red-50 text-red-800" : "border-amber-200 bg-amber-50 text-amber-800")}>
            {anomaly.label} — {camera.anomaly === "CAMERA_OFFLINE" ? "observation coverage reduced" : "verification required"}
          </p>
        )}
      </div>
    </div>
  );
}
