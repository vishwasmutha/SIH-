"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/app-store";
import { Badge, Btn, Modal, Select } from "@/components/ui/kit";
import type { Institute } from "@/lib/types";
import { CheckCircle2, Loader2, MapPin, Shuffle, Sparkles } from "lucide-react";

export function AssignInspectionModal({
  open, onClose, institute,
}: { open: boolean; onClose: () => void; institute: Institute | null }) {
  const router = useRouter();
  const { data, assignInspection } = useAppStore();
  const [mode, setMode] = useState<"RANDOM" | "AI_PRIORITY" | "MANUAL">("AI_PRIORITY");
  const [inspectorId, setInspectorId] = useState("AUTO");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);

  const pool = useMemo(
    () => (data && institute ? data.inspectors.filter((i) => i.stateCode === institute.stateCode) : []),
    [data, institute],
  );

  async function submit() {
    if (!institute) return;
    setBusy(true);
    const res = await assignInspection({
      instituteId: institute.id, mode,
      inspectorId: inspectorId === "AUTO" ? undefined : inspectorId,
      reason: reason || undefined,
    });
    setResult(res);
    setBusy(false);
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      width="max-w-3xl"
      title={`Create inspection · ${institute?.name ?? ""}`}
      subtitle={`${institute?.id ?? ""} · ${institute?.districtName ?? ""}, ${institute?.stateName ?? ""} · Risk ${institute?.riskScore ?? ""} (${institute?.riskLevel ?? ""})`}
    >
      {result ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
            <CheckCircle2 size={18} className="text-emerald-600" />
            <div>
              <p className="text-[13px] font-semibold text-emerald-900">Assignment generated · {String(result.inspectionId)}</p>
              <p className="text-[11.5px] text-emerald-800">Inspector notified through the mobile application · location hidden until assignment confirmation</p>
            </div>
          </div>
          <dl className="grid gap-2 sm:grid-cols-2">
            {[
              ["Inspector", `${(result.inspector as { name?: string } | undefined)?.name ?? "—"} (${(result.inspector as { id?: string } | undefined)?.id ?? "—"})`],
              ["Selection basis", String(result.selectionBasis ?? "—")],
              ["Mode", String(result.mode ?? mode).replace("_", " ")],
              ["ETA", `${String(result.etaMinutes ?? "—")} min`],
              ["Assignment reason", String(result.reason ?? "—")],
              ["Risk score at assignment", String(institute?.riskScore ?? "—")],
            ].map(([k, v]) => (
              <div key={k} className="rounded border border-slate-200 p-2.5">
                <dt className="eyebrow">{k}</dt>
                <dd className="mt-0.5 text-[12px] font-semibold text-slate-800">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="eyebrow mb-1.5">Mobile handshake payload</p>
            <pre className="scroll-thin overflow-x-auto text-[10.5px] leading-relaxed text-slate-600">{JSON.stringify(result.mobileHandshake, null, 2)}</pre>
          </div>
          <div className="flex flex-wrap gap-2">
            <Btn variant="primary" onClick={() => { onClose(); router.push(`/inspections/${String(result.inspectionId)}`); }}>Open inspection workspace</Btn>
            <Btn variant="secondary" onClick={() => { setResult(null); onClose(); }}>Close</Btn>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <p className="eyebrow mb-2">Inspection type</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {([
                { key: "RANDOM", label: "Random", desc: "Reduces predictable inspector–institute relationships", icon: Shuffle },
                { key: "AI_PRIORITY", label: "AI Priority", desc: "Targets highest risk indicators first", icon: Sparkles },
                { key: "MANUAL", label: "Manual", desc: "Officer-directed assignment", icon: MapPin },
              ] as const).map((opt) => (
                <button
                  key={opt.key}
                  onClick={() => setMode(opt.key)}
                  className={`rounded-lg border p-3 text-left transition-colors ${mode === opt.key ? "border-gov-blue-500 bg-blue-50/70 ring-1 ring-gov-blue-200" : "border-slate-200 hover:border-slate-300"}`}
                >
                  <opt.icon size={15} className={mode === opt.key ? "text-gov-blue-700" : "text-slate-400"} />
                  <p className="mt-1.5 text-[12.5px] font-semibold text-slate-800">{opt.label}</p>
                  <p className="mt-0.5 text-[10.5px] leading-relaxed text-slate-500">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="eyebrow">Inspector</span>
              <select value={inspectorId} onChange={(e) => setInspectorId(e.target.value)} className="mt-1 w-full rounded border border-slate-200 bg-white px-2.5 py-2 text-[12px] font-medium text-slate-700">
                <option value="AUTO">AUTO ASSIGN (engine selected)</option>
                {pool.map((i) => <option key={i.id} value={i.id}>{i.name} · integrity {i.integrityScore}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="eyebrow">Assignment reason</span>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={mode === "AI_PRIORITY" ? `AI Priority — Risk Score ${institute?.riskScore ?? ""}` : mode === "RANDOM" ? "Randomised allocation — cycle rotation" : "Officer direction"}
                className="mt-1 w-full rounded border border-slate-200 bg-white px-2.5 py-2 text-[12px] text-slate-700 outline-none focus:border-gov-blue-400"
              />
            </label>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="eyebrow mb-2">Why this institute is recommended</p>
            <ul className="space-y-1.5">
              {(institute?.riskFactors ?? []).map((f) => (
                <li key={f.label} className="flex items-center justify-between gap-2 text-[11.5px]">
                  <span className="text-slate-600">{f.label} — {f.detail}</span>
                  <Badge tone={f.severity === "HIGH" ? "red" : f.severity === "MEDIUM" ? "amber" : "neutral"}>{f.severity} · +{f.points}</Badge>
                </li>
              ))}
              {(institute?.riskFactors.length ?? 0) === 0 && <li className="text-[11.5px] text-slate-500">No dominant risk indicators recorded.</li>}
            </ul>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Btn variant="navy" size="md" onClick={() => void submit()} disabled={busy} icon={busy ? <Loader2 size={13} className="animate-spin" /> : undefined}>
              {busy ? "Assigning…" : "Assign Inspector"}
            </Btn>
            <Btn variant="secondary" size="md" onClick={onClose}>Cancel</Btn>
            <p className="text-[10.5px] text-slate-500">Location is withheld from the institute until the inspector confirms the assignment in the mobile application.</p>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function StartSurpriseButton({ instituteId, label = "START SURPRISE INSPECTION", size = "sm" }: { instituteId: string; label?: string; size?: "xs" | "sm" | "md" }) {
  const { startSurpriseInspection } = useAppStore();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Btn
      variant="danger"
      size={size}
      disabled={busy}
      icon={busy ? <Loader2 size={11} className="animate-spin" /> : <Shuffle size={11} />}
      onClick={async () => {
        setBusy(true);
        const res = await startSurpriseInspection(instituteId);
        setBusy(false);
        router.push(`/inspections/${String(res.inspectionId ?? "")}`);
      }}
    >
      {busy ? "Generating…" : label}
    </Btn>
  );
}

export function ScopeSelect() {
  const { data, stateFilter, districtFilter, setStateFilter, setDistrictFilter } = useAppStore();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select label="State" value={stateFilter} onChange={setStateFilter} options={[{ value: "ALL", label: "All India" }, ...(data?.states.map((s) => ({ value: s.code, label: s.name })) ?? [])]} />
      <Select label="District" value={districtFilter} onChange={setDistrictFilter} options={[{ value: "ALL", label: "All districts" }, ...(data?.districts.filter((d) => stateFilter === "ALL" || d.stateCode === stateFilter).map((d) => ({ value: d.code, label: d.name })) ?? [])]} />
    </div>
  );
}
