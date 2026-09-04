"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Alert, Dataset, DemoUser, Inspection, InspectionMode, InspectionStatus, Notification } from "@/lib/types";
import { computeKpis, type Kpis } from "@/lib/analytics";

export type ScenarioStep =
  | "IDLE" | "ASSIGNED" | "EN_ROUTE" | "GEOFENCE_VERIFIED" | "INSPECTION_ACTIVE"
  | "LIVE_EVIDENCE" | "ANOMALY_DETECTED" | "REPORT_GENERATED" | "RISK_UPDATED";

export const SCENARIO_STEPS: { key: ScenarioStep; label: string; detail: string }[] = [
  { key: "ASSIGNED", label: "Inspector assigned", detail: "AI priority engine selected the inspector; location withheld from institute" },
  { key: "EN_ROUTE", label: "En route · GPS active", detail: "Live position streamed from the inspector mobile application" },
  { key: "GEOFENCE_VERIFIED", label: "Geo-fence verified", detail: "Device GPS confirmed inside the institute geo-fence" },
  { key: "INSPECTION_ACTIVE", label: "Inspection active", detail: "Live evidence capture and CCTV comparison started" },
  { key: "LIVE_EVIDENCE", label: "Evidence uploaded", detail: "Geo-tagged photo/video hashed and pushed to the evidence vault" },
  { key: "ANOMALY_DETECTED", label: "Anomaly detected", detail: "AI compared reported attendance with observed occupancy" },
  { key: "REPORT_GENERATED", label: "Report generated", detail: "Inspection report produced with findings and evidence references" },
  { key: "RISK_UPDATED", label: "Risk score updated", detail: "Risk and ground-truth scores recalculated; action recommended" },
];

interface AppState {
  status: "loading" | "ready" | "error";
  data: Dataset | null;
  kpis: Kpis | null;
  error: string | null;
  user: DemoUser | null;
  stateFilter: string;
  districtFilter: string;
  range: "TODAY" | "7D" | "30D" | "QUARTER" | "FY";
  scenarioStep: ScenarioStep;
  scenarioInspectionId: string | null;
  assistantOpen: boolean;
  searchOpen: boolean;
  tick: number;
  liveFeed: boolean;
  hasHydrated: boolean;
  setHasHydrated: (v: boolean) => void;
  load: () => Promise<void>;
  setUser: (user: DemoUser) => void;
  logout: () => void;
  setStateFilter: (code: string) => void;
  setDistrictFilter: (code: string) => void;
  setRange: (range: AppState["range"]) => void;
  setAssistantOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setLiveFeed: (on: boolean) => void;
  bumpTick: () => void;
  refresh: () => Promise<void>;
  assignInspection: (input: { instituteId: string; mode: InspectionMode; inspectorId?: string; reason?: string }) => Promise<Record<string, unknown>>;
  startSurpriseInspection: (instituteId: string) => Promise<Record<string, unknown>>;
  advanceInspection: (id: string, status: InspectionStatus) => Promise<void>;
  markAlert: (id: string, status: Alert["status"]) => Promise<void>;
  markEvidence: (id: string, status: "VERIFIED" | "PENDING_REVIEW" | "FLAGGED") => Promise<void>;
  startVideoCall: (inspectionId: string | null) => Promise<Record<string, unknown>>;
  addObservation: (inspectionId: string, text: string) => Promise<void>;
  escalateInspection: (inspectionId: string) => Promise<void>;
  markNotificationsRead: () => Promise<void>;
  runScenarioStep: () => Promise<void>;
  resetScenario: () => void;
  applyAssistantAction: (href: string) => void;
}

function withLocalInspection(data: Dataset, inspection: Inspection): Dataset {
  return { ...data, inspections: [inspection, ...data.inspections.filter((i) => i.id !== inspection.id)] };
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
  status: "loading",
  data: null,
  kpis: null,
  error: null,
  user: null,
  stateFilter: "ALL",
  districtFilter: "ALL",
  range: "30D",
  scenarioStep: "IDLE",
  scenarioInspectionId: null,
  assistantOpen: false,
  searchOpen: false,
  tick: 0,
  liveFeed: true,
  hasHydrated: false,
  setHasHydrated: (v) => set({ hasHydrated: v }),

  load: async () => {
    set({ status: "loading", error: null });
    try {
      const res = await fetch("/api/dataset", { cache: "no-store" });
      if (!res.ok) throw new Error(`Dataset request failed (${res.status})`);
      const json = (await res.json()) as Dataset & { demoMode: boolean };
      set({ data: json, kpis: computeKpis(json), status: "ready", error: null });
    } catch (err) {
      set({ status: "error", error: (err as Error).message });
    }
  },

  refresh: async () => {
    try {
      const res = await fetch("/api/dataset", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as Dataset;
      if (get().status !== "ready") set({ status: "ready" });
      set({ data: json, kpis: computeKpis(json) });
    } catch {
      /* keep previous dataset */
    }
  },

  setUser: (user) => set({ user }),
  logout: () => set({ user: null }),
  setStateFilter: (code) => set({ stateFilter: code, districtFilter: "ALL" }),
  setDistrictFilter: (code) => set({ districtFilter: code }),
  setRange: (range) => set({ range }),
  setAssistantOpen: (assistantOpen) => set({ assistantOpen }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  setLiveFeed: (liveFeed) => set({ liveFeed }),
  bumpTick: () => set((s) => ({ tick: s.tick + 1 })),

  assignInspection: async ({ instituteId, mode, inspectorId, reason }) => {
    const res = await fetch("/api/inspections/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ instituteId, mode, inspectorId, reason, officer: get().user?.name }),
    });
    const json = (await res.json()) as Record<string, unknown>;
    if (res.ok) {
      const data = get().data;
      const result = json as {
        inspectionId: string; inspector: { id: string; name: string; region: string }; etaMinutes: number;
        institute: { id: string; name: string; districtName: string; stateName: string; riskScore: number }; reason: string;
      };
      if (data) {
        const inst = data.institutes.find((i) => i.id === instituteId);
        const inspection: Inspection = {
          id: result.inspectionId, instituteId, instituteName: inst?.name ?? result.institute.name,
          districtName: inst?.districtName ?? "", stateName: inst?.stateName ?? "",
          inspectorId: result.inspector.id, inspectorName: result.inspector.name, mode, status: "ASSIGNED",
          reason: result.reason, assignedAt: new Date().toISOString(),
          scheduledFor: new Date(Date.now() + 30 * 60000).toISOString(), startedAt: null, submittedAt: null,
          durationMinutes: 0, distanceKm: 4.2, etaMinutes: result.etaMinutes, geofenceVerified: false,
          evidenceCount: 0, findings: [], riskBefore: inst?.riskScore ?? 0, riskAfter: null, score: null,
          locationHidden: true, occupancyObserved: null, vcInitiated: false,
        };
        set({
          data: withLocalInspection(data, inspection),
          kpis: computeKpis(withLocalInspection(data, inspection)),
          scenarioInspectionId: inspection.id,
          scenarioStep: get().scenarioStep === "IDLE" ? "ASSIGNED" : get().scenarioStep,
        });
      }
    }
    return json;
  },

  startSurpriseInspection: async (instituteId) => {
    const res = await fetch("/api/surprise-inspection", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ instituteId, officer: get().user?.name }),
    });
    const json = (await res.json()) as Record<string, unknown>;
    if (res.ok) {
      const result = json as { inspectionId: string; inspector: { id: string; name: string; region: string }; institute: { riskScore: number } };
      const data = get().data;
      if (data) {
        const inst = data.institutes.find((i) => i.id === instituteId);
        const inspection: Inspection = {
          id: result.inspectionId, instituteId, instituteName: inst?.name ?? "",
          districtName: inst?.districtName ?? "", stateName: inst?.stateName ?? "",
          inspectorId: result.inspector.id, inspectorName: result.inspector.name, mode: "AI_PRIORITY",
          status: "ASSIGNED", reason: `Surprise inspection — Risk Score ${inst?.riskScore ?? ""}`,
          assignedAt: new Date().toISOString(), scheduledFor: new Date(Date.now() + 15 * 60000).toISOString(),
          startedAt: null, submittedAt: null, durationMinutes: 0, distanceKm: 3.1, etaMinutes: 9,
          geofenceVerified: false, evidenceCount: 0, findings: [], riskBefore: inst?.riskScore ?? 0,
          riskAfter: null, score: null, locationHidden: true, occupancyObserved: null, vcInitiated: false,
        };
        const next = withLocalInspection(data, inspection);
        set({ data: next, kpis: computeKpis(next), scenarioInspectionId: inspection.id, scenarioStep: "ASSIGNED" });
      }
    }
    return json;
  },

  advanceInspection: async (id, status) => {
    const data = get().data;
    if (data) {
      const next: Dataset = {
        ...data,
        inspections: data.inspections.map((i) => (i.id === id ? { ...i, status, geofenceVerified: status === "GEOFENCE_VERIFIED" || status === "INSPECTION_ACTIVE" ? true : i.geofenceVerified, locationHidden: status === "ASSIGNED" } : i)),
      };
      set({ data: next, kpis: computeKpis(next) });
    }
    await fetch(`/api/inspections/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, officer: get().user?.name }),
    }).catch(() => undefined);
  },

  markAlert: async (id, status) => {
    const data = get().data;
    if (data) {
      const next = { ...data, alerts: data.alerts.map((a) => (a.id === id ? { ...a, status } : a)) };
      set({ data: next, kpis: computeKpis(next) });
    }
    await fetch("/api/alerts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, officer: get().user?.name }),
    }).catch(() => undefined);
  },

  markEvidence: async (id, status) => {
    const data = get().data;
    if (data) {
      const next = { ...data, evidence: data.evidence.map((e) => (e.id === id ? { ...e, status } : e)) };
      set({ data: next });
    }
    await fetch("/api/evidence", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, officer: get().user?.name }),
    }).catch(() => undefined);
  },

  startVideoCall: async (inspectionId) => {
    const res = await fetch("/api/video-call", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inspectionId, officer: get().user?.name }),
    });
    return (await res.json()) as Record<string, unknown>;
  },

  addObservation: async (inspectionId, text) => {
    const data = get().data;
    if (data) {
      const next: Dataset = {
        ...data,
        inspections: data.inspections.map((i) =>
          i.id === inspectionId ? { ...i, findings: [...i.findings, { label: "Officer observation", severity: "OK" as const, text }] } : i
        ),
      };
      set({ data: next, kpis: computeKpis(next) });
    }
    await fetch(`/api/inspections/${inspectionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ observation: text, officer: get().user?.name }),
    }).catch(() => undefined);
  },

  escalateInspection: async (inspectionId) => {
    await fetch(`/api/inspections/${inspectionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ escalate: true, officer: get().user?.name }),
    }).catch(() => undefined);
    await get().refresh();
  },

  markNotificationsRead: async () => {
    const data = get().data;
    if (data) {
      const next: Dataset = { ...data, notifications: data.notifications.map((n: Notification) => ({ ...n, read: true })) };
      set({ data: next });
    }
    await fetch("/api/notifications", { method: "PATCH" }).catch(() => undefined);
  },

  runScenarioStep: async () => {
    const idx = SCENARIO_STEPS.findIndex((s) => s.key === get().scenarioStep);
    const nextStep = SCENARIO_STEPS[Math.min(idx + 1, SCENARIO_STEPS.length - 1)];
    const id = get().scenarioInspectionId;
    set({ scenarioStep: nextStep.key });
    const map: Partial<Record<ScenarioStep, InspectionStatus>> = {
      EN_ROUTE: "EN_ROUTE",
      GEOFENCE_VERIFIED: "GEOFENCE_VERIFIED",
      INSPECTION_ACTIVE: "INSPECTION_ACTIVE",
      LIVE_EVIDENCE: "EVIDENCE_CAPTURE",
      REPORT_GENERATED: "REPORT_SUBMITTED",
      RISK_UPDATED: "REPORT_SUBMITTED",
    };
    const status = map[nextStep.key];
    if (id && status) await get().advanceInspection(id, status);
    else await get().refresh();
  },

  resetScenario: () => set({ scenarioStep: "IDLE", scenarioInspectionId: null }),

  applyAssistantAction: (href) => {
    set({ assistantOpen: false });
    if (typeof window !== "undefined") window.location.assign(href);
  },
    }),
    {
      name: "jandrishti-session",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({ user: state.user }),
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    }
  )
);
