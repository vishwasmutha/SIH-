"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/app-store";
import { globalSearch } from "@/lib/analytics";
import { Badge } from "@/components/ui/kit";
import { Search, X, Building2, ClipboardCheck, UserCheck, FolderLock, Bell } from "lucide-react";

export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { data } = useAppStore();
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 180);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => { if (open) setQ(""); }, [open]);

  const results = useMemo(() => (data ? globalSearch(data, debounced) : null), [data, debounced]);

  if (!open) return null;
  const groups = results ? [
    { key: "institutes", label: "Institutes & NGOs", icon: Building2, items: results.institutes.map((i) => ({ id: i.id, title: i.name, sub: `${i.id} · ${i.districtName}, ${i.stateName}`, meta: `Risk ${i.riskScore} · GT ${i.groundTruthScore}`, href: `/institutes/${i.id}` })) },
    { key: "inspections", label: "Inspections", icon: ClipboardCheck, items: results.inspections.map((i) => ({ id: i.id, title: i.id, sub: `${i.instituteName} · ${i.inspectorName}`, meta: i.status.replace(/_/g, " "), href: `/inspections/${i.id}` })) },
    { key: "inspectors", label: "Inspectors", icon: UserCheck, items: results.inspectors.map((i) => ({ id: i.id, title: i.name, sub: `${i.id} · ${i.region}`, meta: i.status.replace(/_/g, " "), href: `/inspectors?focus=${i.id}` })) },
    { key: "evidence", label: "Evidence", icon: FolderLock, items: results.evidence.map((e) => ({ id: e.id, title: e.id, sub: `${e.instituteName} · ${e.type.replace(/_/g, " ")}`, meta: e.status.replace(/_/g, " "), href: `/evidence?focus=${e.id}` })) },
    { key: "alerts", label: "Alerts", icon: Bell, items: results.alerts.map((a) => ({ id: a.id, title: a.title, sub: `${a.instituteName} · ${a.severity}`, meta: a.status.replace(/_/g, " "), href: `/alerts?focus=${a.id}` })) },
  ] : [];

  return (
    <div className="fixed inset-0 z-[130] flex items-start justify-center bg-slate-900/45 p-4 pt-[8vh] backdrop-blur-[2px]" role="dialog" aria-label="Global search">
      <div className="fade-in card w-full max-w-2xl overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3">
          <Search size={16} className="text-slate-400" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search institute name / ID, state, district, inspector, inspection ID, evidence ID…"
            className="min-w-0 flex-1 text-[13px] text-slate-800 outline-none placeholder:text-slate-400"
            aria-label="Search"
          />
          <kbd className="rounded border border-slate-200 px-1.5 py-[2px] text-[10px] text-slate-400">ESC</kbd>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100" aria-label="Close"><X size={15} /></button>
        </div>
        <div className="scroll-thin max-h-[62vh] overflow-y-auto p-2">
          {!debounced && <p className="px-3 py-8 text-center text-[12px] text-slate-400">Start typing to search across institutes, inspections, inspectors, evidence and alerts.</p>}
          {debounced && groups.every((g) => g.items.length === 0) && (
            <p className="px-3 py-8 text-center text-[12px] text-slate-400">No records match “{debounced}”.</p>
          )}
          {groups.map((g) => g.items.length > 0 && (
            <div key={g.key} className="mb-2">
              <p className="eyebrow px-3 py-1.5">{g.label} · {g.items.length}</p>
              <ul>
                {g.items.map((item) => (
                  <li key={item.id}>
                    <button
                      onClick={() => { router.push(item.href); onClose(); }}
                      className="flex w-full items-center gap-3 rounded px-3 py-2 text-left hover:bg-slate-50"
                    >
                      <g.icon size={14} className="flex-none text-slate-400" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-semibold text-slate-800">{item.title}</span>
                        <span className="block truncate text-[11px] text-slate-500">{item.sub}</span>
                      </span>
                      <Badge tone="neutral">{item.meta}</Badge>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <footer className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-[10px] text-slate-500">
          Search covers {data?.institutes.length ?? 0} institutes, {data?.inspections.length ?? 0} inspections, {data?.inspectors.length ?? 0} inspectors and {data?.evidence.length ?? 0} evidence items (simulated dataset).
        </footer>
      </div>
    </div>
  );
}
