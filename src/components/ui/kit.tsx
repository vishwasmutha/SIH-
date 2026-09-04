"use client";

import { useMemo, useState, type ReactNode } from "react";
import { cn, riskTone } from "@/lib/utils";
import type { RiskLevel } from "@/lib/types";
import { ChevronDown, Inbox, Loader2, X } from "lucide-react";

/* ---------------- surfaces ---------------- */

export function Panel({
  title, subtitle, actions, children, className, dense, id,
}: {
  title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode;
  className?: string; dense?: boolean; id?: string;
}) {
  return (
    <section id={id} className={cn("card flex min-w-0 flex-col overflow-hidden", className)}>
      {(title || actions) && (
        <header className="panel-header">
          <div className="min-w-0">
            {title && <h2 className="truncate text-[13px] font-semibold tracking-[-0.01em] text-slate-800">{title}</h2>}
            {subtitle && <p className="mt-0.5 truncate text-[11.5px] text-slate-500">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-none items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn("min-w-0 flex-1", dense ? "" : "p-4")}>{children}</div>
    </section>
  );
}

export function PageHeader({
  title, subtitle, breadcrumb, actions, meta,
}: { title: string; subtitle?: string; breadcrumb?: string[]; actions?: ReactNode; meta?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {breadcrumb && breadcrumb.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-1 flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
            {breadcrumb.map((b, i) => (
              <span key={b} className="flex items-center gap-1">
                {i > 0 && <span className="text-slate-300">/</span>}
                <span className={i === breadcrumb.length - 1 ? "font-semibold text-gov-blue-700" : ""}>{b}</span>
              </span>
            ))}
          </nav>
        )}
        <h1 className="text-[21px] font-semibold leading-tight tracking-[-0.02em] text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-slate-500">{subtitle}</p>}
        {meta}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function DemoBadge({ label = "DEMONSTRATION ENVIRONMENT · SIMULATED DATA" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded border border-amber-300 bg-amber-50 px-2 py-[3px] text-[10px] font-bold uppercase tracking-[0.08em] text-amber-800">
      <span className="dot bg-amber-500" /> {label}
    </span>
  );
}

/* ---------------- badges & status ---------------- */

export function Badge({
  children, tone = "neutral", className, title,
}: { children: ReactNode; tone?: "neutral" | "blue" | "green" | "amber" | "orange" | "red" | "purple" | "navy"; className?: string; title?: string }) {
  const tones: Record<string, string> = {
    neutral: "bg-slate-100 text-slate-700 border-slate-200",
    blue: "bg-blue-50 text-blue-700 border-blue-200",
    green: "bg-emerald-50 text-emerald-700 border-emerald-200",
    amber: "bg-amber-50 text-amber-800 border-amber-200",
    orange: "bg-orange-50 text-orange-700 border-orange-200",
    red: "bg-red-50 text-red-700 border-red-200",
    purple: "bg-violet-50 text-violet-700 border-violet-200",
    navy: "bg-gov-navy-900 text-white border-gov-navy-900",
  };
  return (
    <span title={title} className={cn("inline-flex items-center gap-1 rounded border px-1.5 py-[2px] text-[10px] font-semibold uppercase tracking-[0.04em]", tones[tone], className)}>
      {children}
    </span>
  );
}

export function RiskPill({ score, level, showScore = true }: { score: number; level: RiskLevel; showScore?: boolean }) {
  const tone = riskTone[level];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded border px-1.5 py-[2px] text-[10.5px] font-bold tabular", tone.bg, tone.border, tone.text)}>
      <span className={cn("dot", tone.dot)} />
      {showScore && <span>{score}</span>}
      <span className="font-semibold tracking-[0.04em]">{level}</span>
    </span>
  );
}

export function StatusDot({ tone, label, pulse }: { tone: "green" | "amber" | "red" | "blue" | "slate" | "purple"; label?: string; pulse?: boolean }) {
  const map = { green: "bg-emerald-500", amber: "bg-amber-500", red: "bg-red-500", blue: "bg-blue-500", slate: "bg-slate-400", purple: "bg-violet-500" };
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
      <span className={cn("dot", map[tone], pulse && "dot-live")} />
      {label}
    </span>
  );
}

export function LiveIndicator({ label = "LIVE" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded bg-red-600 px-1.5 py-[2px] text-[10px] font-bold tracking-[0.08em] text-white">
      <span className="dot dot-live bg-white" /> {label}
    </span>
  );
}

/* ---------------- KPI ---------------- */

export function KpiCard({
  label, value, unit, delta, tone = "neutral", onClick, icon, hint, interactive = true,
}: {
  label: string; value: string | number; unit?: string; delta?: { value: string; direction: "up" | "down" | "flat"; good?: boolean };
  tone?: "neutral" | "blue" | "red" | "amber" | "orange" | "green" | "purple" | "navy"; onClick?: () => void; icon?: ReactNode; hint?: string; interactive?: boolean;
}) {
  const accent: Record<string, string> = {
    neutral: "bg-slate-300", blue: "bg-gov-blue-600", red: "bg-red-500", amber: "bg-amber-500",
    green: "bg-emerald-500", purple: "bg-violet-500",
  };
  const Comp = onClick && interactive ? "button" : "div";
  return (
    <Comp
      onClick={onClick}
      title={hint}
      className={cn(
        "card card-hover group relative flex min-w-0 flex-col justify-between overflow-hidden p-3 text-left",
        onClick && interactive && "cursor-pointer",
      )}
    >
      <span className={cn("absolute inset-x-0 top-0 h-[3px]", accent[tone])} />
      <div className="flex items-start justify-between gap-2">
        <p className="eyebrow leading-tight">{label}</p>
        {icon && <span className="text-slate-300 transition-colors group-hover:text-slate-400">{icon}</span>}
      </div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="tabular text-[23px] font-semibold leading-none tracking-[-0.03em] text-slate-900">{value}</span>
        {unit && <span className="text-[11px] font-medium text-slate-500">{unit}</span>}
      </div>
      <div className="mt-1.5 flex h-4 items-center gap-2">
        {delta && (
          <span className={cn("text-[11px] font-semibold", delta.direction === "up" ? (delta.good ? "text-emerald-600" : "text-red-600") : delta.direction === "down" ? (delta.good ? "text-emerald-600" : "text-red-600") : "text-slate-500")}>
            {delta.direction === "up" ? "▲" : delta.direction === "down" ? "▼" : "▬"} {delta.value}
          </span>
        )}
        {hint && <span className="truncate text-[10.5px] text-slate-400">{hint}</span>}
      </div>
    </Comp>
  );
}

/* ---------------- meters ---------------- */

export function ProgressBar({ value, tone = "blue", height = 6, label, invert }: { value: number; tone?: string; height?: number; label?: string; invert?: boolean }) {
  const colors: Record<string, string> = {
    blue: "bg-gov-blue-600", green: "bg-emerald-500", amber: "bg-amber-500", red: "bg-red-500",
    navy: "bg-gov-navy-800", purple: "bg-violet-500", slate: "bg-slate-400",
  };
  const numeric = typeof value === "number" ? value : 0;
  const color = invert
    ? numeric > 80 ? colors.red : numeric > 60 ? colors.amber : numeric > 40 ? colors.amber : colors.green
    : colors[tone] ?? colors.blue;
  return (
    <div className="w-full">
      {label && <div className="mb-1 flex items-center justify-between text-[11px] text-slate-600"><span>{label}</span><span className="tabular font-semibold">{Math.round(numeric)}</span></div>}
      <div className="w-full overflow-hidden rounded-full bg-slate-100" style={{ height }}>
        <div className={cn("h-full rounded-full transition-[width] duration-700", color)} style={{ width: `${Math.max(2, Math.min(100, numeric))}%` }} />
      </div>
    </div>
  );
}

export function RadialScore({
  value, max = 100, size = 116, label, sublabel, tone = "auto", thickness = 9,
}: { value: number; max?: number; size?: number; label?: string; sublabel?: string; tone?: "auto" | "blue" | "green" | "red" | "navy"; thickness?: number }) {
  const pct = Math.max(0, Math.min(1, value / max));
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const stroke = tone === "auto"
    ? pct >= 0.7 ? "#047857" : pct >= 0.5 ? "#D97706" : "#DC2626"
    : tone === "blue" ? "#2563EB" : tone === "green" ? "#047857" : tone === "red" ? "#DC2626" : "#10294A";
  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E8EDF3" strokeWidth={thickness} />
          <circle
            cx={size / 2} cy={size / 2} r={r} fill="none" stroke={stroke} strokeWidth={thickness}
            strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)}
            style={{ transition: "stroke-dashoffset 900ms cubic-bezier(.22,.61,.36,1)" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="tabular text-[22px] font-semibold leading-none text-slate-900">{value}</span>
          <span className="text-[10px] font-medium text-slate-400">/ {max}</span>
        </div>
      </div>
      {label && <p className="mt-1.5 text-center text-[11.5px] font-semibold text-slate-700">{label}</p>}
      {sublabel && <p className="text-center text-[10.5px] text-slate-500">{sublabel}</p>}
    </div>
  );
}

/* ---------------- tables ---------------- */

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
  width?: string;
  align?: "left" | "right" | "center";
}

export function DataTable<T extends object>({
  columns, rows, onRowClick, maxHeight = 420, empty = "No records", keyOf, dense, footer,
}: {
  columns: Column<T>[]; rows: T[]; onRowClick?: (row: T) => void; maxHeight?: number | string;
  empty?: string; keyOf?: (row: T, index: number) => string; dense?: boolean; footer?: ReactNode;
}) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const sorted = useMemo(() => {
    if (!sortKey) return rows;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return rows;
    return rows.slice().sort((a, b) => {
      const av = col.sortValue!(a); const bv = col.sortValue!(b);
      const cmp = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv));
      return dir === "asc" ? cmp : -cmp;
    });
  }, [rows, sortKey, dir, columns]);

  return (
    <div className="flex min-w-0 flex-col">
      <div className="scroll-thin overflow-auto" style={{ maxHeight }}>
        <table className="gov-table">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} style={{ width: c.width, textAlign: c.align ?? "left" }}>
                  {c.sortValue ? (
                    <button
                      className="inline-flex items-center gap-1 hover:text-gov-blue-700"
                      onClick={() => { if (sortKey === c.key) setDir(dir === "asc" ? "desc" : "asc"); else { setSortKey(c.key); setDir("desc"); } }}
                    >
                      {c.header}
                      <ChevronDown size={11} className={cn("transition-transform", sortKey === c.key ? (dir === "asc" ? "rotate-180 text-gov-blue-700" : "text-gov-blue-700") : "text-slate-300")} />
                    </button>
                  ) : c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 && (
              <tr><td colSpan={columns.length}><EmptyState compact title={empty} /></td></tr>
            )}
            {sorted.map((row, i) => (
              <tr
                key={keyOf ? keyOf(row, i) : ((row as { id?: string }).id ?? String(i))}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={onRowClick ? "cursor-pointer" : undefined}
              >
                {columns.map((c) => (
                  <td key={c.key} className={cn(dense && "py-1.5")} style={{ textAlign: c.align ?? "left" }}>{c.render(row)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {footer}
    </div>
  );
}

/* ---------------- misc ---------------- */

export function EmptyState({ title, hint, icon, compact, action }: { title: string; hint?: string; icon?: ReactNode; compact?: boolean; action?: ReactNode }) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/60 text-center", compact ? "px-4 py-6" : "px-6 py-12")}>
      <div className="mb-2 text-slate-300">{icon ?? <Inbox size={compact ? 18 : 26} />}</div>
      <p className={cn("font-semibold text-slate-600", compact ? "text-[12px]" : "text-[13px]")}>{title}</p>
      {hint && <p className="mt-1 max-w-md text-[11.5px] leading-relaxed text-slate-500">{hint}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} />;
}

export function Loading({ label = "Loading national dataset" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 py-8 text-[12px] text-slate-500">
      <Loader2 size={14} className="animate-spin text-gov-blue-600" /> {label}…
    </div>
  );
}

export function Modal({
  open, onClose, title, subtitle, children, width = "max-w-4xl", actions,
}: { open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; width?: string; actions?: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[120] flex items-start justify-center overflow-y-auto bg-slate-900/45 p-4 backdrop-blur-[2px] sm:p-8" role="dialog" aria-modal="true">
      <div className={cn("fade-in card my-4 w-full overflow-hidden shadow-[0_40px_120px_-40px_rgba(7,20,39,0.6)]", width)}>
        <header className="panel-header sticky top-0 z-10 bg-white">
          <div className="min-w-0">
            <h2 className="truncate text-[14px] font-semibold text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-[11.5px] text-slate-500">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2">
            {actions}
            <button onClick={onClose} aria-label="Close" className="rounded border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-800">
              <X size={14} />
            </button>
          </div>
        </header>
        <div className="max-h-[calc(100vh-190px)] overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}

export function Tabs({ tabs, active, onChange }: { tabs: { key: string; label: string; badge?: number }[]; active: string; onChange: (key: string) => void }) {
  return (
    <div className="scroll-thin flex gap-1 overflow-x-auto border-b border-slate-200" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.key}
          role="tab"
          aria-selected={active === t.key}
          onClick={() => onChange(t.key)}
          className={cn(
            "relative whitespace-nowrap px-3 py-2 text-[12px] font-semibold transition-colors",
            active === t.key ? "text-gov-blue-700" : "text-slate-500 hover:text-slate-800",
          )}
        >
          {t.label}
          {t.badge !== undefined && <span className="ml-1.5 rounded bg-slate-100 px-1 py-[1px] text-[10px] tabular text-slate-600">{t.badge}</span>}
          {active === t.key && <span className="absolute inset-x-2 -bottom-px h-[2px] rounded bg-gov-blue-600" />}
        </button>
      ))}
    </div>
  );
}

export function Select({
  label, value, options, onChange, className,
}: { label?: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; className?: string }) {
  return (
    <label className={cn("flex items-center gap-2 text-[11px] font-medium text-slate-500", className)}>
      {label && <span className="whitespace-nowrap uppercase tracking-[0.06em]">{label}</span>}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded border border-slate-200 bg-white px-2 py-1.5 text-[12px] font-medium text-slate-700 shadow-sm outline-none hover:border-slate-300"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Btn({
  children, onClick, variant = "secondary", size = "sm", icon, disabled, className, type = "button", title,
}: {
  children?: ReactNode; onClick?: () => void; variant?: "primary" | "secondary" | "ghost" | "danger" | "navy" | "success";
  size?: "xs" | "sm" | "md"; icon?: ReactNode; disabled?: boolean; className?: string; type?: "button" | "submit"; title?: string;
}) {
  const variants: Record<string, string> = {
    primary: "bg-gov-blue-600 text-white border-gov-blue-600 hover:bg-gov-blue-700",
    navy: "bg-gov-navy-900 text-white border-gov-navy-900 hover:bg-gov-navy-800",
    secondary: "bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50",
    ghost: "bg-transparent text-slate-600 border-transparent hover:bg-slate-100",
    danger: "bg-red-600 text-white border-red-600 hover:bg-red-700",
    success: "bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700",
  };
  const sizes: Record<string, string> = { xs: "px-2 py-1 text-[10.5px] gap-1", sm: "px-2.5 py-1.5 text-[11.5px] gap-1.5", md: "px-3.5 py-2 text-[12.5px] gap-2" };
  return (
    <button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={cn("inline-flex items-center justify-center rounded border font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50", variants[variant], sizes[size], className)}
    >
      {icon}
      {children}
    </button>
  );
}

export function KeyValue({ items, cols = 2 }: { items: { label: string; value: ReactNode; hint?: string }[]; cols?: number }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-2.5", cols === 3 ? "sm:grid-cols-3" : cols === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2")}>
      {items.map((i) => (
        <div key={i.label} className="min-w-0 border-b border-dashed border-slate-100 pb-1.5">
          <dt className="eyebrow">{i.label}</dt>
          <dd className="mt-0.5 truncate text-[12.5px] font-semibold text-slate-800" title={typeof i.value === "string" ? i.value : undefined}>{i.value}</dd>
          {i.hint && <p className="mt-0.5 text-[10.5px] text-slate-400">{i.hint}</p>}
        </div>
      ))}
    </dl>
  );
}

export function Sparkline({ values, tone = "#2563EB", height = 28 }: { values: number[]; tone?: string; height?: number }) {
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = Math.max(1, max - min);
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 100},${height - ((v - min) / span) * (height - 3) - 1.5}`).join(" ");
  return (
    <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="h-7 w-full">
      <polyline points={pts} fill="none" stroke={tone} strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function AiNotice({ children, title = "AI decision-support notice" }: { children: ReactNode; title?: string }) {
  return (
    <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3">
      <p className="eyebrow text-gov-blue-700">{title}</p>
      <p className="mt-1 text-[11.5px] leading-relaxed text-slate-700">{children}</p>
    </div>
  );
}
