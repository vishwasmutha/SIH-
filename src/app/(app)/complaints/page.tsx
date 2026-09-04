"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useAppStore } from "@/store/app-store";
import { complaintAnalytics } from "@/lib/analytics";
import { AiNotice, Badge, DataTable, DemoBadge, KpiCard, PageHeader, Panel, Select, type Column } from "@/components/ui/kit";
import { BarsChart, TrendChart } from "@/components/ui/charts";
import { MapCanvas } from "@/components/map/MapCanvas";
import { stateRollups } from "@/lib/analytics";
import type { Complaint } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { MessageSquareWarning } from "lucide-react";

export default function ComplaintsPage() {
  const { data } = useAppStore();
  const [status, setStatus] = useState("ALL");
  const [state, setState] = useState("ALL");

  const analytics = useMemo(() => complaintAnalytics(data?.complaints ?? []), [data]);
  const rows = useMemo(() => (data?.complaints ?? []).filter((c) => {
    if (status !== "ALL" && c.status !== status) return false;
    if (state !== "ALL" && data?.institutes.find((i) => i.id === c.instituteId)?.stateCode !== state) return false;
    return true;
  }), [data, status, state]);

  const hotspots = useMemo(() => (data?.districts ?? []).map((d) => {
    const inst = (data?.institutes ?? []).filter((i) => i.districtCode === d.code);
    const ids = new Set(inst.map((i) => i.id));
    return { district: d.name, stateCode: d.stateCode, lat: d.lat, lng: d.lng, complaints: (data?.complaints ?? []).filter((c) => ids.has(c.instituteId)).length, institutes: inst.length };
  }).filter((h) => h.complaints > 0).sort((a, b) => b.complaints - a.complaints), [data]);
  const rollups = useMemo(() => (data ? stateRollups(data) : []), [data]);

  if (!data) return <div className="skeleton h-[70vh]" />;

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", "Complaint Intelligence"]}
        title="Complaint Intelligence"
        subtitle="Grievance aggregation across helpline, portal, field and mobile channels with hotspot mapping and trend detection."
        actions={<><DemoBadge /><Select label="Status" value={status} onChange={setStatus} options={[{ value: "ALL", label: "All" }, { value: "OPEN", label: "Open" }, { value: "IN_PROGRESS", label: "In progress" }, { value: "RESOLVED", label: "Resolved" }]} /><Select label="State" value={state} onChange={setState} options={[{ value: "ALL", label: "All states" }, ...data.states.map((s) => ({ value: s.code, label: s.name }))]} /></>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <KpiCard label="Total complaints" value={analytics.total} tone="navy" icon={<MessageSquareWarning size={14} />} interactive={false} />
        <KpiCard label="Open" value={analytics.open} tone="red" onClick={() => setStatus("OPEN")} />
        <KpiCard label="In progress" value={analytics.inProgress} tone="amber" onClick={() => setStatus("IN_PROGRESS")} />
        <KpiCard label="Resolved" value={analytics.resolved} tone="green" onClick={() => setStatus("RESOLVED")} />
        <KpiCard label="Critical" value={analytics.critical} tone="orange" interactive={false} />
        <KpiCard label="Avg resolution" value={`${analytics.avgResolutionDays} d`} tone="blue" interactive={false} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Panel title="Complaint trend" subtitle="Monthly grievance volume">
            <TrendChart data={analytics.trend.map((t) => ({ name: t.label, Complaints: t.count }))} keys={["Complaints"]} colors={["#DC2626"]} height={190} area />
          </Panel>

          <Panel title="Complaint hotspots" subtitle="District concentration mapped against institute density" dense>
            <div className="p-2">
              <MapCanvas
                data={{ ...data, institutes: data.institutes.filter((i) => hotspots.some((h) => h.district === i.districtName)) }}
                rollups={rollups}
                layers={{ institutes: true, inspectors: false, inspections: false, heatmap: true, cctv: false, alerts: false, funds: false, beneficiaries: false, boundaries: true }}
                height={330}
              />
            </div>
            <div className="grid gap-2 border-t border-slate-200 p-3 sm:grid-cols-2 lg:grid-cols-4">
              {hotspots.slice(0, 8).map((h) => (
                <div key={h.district} className="rounded border border-slate-200 p-2.5">
                  <p className="truncate text-[11.5px] font-semibold text-slate-800">{h.district}</p>
                  <p className="text-[10px] text-slate-500">{h.institutes} institutes</p>
                  <p className="tabular mt-1 text-[17px] font-semibold text-red-700">{h.complaints}</p>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Complaint register" subtitle={`${rows.length} records`} dense>
            <DataTable
              rows={rows.slice(0, 120)}
              maxHeight={380}
              columns={[
                { key: "id", header: "Complaint", render: (c) => c.id },
                { key: "inst", header: "Institute", render: (c) => <Link href={`/institutes/${c.instituteId}`} className="font-semibold text-gov-navy-900 hover:underline">{c.instituteName}</Link> },
                { key: "cat", header: "Category", render: (c) => c.category },
                { key: "status", header: "Status", render: (c) => <Badge tone={c.status === "RESOLVED" ? "green" : c.status === "OPEN" ? "red" : "amber"}>{c.status.replace("_", " ")}</Badge> },
                { key: "sev", header: "Severity", render: (c) => <Badge tone={c.severity === "CRITICAL" ? "red" : c.severity === "HIGH" ? "orange" : "neutral"}>{c.severity}</Badge> },
                { key: "channel", header: "Channel", render: (c) => c.channel.replace("_", " ") },
                { key: "date", header: "Received", render: (c) => formatDateTime(c.receivedAt), sortValue: (c) => c.receivedAt },
                { key: "res", header: "Resolved in", render: (c) => (c.resolvedInDays ? `${c.resolvedInDays} d` : "—"), sortValue: (c) => c.resolvedInDays ?? 0 },
              ] as Column<Complaint>[]}
            />
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Categories" subtitle="Most frequent grievance types">
            <BarsChart data={analytics.byCategory.map((c) => ({ name: c.category, value: c.count }))} horizontal color="#DC2626" height={230} />
          </Panel>
          <Panel title="AI insight" subtitle="Grievance intelligence">
            <p className="text-[11.5px] leading-relaxed text-slate-600">
              {analytics.trend[analytics.trend.length - 1] && analytics.trend[analytics.trend.length - 2]
                ? `Complaint volume changed ${Math.round(((analytics.trend[analytics.trend.length - 1].count - analytics.trend[analytics.trend.length - 2].count) / Math.max(1, analytics.trend[analytics.trend.length - 2].count)) * 100)}% in the most recent month. `
                : ""}
              {analytics.byCategory[0] ? `${analytics.byCategory[0].category} remains the dominant category with ${analytics.byCategory[0].count} complaints. ` : ""}
              Review recommended for institutes where complaint growth coincides with attendance-mismatch indicators.
            </p>
            <AiNotice>
              Complaint data is analysed in aggregate. A complaint is not evidence of wrongdoing by itself — it is a signal that
              warrants verification and response.
            </AiNotice>
          </Panel>
        </div>
      </div>
    </div>
  );
}
