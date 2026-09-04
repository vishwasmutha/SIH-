"use client";

import { useMemo } from "react";
import { useAppStore } from "@/store/app-store";
import { Badge, DataTable, DemoBadge, KpiCard, PageHeader, Panel, ProgressBar, StatusDot } from "@/components/ui/kit";
import { TrendChart } from "@/components/ui/charts";
import { formatNumber, relativeTime } from "@/lib/utils";
import { Activity, Database, Radio, ShieldCheck } from "lucide-react";

export default function SystemHealthPage() {
  const { data, tick } = useAppStore();

  const latency = useMemo(() => {
    const base = ["10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00"];
    return base.map((h, i) => ({ name: h, "API p95 (ms)": 70 + ((i * 13) % 40), "CCTV gateway (ms)": 380 + ((i * 37) % 180) }));
  }, []);

  if (!data) return <div className="skeleton h-[70vh]" />;

  const healthy = data.services.filter((s) => s.status === "HEALTHY").length;
  const warning = data.services.filter((s) => s.status === "WARNING").length;
  const avgUptime = Math.round((data.services.reduce((s, x) => s + x.uptimePct, 0) / data.services.length) * 100) / 100;

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", "System Health"]}
        title="Platform System Health"
        subtitle="Operational status of API, database, CCTV gateway, mobile sync, AI engine, WebRTC signalling, notification, map, storage and reconciliation services."
        actions={<><DemoBadge /><Badge tone="green">All critical services operational</Badge></>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard label="Services monitored" value={data.services.length} tone="navy" icon={<Activity size={14} />} interactive={false} />
        <KpiCard label="Healthy" value={healthy} tone="green" interactive={false} />
        <KpiCard label="Warning" value={warning} tone="amber" interactive={false} />
        <KpiCard label="Avg uptime" value={`${avgUptime}%`} tone="blue" interactive={false} />
        <KpiCard label="Mobile devices" value={286} tone="purple" icon={<Radio size={14} />} interactive={false} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Panel title="Service status" subtitle="Live component health across regions" dense>
          <DataTable
            rows={data.services}
            maxHeight={420}
            keyOf={(s) => s.key}
            columns={[
              { key: "name", header: "Service", render: (s) => (
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-800">{s.name}</p>
                  <p className="truncate text-[10.5px] text-slate-500">{s.detail}</p>
                </div>
              ) },
              { key: "status", header: "Status", render: (s) => <Badge tone={s.status === "HEALTHY" ? "green" : s.status === "WARNING" ? "amber" : "red"}>{s.status}</Badge>, sortValue: (s) => s.status },
              { key: "uptime", header: "Uptime (30d)", render: (s) => (
                <div className="w-28">
                  <span className="tabular text-[11.5px] font-semibold">{s.uptimePct}%</span>
                  <div className="mt-0.5"><ProgressBar value={s.uptimePct} tone={s.uptimePct > 99.5 ? "green" : s.uptimePct > 98 ? "amber" : "red"} height={3} /></div>
                </div>
              ), sortValue: (s) => s.uptimePct },
              { key: "latency", header: "Latency", render: (s) => <span className="tabular">{s.latencyMs} ms</span>, sortValue: (s) => s.latencyMs },
              { key: "region", header: "Region", render: (s) => s.region },
            ]}
          />
        </Panel>

        <div className="space-y-4">
          <Panel title="Live indicators">
            <div className="space-y-2">
              <StatusDot tone="green" label="API gateway · operational" pulse />
              <StatusDot tone="green" label="PostgreSQL + PostGIS · primary healthy" />
              <StatusDot tone="amber" label="CCTV gateway · 78 streams offline" />
              <StatusDot tone="green" label={`Inspector mobile sync · ${formatNumber(data.inspectors.filter((i) => i.status !== "OFFLINE").length)} devices connected`} pulse />
              <StatusDot tone="green" label="AI vision & risk engine · operational" />
              <StatusDot tone="green" label="WebRTC signalling · SFU ready" />
              <StatusDot tone="amber" label="PFMS reconciliation · 3 h lag" />
            </div>
            <p className="mt-2 text-[10.5px] text-slate-400">Heartbeat refreshed {tick % 2 === 0 ? "just now" : "moments ago"} · simulated telemetry</p>
          </Panel>
          <Panel title="Latency trend" subtitle="API and CCTV gateway p95">
            <TrendChart data={latency} keys={["API p95 (ms)", "CCTV gateway (ms)"]} colors={["#1D4ED8", "#0EA5E9"]} height={190} />
          </Panel>
          <Panel title="Data platform" subtitle="Volume & retention">
            <ul className="space-y-1.5 text-[11px] text-slate-600">
              {[
                ["Institutions indexed", formatNumber(data.institutes.length)],
                ["CCTV streams registered", formatNumber(data.cameras.length)],
                ["Inspection records", formatNumber(data.inspections.length)],
                ["Evidence objects", `${formatNumber(data.evidence.length)} · 4.2 TB`],
                ["Audit events", formatNumber(data.auditEvents.length)],
                ["Notifications dispatched", formatNumber(data.notifications.length)],
              ].map(([k, v]) => (
                <li key={k} className="flex items-center justify-between border-b border-dashed border-slate-100 pb-1"><span>{k}</span><strong className="tabular">{v}</strong></li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Integration architecture" subtitle="Backend-ready by design">
          <ul className="space-y-1.5 text-[11px] text-slate-600">
            {["REST API layer (this prototype) — replaceable with FastAPI", "PostgreSQL + PostGIS for spatial queries", "Redis for hot state and pub/sub", "WebSocket channel for live inspection telemetry", "Object storage (WORM) for evidence", "YOLO-based person detection service", "WebRTC SFU for random video conference", "PFMS / treasury reconciliation adapter"].map((s) => (
              <li key={s} className="flex gap-2"><Database size={12} className="mt-[2px] flex-none text-gov-blue-600" />{s}</li>
            ))}
          </ul>
        </Panel>
        <Panel title="Inspector mobile integration" subtitle="Field API contract">
          <ul className="space-y-1.5 text-[11px] text-slate-600">
            {["POST /api/inspections/assign — assignment push", "PATCH /api/inspections/:id — status + telemetry", "GET /api/cctv/:id/stream — stream descriptor", "POST /api/video-call — random VC session", "POST /api/surprise-inspection — surprise workflow", "GET /api/evidence — vault query"].map((s) => (
              <li key={s} className="font-mono text-[10.5px] text-slate-600">{s}</li>
            ))}
          </ul>
          <p className="mt-2 text-[10.5px] leading-relaxed text-slate-500">
            The mobile application streams GPS, geo-fence events, photos, video, attendance observations and evidence metadata
            through these endpoints. Location is released only after the inspector confirms the assignment.
          </p>
        </Panel>
        <Panel title="Security posture" subtitle="Controls in the prototype">
          <ul className="space-y-1.5 text-[11px] text-slate-600">
            {["Role-based access control (5 roles)", "Scope-limited data visibility", "Audit logging on every mutation", "Evidence access controls", "Aggregated beneficiary privacy", "No PII in analytics layer"].map((s) => (
              <li key={s} className="flex gap-2"><ShieldCheck size={12} className="mt-[2px] flex-none text-emerald-600" />{s}</li>
            ))}
          </ul>
          <p className="mt-2 rounded border border-amber-200 bg-amber-50 p-2 text-[10.5px] text-amber-900">
            Prototype runs in demonstration mode without real authentication. Production uses Parichay SSO with MFA and
            network-level isolation for CCTV media.
          </p>
        </Panel>
      </div>

      <Panel title="Recent platform events" subtitle="Service and synchronisation events">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {data.auditEvents.slice(0, 8).map((a) => (
            <div key={a.id} className="rounded border border-slate-200 p-2.5">
              <p className="truncate text-[11.5px] font-semibold text-slate-800">{a.action}</p>
              <p className="truncate text-[10px] text-slate-500">{a.user}</p>
              <p className="text-[10px] text-slate-400">{relativeTime(a.at, new Date("2026-02-18T10:30:00Z").getTime())}</p>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
