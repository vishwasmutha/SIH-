"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/app-store";
import { Badge, Btn } from "@/components/ui/kit";
import { relativeTime } from "@/lib/utils";
import { AlertTriangle, BellRing, CheckCheck, Info, X } from "lucide-react";

const TONE: Record<string, { dot: string; label: string }> = {
  CRITICAL: { dot: "bg-red-500", label: "Critical" },
  HIGH: { dot: "bg-orange-500", label: "High" },
  MEDIUM: { dot: "bg-amber-500", label: "Medium" },
  LOW: { dot: "bg-blue-500", label: "Low" },
};

export function NotificationDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { data, markNotificationsRead } = useAppStore();
  const [filter, setFilter] = useState<"ALL" | "UNREAD" | "CRITICAL">("ALL");
  const notifications = (data?.notifications ?? [])
    .filter((n) => (filter === "ALL" ? true : filter === "UNREAD" ? !n.read : n.severity === "CRITICAL"));

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex justify-end bg-slate-900/30" role="dialog" aria-label="Notification centre">
      <div className="fade-in flex h-full w-full max-w-sm flex-col border-l border-slate-200 bg-white shadow-2xl">
        <header className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
          <BellRing size={16} className="text-gov-blue-700" />
          <h2 className="text-[13px] font-semibold text-slate-900">Notification Centre</h2>
          <span className="rounded bg-slate-100 px-1.5 py-[2px] text-[10px] font-bold text-slate-600">{data?.notifications.filter((n) => !n.read).length ?? 0} new</span>
          <button className="ml-auto rounded p-1 text-slate-400 hover:bg-slate-100" onClick={onClose} aria-label="Close"><X size={15} /></button>
        </header>
        <div className="flex items-center gap-1.5 border-b border-slate-100 px-4 py-2">
          {(["ALL", "UNREAD", "CRITICAL"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded px-2 py-1 text-[10.5px] font-bold uppercase tracking-[0.05em] ${filter === f ? "bg-gov-navy-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
            >
              {f}
            </button>
          ))}
          <button onClick={() => void markNotificationsRead()} className="ml-auto flex items-center gap-1 text-[11px] font-semibold text-gov-blue-700 hover:underline">
            <CheckCheck size={12} /> Mark all read
          </button>
        </div>
        <div className="scroll-thin flex-1 overflow-y-auto">
          {notifications.length === 0 && <p className="px-4 py-10 text-center text-[12px] text-slate-400">No notifications in this view.</p>}
          {notifications.map((n) => (
            <button
              key={n.id}
              onClick={() => { if (n.link) router.push(n.link); onClose(); }}
              className={`flex w-full gap-2.5 border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 ${n.read ? "" : "bg-blue-50/40"}`}
            >
              <span className={`dot mt-1.5 flex-none ${TONE[n.severity].dot} ${n.severity === "CRITICAL" ? "dot-live" : ""}`} />
              <span className="min-w-0">
                <span className="block text-[12px] font-semibold leading-snug text-slate-800">{n.title}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-500">{n.detail}</span>
                <span className="mt-1 flex items-center gap-2">
                  <Badge tone={n.severity === "CRITICAL" ? "red" : n.severity === "HIGH" ? "orange" : n.severity === "MEDIUM" ? "amber" : "blue"}>{TONE[n.severity].label}</Badge>
                  <span className="text-[10px] text-slate-400">{relativeTime(n.at, new Date("2026-02-18T10:30:00Z").getTime())}</span>
                </span>
              </span>
            </button>
          ))}
        </div>
        <footer className="flex items-center gap-2 border-t border-slate-200 px-4 py-2.5">
          <Btn onClick={() => { router.push("/alerts"); onClose(); }} variant="secondary" size="xs" icon={<AlertTriangle size={11} />}>Alert centre</Btn>
          <Btn onClick={() => { router.push("/system-health"); onClose(); }} variant="ghost" size="xs" icon={<Info size={11} />}>System health</Btn>
        </footer>
      </div>
    </div>
  );
}
