"use client";

import { useMemo, useState } from "react";
import { useAppStore } from "@/store/app-store";
import { Badge, DataTable, DemoBadge, KpiCard, PageHeader, Panel, Select } from "@/components/ui/kit";
import { formatDateTime } from "@/lib/utils";
import { Lock, ScrollText, ShieldCheck } from "lucide-react";

export default function AuditLogPage() {
  const { data } = useAppStore();
  const [entity, setEntity] = useState("ALL");
  const [user, setUser] = useState("");

  const entities = useMemo(() => [...new Set((data?.auditEvents ?? []).map((a) => a.entity))], [data]);
  const rows = useMemo(() => (data?.auditEvents ?? []).filter((a) => {
    if (entity !== "ALL" && a.entity !== entity) return false;
    if (user && !a.user.toLowerCase().includes(user.toLowerCase())) return false;
    return true;
  }), [data, entity, user]);

  if (!data) return <div className="skeleton h-[70vh]" />;

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", "Audit Trail"]}
        title="Immutable Audit Trail"
        subtitle="Append-only record of every material platform action — user, action, entity, timestamp, status and source address."
        actions={<><DemoBadge /><Badge tone="navy">WORM · hash-chained</Badge></>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard label="Events recorded" value={data.auditEvents.length} tone="navy" icon={<ScrollText size={14} />} interactive={false} />
        <KpiCard label="Successful" value={data.auditEvents.filter((a) => a.status === "SUCCESS").length} tone="green" interactive={false} />
        <KpiCard label="Pending" value={data.auditEvents.filter((a) => a.status === "PENDING").length} tone="amber" interactive={false} />
        <KpiCard label="Distinct users" value={new Set(data.auditEvents.map((a) => a.user)).size} tone="blue" interactive={false} />
        <KpiCard label="Retention" value="10 yrs" tone="purple" icon={<Lock size={14} />} interactive={false} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Panel title="Audit register" subtitle={`${rows.length} events`} dense
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <input value={user} onChange={(e) => setUser(e.target.value)} placeholder="Filter by officer…" className="w-44 rounded border border-slate-200 px-2 py-1 text-[11.5px]" aria-label="Filter by officer" />
              <Select label="Entity" value={entity} onChange={setEntity} options={[{ value: "ALL", label: "All entities" }, ...entities.map((e) => ({ value: e, label: e }))]} />
            </div>
          }
        >
          <DataTable
            rows={rows.slice(0, 150)}
            maxHeight={600}
            columns={[
              { key: "at", header: "Timestamp", render: (a) => <span className="tabular text-[11.5px]">{formatDateTime(a.at)}</span>, sortValue: (a) => a.at },
              { key: "user", header: "User", render: (a) => (
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-800">{a.user}</p>
                  <p className="truncate text-[10px] text-slate-500">{a.role.replace(/_/g, " ")}</p>
                </div>
              ) },
              { key: "action", header: "Action", render: (a) => a.action },
              { key: "entity", header: "Entity", render: (a) => <Badge tone="neutral">{a.entity}</Badge> },
              { key: "id", header: "Entity ref", render: (a) => <span className="font-mono text-[10.5px] text-slate-600">{a.entityId}</span> },
              { key: "status", header: "Status", render: (a) => <Badge tone={a.status === "SUCCESS" ? "green" : a.status === "DENIED" ? "red" : "amber"}>{a.status}</Badge> },
              { key: "ip", header: "Source", render: (a) => <span className="font-mono text-[10.5px] text-slate-500">{a.ip}</span> },
            ]}
          />
        </Panel>

        <div className="space-y-4">
          <Panel title="Chronological timeline" subtitle="Most recent officer activity">
            <ol className="relative space-y-0">
              {rows.slice(0, 16).map((a, i) => (
                <li key={a.id} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className="mt-1 h-2 w-2 rounded-full bg-gov-blue-600" />
                    {i < 15 && <span className="h-full w-[1.5px] flex-1 bg-slate-200" />}
                  </div>
                  <div className="min-w-0 pb-3">
                    <p className="text-[11.5px] font-semibold text-slate-800">{a.action}</p>
                    <p className="truncate text-[10.5px] text-slate-500">{a.user} · {a.entity} · {a.entityId}</p>
                    <p className="text-[10px] text-slate-400">{formatDateTime(a.at)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Panel>
          <Panel title="Retention & integrity" subtitle="How the trail is protected">
            <ul className="space-y-1.5 text-[11px] text-slate-600">
              {["Append-only writes enforced at application layer", "Hash-chained records with daily anchor", "WORM object storage, 10-year retention", "Role-based access with least privilege", "Every assistant action recorded", "Evidence access events separately logged"].map((s) => (
                <li key={s} className="flex gap-2"><ShieldCheck size={12} className="mt-[2px] flex-none text-emerald-600" />{s}</li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
