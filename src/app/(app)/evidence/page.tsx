"use client";

import { useMemo, useState } from "react";
import { useAppStore } from "@/store/app-store";
import { Badge, Btn, DataTable, DemoBadge, EmptyState, KpiCard, KeyValue, Modal, PageHeader, Panel, ProgressBar, Select } from "@/components/ui/kit";
import { DonutChart } from "@/components/ui/charts";
import { EvidenceChain } from "@/components/domain/blocks";
import { downloadFile, formatDateTime, formatNumber } from "@/lib/utils";
import { Fingerprint, FolderLock, ShieldCheck } from "lucide-react";

export default function EvidencePage() {
  const { data, markEvidence } = useAppStore();
  const [status, setStatus] = useState("ALL");
  const [type, setType] = useState("ALL");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const rows = useMemo(() => (data?.evidence ?? []).filter((e) => {
    if (status !== "ALL" && e.status !== status) return false;
    if (type !== "ALL" && e.type !== type) return false;
    if (search && !`${e.id} ${e.instituteName} ${e.inspectionId} ${e.hash}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [data, status, type, search]);

  const detail = data?.evidence.find((e) => e.id === selected) ?? null;
  const types = useMemo(() => [...new Set((data?.evidence ?? []).map((e) => e.type))], [data]);
  const avg = Math.round((data?.evidence ?? []).reduce((s, e) => s + e.integrityScore, 0) / Math.max(1, (data?.evidence ?? []).length));

  if (!data) return <div className="skeleton h-[70vh]" />;

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={["India", "Evidence Vault"]}
        subtitle="Tamper-evident, hash-chained evidence from field inspections with geo, timestamp, device and duplicate verification."
        title="Evidence Vault"
        actions={<><DemoBadge /><Badge tone="navy">WORM retention</Badge><Badge tone="green">AES-256 at rest</Badge></>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard label="Evidence items" value={formatNumber(data.evidence.length)} tone="navy" icon={<FolderLock size={14} />} interactive={false} />
        <KpiCard label="Verified" value={data.evidence.filter((e) => e.status === "VERIFIED").length} tone="green" onClick={() => setStatus("VERIFIED")} />
        <KpiCard label="Pending review" value={data.evidence.filter((e) => e.status === "PENDING_REVIEW").length} tone="amber" onClick={() => setStatus("PENDING_REVIEW")} />
        <KpiCard label="Flagged" value={data.evidence.filter((e) => e.status === "FLAGGED").length} tone="red" onClick={() => setStatus("FLAGGED")} />
        <KpiCard label="Average integrity" value={`${avg}%`} tone="blue" icon={<ShieldCheck size={14} />} interactive={false} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Panel title="Evidence register" subtitle={`${rows.length} items · access-controlled, role-restricted`} dense
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Evidence ID, hash, institute…" className="w-52 rounded border border-slate-200 px-2 py-1 text-[11.5px]" aria-label="Search evidence" />
              <Select label="Status" value={status} onChange={setStatus} options={[{ value: "ALL", label: "All" }, { value: "VERIFIED", label: "Verified" }, { value: "PENDING_REVIEW", label: "Pending" }, { value: "FLAGGED", label: "Flagged" }]} />
              <Select label="Type" value={type} onChange={setType} options={[{ value: "ALL", label: "All types" }, ...types.map((t) => ({ value: t, label: t.replace(/_/g, " ") }))]} />
            </div>
          }
        >
          {rows.length === 0 ? <div className="p-4"><EmptyState title="No evidence matches this filter" hint="Evidence is created when inspectors capture geo-tagged photos, video or reports in the mobile application." /></div> : (
            <DataTable
              rows={rows.slice(0, 120)}
              maxHeight={560}
              onRowClick={(r) => setSelected(r.id)}
              columns={[
                { key: "id", header: "Evidence ID", render: (r) => <span className="font-semibold text-gov-navy-900">{r.id}</span> },
                { key: "type", header: "Type", render: (r) => <Badge tone="neutral">{r.type.replace(/_/g, " ")}</Badge> },
                { key: "inst", header: "Institute", render: (r) => <span className="block max-w-[260px] truncate">{r.instituteName}</span> },
                { key: "insp", header: "Inspector", render: (r) => r.inspectorName },
                { key: "inspId", header: "Inspection", render: (r) => r.inspectionId },
                { key: "when", header: "Captured", render: (r) => formatDateTime(r.capturedAt), sortValue: (r) => r.capturedAt },
                { key: "integrity", header: "Integrity", render: (r) => (
                  <div className="w-20">
                    <span className={`tabular text-[11.5px] font-bold ${r.integrityScore < 72 ? "text-red-700" : r.integrityScore < 85 ? "text-amber-700" : "text-emerald-700"}`}>{r.integrityScore}%</span>
                    <div className="mt-0.5"><ProgressBar value={r.integrityScore} invert height={3} /></div>
                  </div>
                ), sortValue: (r) => r.integrityScore },
                { key: "status", header: "Status", render: (r) => <Badge tone={r.status === "VERIFIED" ? "green" : r.status === "FLAGGED" ? "red" : "amber"}>{r.status.replace(/_/g, " ")}</Badge> },
              ]}
            />
          )}
        </Panel>

        <div className="space-y-4">
          <Panel title="Status composition" subtitle="Verification state of vault contents">
            <DonutChart data={[
              { name: "Verified", value: data.evidence.filter((e) => e.status === "VERIFIED").length, color: "#047857" },
              { name: "Pending review", value: data.evidence.filter((e) => e.status === "PENDING_REVIEW").length, color: "#D97706" },
              { name: "Flagged", value: data.evidence.filter((e) => e.status === "FLAGGED").length, color: "#DC2626" },
            ]} height={220} centerValue={avg} centerLabel="avg integrity" />
          </Panel>
          <Panel title="Integrity framework">
            <ul className="space-y-1.5 text-[11px] text-slate-600">
              {["GPS consistency with institute geo-fence", "Timestamp verified against NTP", "Device certificate verification", "Perceptual hash duplicate detection", "Similarity with previously submitted items", "Metadata plausibility checks", "SHA-256 fingerprint on ingest", "WORM retention with hash-chained audit"].map((c) => (
                <li key={c} className="flex gap-2"><Fingerprint size={12} className="mt-[2px] flex-none text-gov-blue-600" />{c}</li>
              ))}
            </ul>
            <p className="mt-2 rounded border border-blue-200 bg-blue-50 p-2 text-[10.5px] leading-relaxed text-slate-700">
              Evidence below the integrity threshold is marked “requires manual verification”. Media is stored in object storage
              with role-based access; beneficiary-identifying content is never exposed at national level.
            </p>
          </Panel>
        </div>
      </div>

      {detail && (
        <Modal open onClose={() => setSelected(null)} width="max-w-3xl" title={`Evidence ${detail.id}`} subtitle={`${detail.type.replace(/_/g, " ")} · ${detail.instituteName} · ${detail.inspectionId}`}>
          <div className="space-y-3">
            <div className="grid-lines flex h-52 items-center justify-center rounded-lg bg-gov-navy-950">
              <div className="text-center text-white/70">
                <Fingerprint size={26} className="mx-auto" />
                <p className="mt-1.5 text-[11.5px] font-bold uppercase tracking-[0.1em]">Evidence media · access controlled</p>
                <p className="mt-0.5 text-[10.5px] text-white/50">{detail.device} · {detail.sizeKb} KB · render restricted to authorised roles</p>
              </div>
            </div>
            <KeyValue cols={3} items={[
              { label: "Captured at", value: formatDateTime(detail.capturedAt) },
              { label: "Inspector", value: detail.inspectorName },
              { label: "Device", value: detail.device },
              { label: "GPS coordinates", value: `${detail.lat.toFixed(5)}, ${detail.lng.toFixed(5)}` },
              { label: "Size", value: `${formatNumber(detail.sizeKb)} KB` },
              { label: "Status", value: detail.status.replace(/_/g, " ") },
            ]} />
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="eyebrow mb-1">SHA-256 fingerprint</p>
              <p className="break-all font-mono text-[10.5px] text-slate-600">{detail.hash}</p>
            </div>
            <div>
              <p className="eyebrow mb-1.5">Chain of custody · integrity {detail.integrityScore}%</p>
              <EvidenceChain integrityScore={detail.integrityScore} status={detail.status} />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {detail.checks.map((c) => (
                <div key={c.label} className={`rounded border p-2.5 ${c.pass ? "border-emerald-200 bg-emerald-50/60" : "border-red-200 bg-red-50/60"}`}>
                  <p className="flex items-center justify-between text-[11.5px] font-semibold text-slate-800">{c.label}<Badge tone={c.pass ? "green" : "red"}>{c.pass ? "PASS" : "CHECK"}</Badge></p>
                  <p className="mt-0.5 text-[10.5px] text-slate-500">{c.note}</p>
                </div>
              ))}
            </div>
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
              <p className="eyebrow text-gov-blue-700">AI analysis note</p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-slate-700">{detail.aiNote}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Btn size="sm" variant="navy" disabled={detail.status === "VERIFIED"} onClick={() => void markEvidence(detail.id, "VERIFIED")}>
                {detail.status === "VERIFIED" ? "Approved" : "Approve evidence"}
              </Btn>
              <Btn size="sm" variant="secondary" disabled={detail.status === "FLAGGED"} onClick={() => void markEvidence(detail.id, "FLAGGED")}>
                {detail.status === "FLAGGED" ? "Re-capture requested" : "Request re-capture"}
              </Btn>
              <Btn size="sm" variant="ghost" onClick={() => downloadFile(`${detail.id}-manifest.json`, JSON.stringify(detail, null, 2), "application/json")}>Download manifest</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
