"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity, Bell, Bot, Building2, ClipboardCheck, FileBarChart, FolderLock, IndianRupee, LayoutDashboard,
  LogOut, Map as MapIcon, Menu, Radio, ScrollText, Search, Settings, ShieldAlert, Sparkles, UserCheck,
  Users, Video, X, ChevronRight, RadioTower,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/store/app-store";
import { NotificationDrawer } from "./NotificationDrawer";
import { AssistantPanel } from "./AssistantPanel";
import { GlobalSearch } from "./GlobalSearch";
import { ScenarioConsole } from "./ScenarioConsole";
import { Badge, DemoBadge, Loading } from "@/components/ui/kit";

const NAV = [
  { group: "Intelligence", items: [
    { href: "/dashboard", label: "Command Center", icon: LayoutDashboard },
    { href: "/map", label: "National Map", icon: MapIcon },
    { href: "/live-monitoring", label: "Live Monitoring", icon: Video },
  ] },
  { group: "Oversight", items: [
    { href: "/institutes", label: "Institutes & NGOs", icon: Building2 },
    { href: "/inspections", label: "Inspections", icon: ClipboardCheck },
    { href: "/risk", label: "Risk Intelligence", icon: ShieldAlert },
    { href: "/anomalies", label: "AI Anomalies", icon: Sparkles },
    { href: "/evidence", label: "Evidence Vault", icon: FolderLock },
  ] },
  { group: "Outcomes", items: [
    { href: "/funds", label: "Funds & Outcomes", icon: IndianRupee },
    { href: "/beneficiaries", label: "Beneficiary Insights", icon: Users },
    { href: "/inspectors", label: "Inspectors", icon: UserCheck },
    { href: "/alerts", label: "Alerts & Actions", icon: Bell },
  ] },
  { group: "Administration", items: [
    { href: "/reports", label: "Reports & Analytics", icon: FileBarChart },
    { href: "/ai-assistant", label: "AI Assistant", icon: Bot },
    { href: "/audit-log", label: "Audit Trail", icon: ScrollText },
    { href: "/system-health", label: "System Health", icon: Activity },
    { href: "/settings", label: "Settings", icon: Settings },
  ] },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data, status, user, load, logout, setStateFilter, stateFilter, setRange, range, setAssistantOpen, assistantOpen, bumpTick, tick } = useAppStore();
  const [navOpen, setNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scenarioOpen, setScenarioOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [clock, setClock] = useState<string>("");

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const t = setInterval(() => { bumpTick(); setClock(new Date().toLocaleTimeString("en-IN", { hour12: false, timeZone: "Asia/Kolkata" })); }, 6000);
    setClock(new Date().toLocaleTimeString("en-IN", { hour12: false, timeZone: "Asia/Kolkata" }));
    return () => clearInterval(t);
  }, [bumpTick]);
  useEffect(() => { setNavOpen(false); }, [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearchOpen(true); }
      if (e.key === "Escape") { setSearchOpen(false); setNotifOpen(false); setScenarioOpen(false); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const unread = useMemo(() => data?.notifications.filter((n) => !n.read).length ?? 0, [data, tick]);
  const states = data?.states ?? [];

  return (
    <div className="flex min-h-screen bg-gov-slate">
      {/* ---------- Sidebar ---------- */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col bg-gov-navy-950 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
          navOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center gap-2.5 border-b border-white/10 px-4 py-3.5">
          <div className="grid h-9 w-9 flex-none place-items-center rounded bg-white/10 ring-1 ring-white/15">
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
              <path d="M12 2.6 4.6 20.4h3.2L12 9.2l4.2 11.2h3.2L12 2.6Z" fill="#FF8F3C" />
              <circle cx="12" cy="15.4" r="2.6" fill="#fff" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-extrabold tracking-[0.06em] text-white">JAN-DRISHTI</p>
            <p className="truncate text-[9.5px] font-medium uppercase tracking-[0.1em] text-white/55">Ground-Truth Intelligence</p>
          </div>
          <button className="ml-auto text-white/60 lg:hidden" onClick={() => setNavOpen(false)} aria-label="Close navigation"><X size={16} /></button>
        </div>

        <nav className="scroll-thin flex-1 overflow-y-auto px-2 py-3" aria-label="Primary">
          {NAV.map((section) => (
            <div key={section.group} className="mb-3">
              <p className="px-2.5 pb-1 text-[9.5px] font-bold uppercase tracking-[0.14em] text-white/35">{section.group}</p>
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group flex items-center gap-2.5 rounded px-2.5 py-[7px] text-[12.5px] font-medium transition-colors",
                          active ? "bg-white/12 text-white ring-1 ring-inset ring-white/10" : "text-white/65 hover:bg-white/[0.07] hover:text-white",
                        )}
                      >
                        <Icon size={15} className={active ? "text-gov-saffron" : "text-white/45 group-hover:text-white/80"} strokeWidth={1.9} />
                        <span className="truncate">{item.label}</span>
                        {active && <ChevronRight size={12} className="ml-auto text-white/40" />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 px-3 py-3">
          <div className="mb-2 flex items-center gap-2 rounded bg-white/[0.06] px-2 py-1.5">
            <RadioTower size={13} className="text-emerald-400" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-white/70">Mobile App Sync</span>
            <span className="ml-auto flex items-center gap-1 text-[10px] font-bold text-emerald-400">
              <span className="dot dot-live bg-emerald-400" /> 99.1%
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="grid h-8 w-8 flex-none place-items-center rounded-full bg-white/10 text-[11px] font-bold text-white ring-1 ring-white/15">
              {user?.name.split(" ").map((p) => p[0]).slice(0, 2).join("") ?? "JD"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11.5px] font-semibold text-white">{user?.name ?? "Guest Official"}</p>
              <p className="truncate text-[9.5px] uppercase tracking-[0.08em] text-white/50">{user?.roleLabel ?? "Not signed in"}</p>
            </div>
            <button onClick={() => { logout(); router.push("/login"); }} aria-label="Logout" title="Logout" className="rounded p-1.5 text-white/50 hover:bg-white/10 hover:text-white">
              <LogOut size={14} />
            </button>
          </div>
          <p className="mt-2 text-[9px] leading-relaxed text-white/35">Ministry of Social Justice &amp; Empowerment · Dept. of Social Justice &amp; Empowerment</p>
        </div>
      </aside>

      {/* ---------- Main ---------- */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex items-center gap-3 px-3 py-2.5 lg:px-5">
            <button className="rounded border border-slate-200 p-1.5 text-slate-600 lg:hidden" onClick={() => setNavOpen(true)} aria-label="Open navigation"><Menu size={16} /></button>

            <button
              onClick={() => setSearchOpen(true)}
              className="group flex h-8 min-w-0 flex-1 max-w-md items-center gap-2 rounded border border-slate-200 bg-slate-50 px-2.5 text-left text-[12px] text-slate-400 hover:border-slate-300 hover:bg-white"
            >
              <Search size={14} className="flex-none text-slate-400" />
              <span className="truncate">Search institute, inspection, inspector, evidence…</span>
              <kbd className="ml-auto hidden rounded border border-slate-200 bg-white px-1 py-[1px] text-[9.5px] font-semibold text-slate-400 sm:block">⌘K</kbd>
            </button>

            <div className="ml-auto flex items-center gap-2">
              <DemoBadge />
              <label className="hidden items-center gap-1.5 md:flex">
                <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-slate-400">State</span>
                <select
                  value={stateFilter}
                  onChange={(e) => setStateFilter(e.target.value)}
                  className="rounded border border-slate-200 bg-white px-2 py-1 text-[11.5px] font-semibold text-slate-700"
                  aria-label="State scope"
                >
                  <option value="ALL">All India</option>
                  {states.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
                </select>
              </label>
              <label className="hidden items-center gap-1.5 lg:flex">
                <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-slate-400">Period</span>
                <select
                  value={range}
                  onChange={(e) => setRange(e.target.value as typeof range)}
                  className="rounded border border-slate-200 bg-white px-2 py-1 text-[11.5px] font-semibold text-slate-700"
                  aria-label="Date range"
                >
                  <option value="TODAY">Today</option>
                  <option value="7D">7 days</option>
                  <option value="30D">30 days</option>
                  <option value="QUARTER">Quarter</option>
                  <option value="FY">FY 2025-26</option>
                </select>
              </label>

              <button
                onClick={() => setScenarioOpen(true)}
                className="hidden items-center gap-1.5 rounded border border-gov-navy-900 bg-gov-navy-900 px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-white hover:bg-gov-navy-800 sm:flex"
              >
                <Sparkles size={13} className="text-gov-saffron" /> Demo Scenario
              </button>

              <button
                onClick={() => setAssistantOpen(true)}
                className="flex items-center gap-1.5 rounded border border-gov-blue-600 bg-gov-blue-600 px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-white hover:bg-gov-blue-700"
              >
                <Bot size={13} /> JAN-DRISHTI AI
              </button>

              <button onClick={() => setNotifOpen(true)} className="relative rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50" aria-label="Notifications">
                <Bell size={15} />
                {unread > 0 && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[9px] font-bold text-white">{unread}</span>}
              </button>

              <div className="relative">
                <button onClick={() => setProfileOpen((v) => !v)} className="flex items-center gap-2 rounded border border-slate-200 py-1 pl-1 pr-2 hover:bg-slate-50" aria-label="Profile">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-gov-navy-900 text-[9.5px] font-bold text-white">
                    {user?.name.split(" ").map((p) => p[0]).slice(0, 2).join("") ?? "JD"}
                  </span>
                  <span className="hidden text-left xl:block">
                    <span className="block text-[11px] font-semibold leading-tight text-slate-800">{user?.name ?? "Guest"}</span>
                    <span className="block text-[9px] uppercase tracking-[0.06em] text-slate-400">{user?.designation ?? "—"}</span>
                  </span>
                </button>
                {profileOpen && (
                  <div className="fade-in card absolute right-0 top-10 z-50 w-72 p-3">
                    <p className="text-[12px] font-semibold text-slate-800">{user?.name}</p>
                    <p className="text-[11px] text-slate-500">{user?.designation}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge tone="navy">{user?.roleLabel}</Badge>
                      <Badge tone="blue">{user?.employeeCode}</Badge>
                    </div>
                    <dl className="mt-3 space-y-1.5 text-[11px]">
                      <div className="flex justify-between"><dt className="text-slate-500">Scope</dt><dd className="font-semibold text-slate-700">{user?.scope.states === "ALL" ? "All India" : user?.scope.states.join(", ")}</dd></div>
                      <div className="flex justify-between"><dt className="text-slate-500">Session</dt><dd className="font-semibold text-emerald-600">Secure · MFA</dd></div>
                      <div className="flex justify-between"><dt className="text-slate-500">Data mode</dt><dd className="font-semibold text-amber-600">Simulated</dd></div>
                    </dl>
                    <div className="mt-3 flex gap-2">
                      <Link href="/settings" onClick={() => setProfileOpen(false)} className="flex-1"><Settings size={12} className="mr-1 inline" /> Settings</Link>
                      <button onClick={() => { logout(); router.push("/login"); }} className="text-red-600">Logout</button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 border-t border-slate-100 bg-slate-50/70 px-3 py-1 text-[10px] text-slate-500 lg:px-5">
            <span className="flex items-center gap-1.5 font-semibold text-emerald-600"><span className="dot dot-live bg-emerald-500" /> System operational</span>
            <span className="hidden sm:inline">IST {clock}</span>
            <span className="hidden md:inline">· Inspector mobile sync 99.1%</span>
            <span className="hidden md:inline">· AI vision engine active</span>
            <span className="ml-auto hidden truncate lg:block">
              SIH26095 · Smart Real-Time Monitoring &amp; Inspection · {data?.institutes.length ?? 0} institutions monitored
            </span>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-3 py-4 lg:px-5 lg:py-5">
          {status === "loading" && !data ? (
            <div className="grid gap-4">
              <Loading label="Connecting to national monitoring grid" />
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-[86px]" />)}
              </div>
              <div className="skeleton h-[420px]" />
            </div>
          ) : status === "error" ? (
            <div className="card mx-auto max-w-lg p-6 text-center">
              <p className="text-[13px] font-semibold text-red-700">API unavailable</p>
              <p className="mt-1 text-[12px] text-slate-500">The national dataset could not be loaded. Verify that the API and database services are reachable.</p>
              <button onClick={() => void load()} className="mt-3 rounded border border-slate-200 px-3 py-1.5 text-[12px] font-semibold">Retry</button>
            </div>
          ) : (
            children
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 py-3 text-[10.5px] leading-relaxed text-slate-500 lg:px-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold text-slate-600">JAN-DRISHTI</span>
            <span>© 2026 Ministry of Social Justice and Empowerment, Government of India</span>
            <span className="text-amber-700">Demonstration environment · all data simulated for SIH26095 prototype</span>
            <span className="ml-auto flex items-center gap-1.5"><Radio size={11} /> v1.0.0-prototype</span>
          </div>
        </footer>
      </div>

      {navOpen && <div className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden" onClick={() => setNavOpen(false)} />}
      <NotificationDrawer open={notifOpen} onClose={() => setNotifOpen(false)} />
      <AssistantPanel open={assistantOpen} onClose={() => setAssistantOpen(false)} />
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      <ScenarioConsole open={scenarioOpen} onClose={() => setScenarioOpen(false)} />
    </div>
  );
}
