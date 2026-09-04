"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/app-store";
import type { DemoUser } from "@/lib/types";
import { Btn, Loading } from "@/components/ui/kit";
import { Building2, ChevronRight, Lock, ShieldCheck, UserCheck, Users, Landmark, Activity, Eye } from "lucide-react";

const ROLE_ICON: Record<string, typeof Landmark> = {
  NATIONAL_ADMIN: Landmark, STATE_OFFICIAL: Building2, DISTRICT_OFFICIAL: UserCheck, INSPECTION_OFFICER: ShieldCheck, AUDITOR: Eye,
};

export default function LoginPage() {
  const router = useRouter();
  const { setUser, load, data } = useAppStore();
  const [accounts, setAccounts] = useState<(DemoUser & { key: string })[]>([]);
  const [selected, setSelected] = useState("national");
  const [busy, setBusy] = useState(false);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    fetch("/api/auth/login")
      .then((r) => r.json())
      .then((j) => {
        const list = (j.accounts ?? []) as (DemoUser & { key: string })[];
        setAccounts(list);
      })
      .catch(() => setAccounts([]));
  }, []);

  async function signIn() {
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ account: selected }),
      });
      const json = await res.json();
      setUser(json.user as DemoUser);
      router.push("/dashboard");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-gov-navy-950 text-white">
      <div
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage: "url(/images/login-backdrop.jpg)",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-br from-gov-navy-950/95 via-gov-navy-950/80 to-gov-navy-900/70" />
      <div className="grid-lines absolute inset-0 opacity-30" />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col px-5 py-6 lg:px-8">
        <header className="flex flex-wrap items-center gap-3">
          <div className="tricolour h-8 w-1.5 rounded-full" />
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-white/60">Government of India</p>
            <p className="text-[12.5px] font-semibold text-white/90">Ministry of Social Justice &amp; Empowerment</p>
          </div>
          <span className="ml-auto rounded border border-amber-400/40 bg-amber-400/10 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-amber-300">
            Demonstration environment · simulated data
          </span>
        </header>

        <div className="grid flex-1 items-center gap-8 py-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="fade-in max-w-2xl">
            <h1 className="text-[46px] font-extrabold leading-[1.02] tracking-[-0.035em] text-white sm:text-[58px]">
              JAN-DRISHTI
            </h1>
            <p className="mt-2 text-[15px] font-semibold text-white/85 sm:text-[17px]">National Smart Inspection &amp; Ground-Truth Intelligence Platform</p>
            <p className="mt-4 max-w-xl text-[13.5px] leading-relaxed text-white/65">
              From reported data to verified ground reality. A national command layer uniting GIS monitoring, AI CCTV analytics,
              inspector operations, evidence integrity, risk intelligence and outcome measurement for every government-supported
              institute, NGO and scheme across India.
            </p>

            <div className="mt-6 grid gap-2.5 sm:grid-cols-3">
              {[
                { icon: Activity, title: "Ground truth score", text: "Reported vs observed consistency" },
                { icon: ShieldCheck, title: "Evidence integrity", text: "Geo · time · device · hash chain" },
                { icon: Users, title: "Beneficiary voice", text: "Aggregated anonymous feedback" },
              ].map((f) => (
                <div key={f.title} className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
                  <f.icon size={16} className="text-gov-saffron" />
                  <p className="mt-1.5 text-[12px] font-semibold text-white/90">{f.title}</p>
                  <p className="text-[10.5px] leading-relaxed text-white/50">{f.text}</p>
                </div>
              ))}
            </div>

            <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-2 border-t border-white/10 pt-4 text-[11px]">
              {[
                ["States & UTs monitored", data?.states.length ?? 36],
                ["Institutions on grid", data?.institutes.length ?? 312],
                ["CCTV streams registered", data?.cameras.length ?? 1048],
                ["Inspectors connected", data?.inspectors.length ?? 280],
              ].map(([label, value]) => (
                <div key={String(label)}>
                  <dt className="uppercase tracking-[0.1em] text-white/45">{String(label)}</dt>
                  <dd className="tabular text-[19px] font-bold text-white">{String(value)}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="fade-in card border-white/15 bg-white/[0.07] p-5 backdrop-blur-md">
            <div className="mb-4 flex items-center gap-2">
              <Lock size={14} className="text-gov-saffron" />
              <h2 className="text-[13.5px] font-bold uppercase tracking-[0.08em] text-white">Secure official sign-in</h2>
            </div>
            <p className="mb-3 text-[11.5px] leading-relaxed text-white/55">
              Role-based access prototype. Select a demonstration account — no real authentication is performed.
              Production deployment integrates Parichay SSO with MFA.
            </p>

            <div className="space-y-2">
              {accounts.length === 0 && <Loading label="Loading demonstration accounts" />}
              {accounts.map((a) => {
                const Icon = ROLE_ICON[a.role] ?? Users;
                const active = selected === a.key;
                return (
                  <button
                    key={a.key}
                    onClick={() => setSelected(a.key)}
                    className={`flex w-full items-center gap-3 rounded-lg border p-2.5 text-left transition-colors ${
                      active ? "border-gov-saffron/70 bg-white/[0.12]" : "border-white/10 bg-white/[0.04] hover:border-white/25"
                    }`}
                  >
                    <span className="grid h-8 w-8 flex-none place-items-center rounded bg-white/10"><Icon size={15} className="text-white/80" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-semibold text-white">{a.roleLabel}</span>
                      <span className="block truncate text-[10.5px] text-white/55">{a.name} · {a.designation}</span>
                    </span>
                    <ChevronRight size={14} className={active ? "text-gov-saffron" : "text-white/30"} />
                  </button>
                );
              })}
            </div>

            <Btn variant="primary" size="md" className="mt-4 w-full" onClick={() => void signIn()} disabled={busy}>
              {busy ? "Establishing secure session…" : "Sign in to National Command Center"}
            </Btn>

            <p className="mt-3 text-[10px] leading-relaxed text-white/40">
              Access is logged in the immutable audit trail. All data shown in this prototype is simulated for the
              Smart India Hackathon 2026 problem statement SIH26095.
            </p>
          </div>
        </div>

        <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/10 pt-3 text-[10.5px] text-white/40">
          <span>Department of Social Justice and Empowerment</span>
          <span>Theme: Smart Automation</span>
          <span className="ml-auto">Inspector mobile application integrates through the JAN-DRISHTI field API</span>
        </footer>
      </div>
    </div>
  );
}
