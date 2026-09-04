"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/app-store";
import type { DemoUser } from "@/lib/types";
import { Badge, Btn, DemoBadge, PageHeader, Panel, Select, Tabs } from "@/components/ui/kit";
import { Building2, Eye, Landmark, LogOut, ShieldCheck, UserCheck } from "lucide-react";

const ROLE_INFO: Record<string, { icon: typeof Landmark; sees: string; cannot: string }> = {
  NATIONAL_ADMIN: { icon: Landmark, sees: "All states · funds · evidence · audit · reports", cannot: "No restriction in prototype" },
  STATE_OFFICIAL: { icon: Building2, sees: "Assigned state institutes, inspections, alerts, funds", cannot: "Cross-state financial detail" },
  DISTRICT_OFFICIAL: { icon: UserCheck, sees: "District institutes, inspections, complaint follow-up", cannot: "State-wide financial aggregation" },
  INSPECTION_OFFICER: { icon: ShieldCheck, sees: "Assigned inspections, evidence capture, field telemetry", cannot: "Financial and audit registers" },
  AUDITOR: { icon: Eye, sees: "Read-only: evidence, audit trail, funds, reports", cannot: "Assignment and alert mutations" },
};

export default function SettingsPage() {
  const router = useRouter();
  const { user, setUser, data, liveFeed, setLiveFeed, refresh } = useAppStore();
  const [tab, setTab] = useState("account");
  const [account, setAccount] = useState("national");
  const [accounts, setAccounts] = useState<(DemoUser & { key: string })[]>([]);
  const [cctvSim, setCctvSim] = useState(true);

  useEffect(() => {
    fetch("/api/auth/login").then((r) => r.json()).then((j) => setAccounts((j.accounts ?? []) as (DemoUser & { key: string })[])).catch(() => undefined);
  });

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", "Settings"]}
        title="Platform Settings"
        subtitle="Role-based access demonstration, data-source configuration, monitoring preferences and integration status."
        actions={<><DemoBadge /><Btn size="sm" variant="secondary" icon={<LogOut size={12} />} onClick={() => { setUser(null as unknown as DemoUser); router.push("/login"); }}>Sign out</Btn></>}
      />

      <div className="card">
        <Tabs tabs={[{ key: "account", label: "Account & roles" }, { key: "data", label: "Data sources" }, { key: "monitoring", label: "Monitoring" }, { key: "integrations", label: "Integrations" }]} active={tab} onChange={setTab} />
        <div className="p-4">
          {tab === "account" && (
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title="Current session" subtitle="Signed-in official">
                <p className="text-[14px] font-semibold text-slate-900">{user?.name ?? "Guest Official"}</p>
                <p className="text-[11.5px] text-slate-500">{user?.designation ?? "—"}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge tone="navy">{user?.roleLabel ?? "—"}</Badge>
                  <Badge tone="blue">{user?.employeeCode ?? "—"}</Badge>
                  <Badge tone="green">MFA enabled</Badge>
                </div>
                <dl className="mt-3 space-y-1.5 text-[11.5px]">
                  <div className="flex justify-between border-b border-dashed border-slate-100 pb-1"><dt className="text-slate-500">Scope</dt><dd className="font-semibold">{user?.scope.states === "ALL" ? "All India" : (user?.scope.states ?? []).join(", ")}</dd></div>
                  <div className="flex justify-between border-b border-dashed border-slate-100 pb-1"><dt className="text-slate-500">Data mode</dt><dd className="font-semibold text-amber-600">Simulated / demonstration</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Audit logging</dt><dd className="font-semibold text-emerald-600">Active</dd></div>
                </dl>
              </Panel>
              <Panel title="Switch demonstration role" subtitle="Role-based access control">
                <div className="space-y-2">
                  {accounts.map((a) => {
                    const info = ROLE_INFO[a.role];
                    return (
                      <div key={a.key} className={`rounded border p-2.5 ${account === a.key ? "border-gov-blue-500 bg-blue-50/60" : "border-slate-200"}`}>
                        <div className="flex items-center gap-2.5">
                          {(() => { const Icon = info?.icon ?? Landmark; return <span className="grid h-8 w-8 flex-none place-items-center rounded bg-gov-navy-900 text-white"><Icon size={14} /></span>; })()}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12px] font-semibold text-slate-800">{a.roleLabel}</p>
                            <p className="truncate text-[10.5px] text-slate-500">{a.name}</p>
                          </div>
                          <Btn size="xs" variant={account === a.key ? "primary" : "secondary"} onClick={() => { setAccount(a.key); setUser(a); }}>Use role</Btn>
                        </div>
                        <p className="mt-1.5 text-[10.5px] leading-relaxed text-slate-500">Sees: {info?.sees}</p>
                        <p className="text-[10.5px] leading-relaxed text-slate-400">Restricted: {info?.cannot}</p>
                      </div>
                    );
                  })}
                  {accounts.length === 0 && <p className="text-[11.5px] text-slate-500">Loading demonstration accounts…</p>}
                </div>
              </Panel>
            </div>
          )}

          {tab === "data" && (
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title="Data source configuration" subtitle="Demo vs connected sources">
                <ul className="space-y-2">
                  {[
                    ["Institute register", "SIMULATED", "State NGO portals / registration registry"],
                    ["Attendance records", "SIMULATED", "Institute attendance submissions"],
                    ["CCTV streams", "SIMULATED", "RTSP → media gateway → WebRTC"],
                    ["Inspections", "PLATFORM", "Inspector mobile application"],
                    ["Evidence vault", "PLATFORM", "Object storage (WORM)"],
                    ["Financial data", "SIMULATED", "PFMS / treasury reconciliation"],
                    ["Beneficiary feedback", "SIMULATED", "IVR + mobile feedback module"],
                    ["Complaints", "SIMULATED", "CPMIS aggregate"],
                  ].map(([name, mode, production]) => (
                    <li key={name} className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 p-2.5">
                      <div className="min-w-0">
                        <p className="text-[12px] font-semibold text-slate-800">{name}</p>
                        <p className="truncate text-[10.5px] text-slate-500">Production source: {production}</p>
                      </div>
                      <Badge tone={mode === "PLATFORM" ? "green" : "amber"}>{mode === "PLATFORM" ? "PLATFORM" : "DEMO DATASET"}</Badge>
                    </li>
                  ))}
                </ul>
              </Panel>
              <Panel title="Dataset" subtitle="Loaded demonstration dataset">
                <dl className="space-y-1.5 text-[11.5px]">
                  {[
                    ["States & UTs", data?.states.length ?? 0],
                    ["Districts", data?.districts.length ?? 0],
                    ["Institutes", data?.institutes.length ?? 0],
                    ["CCTV streams", data?.cameras.length ?? 0],
                    ["Inspectors", data?.inspectors.length ?? 0],
                    ["Inspections", data?.inspections.length ?? 0],
                    ["Evidence items", data?.evidence.length ?? 0],
                    ["Alerts", data?.alerts.length ?? 0],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="flex justify-between border-b border-dashed border-slate-100 pb-1"><dt className="text-slate-500">{String(k)}</dt><dd className="tabular font-semibold">{String(v)}</dd></div>
                  ))}
                </dl>
                <div className="mt-3 flex gap-2">
                  <Btn size="sm" variant="secondary" onClick={() => void refresh()}>Reload dataset</Btn>
                  <Btn size="sm" variant="ghost" onClick={() => fetch("/api/health").then((r) => r.json()).then((j) => alert(JSON.stringify(j)))}>Check API health</Btn>
                </div>
              </Panel>
            </div>
          )}

          {tab === "monitoring" && (
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title="Monitoring preferences">
                <ul className="space-y-2.5">
                  {[
                    { label: "Live feed simulation", desc: "Animate simulated CCTV and telemetry updates", value: liveFeed, set: setLiveFeed },
                    { label: "Simulated CCTV playback", desc: "Canvas-based synthetic feed with AI overlay", value: cctvSim, set: setCctvSim },
                  ].map((p) => (
                    <li key={p.label} className="flex items-start justify-between gap-3 rounded border border-slate-200 p-2.5">
                      <div className="min-w-0">
                        <p className="text-[12px] font-semibold text-slate-800">{p.label}</p>
                        <p className="text-[10.5px] text-slate-500">{p.desc}</p>
                      </div>
                      <label className="flex flex-none items-center gap-2">
                        <input type="checkbox" checked={p.value} onChange={(e) => p.set(e.target.checked)} className="h-4 w-4 accent-gov-blue-600" />
                        <span className="text-[11px] font-semibold text-slate-600">{p.value ? "ON" : "OFF"}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </Panel>
              <Panel title="Alert thresholds" subtitle="Configurable review triggers">
                <div className="space-y-2.5">
                  {[
                    ["Attendance deviation", "35%", "Triggers attendance-mismatch anomaly"],
                    ["CCTV downtime", "12%", "30-day uptime threshold"],
                    ["Inspection cycle", "90 days", "Overdue indicator"],
                    ["Complaint growth", "22%", "Month-on-month increase"],
                    ["Fund utilisation", "95%", "Upper review threshold"],
                  ].map(([k, v, hint]) => (
                    <div key={k} className="flex items-center justify-between gap-3 rounded border border-slate-200 p-2.5">
                      <div><p className="text-[12px] font-semibold text-slate-800">{k}</p><p className="text-[10.5px] text-slate-500">{hint}</p></div>
                      <Badge tone="blue">{v}</Badge>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
          )}

          {tab === "integrations" && (
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title="Inspector mobile application" subtitle="Field integration status">
                <div className="space-y-2">
                  {[
                    ["Assignment push", "CONNECTED", "POST /api/inspections/assign"],
                    ["Status & telemetry", "CONNECTED", "PATCH /api/inspections/:id"],
                    ["Evidence upload", "READY", "POST /api/evidence"],
                    ["Video conference", "SIMULATED", "POST /api/video-call"],
                    ["Random assignment", "CONNECTED", "Randomisation engine"],
                  ].map(([name, status, endpoint]) => (
                    <div key={name} className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 p-2.5">
                      <div><p className="text-[12px] font-semibold text-slate-800">{name}</p><p className="font-mono text-[10.5px] text-slate-500">{endpoint}</p></div>
                      <Badge tone={status === "CONNECTED" ? "green" : status === "READY" ? "blue" : "amber"}>{status}</Badge>
                    </div>
                  ))}
                </div>
              </Panel>
              <Panel title="Future backend services" subtitle="Deployment targets">
                <ul className="space-y-1.5 text-[11px] text-slate-600">
                  {["FastAPI service layer (Python)", "PostgreSQL 16 + PostGIS spatial index", "Redis pub/sub for live telemetry", "WebSocket gateway for inspection stream", "YOLO person-detection inference service", "WebRTC SFU for random video conference", "S3-compatible WORM object storage", "PFMS reconciliation scheduler"].map((s) => (
                    <li key={s} className="flex gap-2"><span className="mt-[6px] h-1 w-1 flex-none rounded-full bg-gov-blue-500" />{s}</li>
                  ))}
                </ul>
                <p className="mt-2 rounded border border-blue-200 bg-blue-50 p-2 text-[10.5px] leading-relaxed text-slate-700">
                  The frontend consumes only the REST contract in this prototype, so each mock service can be replaced by a real
                  backend without UI changes.
                </p>
              </Panel>
            </div>
          )}
        </div>
      </div>

      <Panel title="Demonstration notice">
        <p className="text-[11.5px] leading-relaxed text-slate-600">
          JAN-DRISHTI is a Smart India Hackathon 2026 prototype for problem statement SIH26095. All institutions, beneficiaries,
          inspectors, financial values, CCTV streams and AI detections shown in this environment are simulated for demonstration
          and evaluation. Nothing in this prototype represents real government data or a finding about any real organisation or
          individual.
        </p>
      </Panel>
    </div>
  );
}
