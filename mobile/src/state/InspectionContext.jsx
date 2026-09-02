/**
 * InspectionContext.jsx — inspection catalogue + per-inspection runtime state.
 *
 * The catalogue is cached in AsyncStorage so the "Today's inspections" list
 * still renders when the backend is unreachable (offline-first).
 * Runtime records hold everything the inspector does for each inspection.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../services/api";
import { INSPECTION_STATUS, OP_TYPES } from "../constants";
import { loadRuntime, updateRuntime, saveRuntime, listRuntimes } from "../storage/runtimeStore";
import { readJSON, writeJSON, storageKeyFor } from "../storage/asyncStore";
import { enqueueOp } from "../services/sync";
import { listEvidence } from "../services/evidence";
import { generateReportId } from "../utils/format";

const LIST_KEY = storageKeyFor("inspections");

const InspectionContext = createContext(null);

export function InspectionProvider({ children }) {
  const [inspections, setInspections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [listError, setListError] = useState(null);
  const [runtimes, setRuntimes] = useState({});   // inspectionId → runtime
  const [evidenceByInspection, setEvidenceByInspection] = useState({}); // inspectionId → Evidence[]

  const reloadRuntimes = useCallback(async () => {
    setRuntimes(await listRuntimes());
  }, []);

  const loadEvidence = useCallback(async (inspectionId) => {
    const list = await listEvidence(inspectionId);
    setEvidenceByInspection((prev) => ({ ...prev, [inspectionId]: list }));
    return list;
  }, []);

  const refreshList = useCallback(async (asRefresh = false) => {
    if (asRefresh) setRefreshing(true); else setLoading(true);
    setListError(null);
    try {
      const list = await api.getInspections();
      setInspections(list);
      await writeJSON(LIST_KEY, list); // offline cache
    } catch (e) {
      const cached = await readJSON(LIST_KEY, null);
      if (cached && cached.length) {
        setInspections(cached);
        setListError("Showing cached list — server unreachable.");
      } else {
        setListError((e && e.message) || "Could not load inspections.");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    refreshList(false);
    reloadRuntimes();
  }, [refreshList, reloadRuntimes]);

  const getInspection = useCallback(
    async (id) => {
      const local = inspections.find((i) => i.id === id);
      if (local) return local;
      try {
        const detail = await api.getInspection(id);
        setInspections((prev) => {
          const next = prev.filter((i) => i.id !== id);
          return [detail, ...next];
        });
        return detail;
      } catch (e) {
        return local || null;
      }
    },
    [inspections]
  );

  const getRuntime = useCallback(async (id) => {
    let rt = runtimes[id];
    if (!rt) {
      rt = await loadRuntime(id);
      if (rt) setRuntimes((prev) => ({ ...prev, [id]: rt }));
    }
    return rt;
  }, [runtimes]);

  const saveRuntimePatch = useCallback(async (id, patch) => {
    const rt = await updateRuntime(id, patch);
    setRuntimes((prev) => ({ ...prev, [id]: rt }));
    return rt;
  }, []);

  /** Start an inspection: timestamp the beginning of field work. */
  const startInspection = useCallback(async (id) => {
    return saveRuntimePatch(id, { startedAt: new Date().toISOString() });
  }, [saveRuntimePatch]);

  /** Effective status = local work state combined with the server status. */
  const statusOf = useCallback((inspection, runtime) => {
    if (!runtime) return inspection ? inspection.status : INSPECTION_STATUS.ASSIGNED;
    if (runtime.submittedAt) {
      return runtime.syncedAt ? INSPECTION_STATUS.SYNCED : INSPECTION_STATUS.PENDING_SYNC;
    }
    if (runtime.startedAt) return INSPECTION_STATUS.IN_PROGRESS;
    return inspection ? inspection.status : INSPECTION_STATUS.ASSIGNED;
  }, []);

  /**
   * Final submission step — ALWAYS works offline:
   *   1. writes the runtime record (submittedAt + client report id),
   *   2. enqueues a SUBMIT_INSPECTION op,
   *   3. returns the report id so the success screen can show it instantly.
   * The sync engine uploads the report + evidence as soon as connectivity
   * allows (see SyncContext / services/sync.js).
   */
  const submitInspection = useCallback(async (id, submission) => {
    const reportId = generateReportId();
    const rt = await saveRuntimePatch(id, {
      submittedAt: new Date().toISOString(),
      reportId,
      syncStatus: "pending_sync",
      ...submission,
    });
    try {
      await enqueueOp(OP_TYPES.SUBMIT_INSPECTION, {
        inspectionId: id,
        clientReportId: reportId,
        payload: {
          checklist: submission.checklist || [],
          observations: submission.observations || "",
          severity: submission.severity || "normal",
          video_verification: submission.videoVerification || "not_requested",
          location: submission.locationSummary || {},
          evidence_ids: (submission.evidenceIds || []),
          submitted_at: rt.submittedAt,
        },
      });
    } catch (e) {
      // Queue write failure is the only non-recoverable error here.
      throw new Error("Could not queue the report for synchronization: " + (e.message || "storage error"));
    }
    return reportId;
  }, [saveRuntimePatch]);

  const value = useMemo(() => ({
    inspections,
    loading,
    refreshing,
    listError,
    runtimes,
    evidenceByInspection,
    refreshList,
    getInspection,
    getRuntime,
    saveRuntimePatch,
    startInspection,
    statusOf,
    submitInspection,
    reloadRuntimes,
    loadEvidence,
  }), [
    inspections, loading, refreshing, listError, runtimes, evidenceByInspection,
    refreshList, getInspection, getRuntime, saveRuntimePatch, startInspection,
    statusOf, submitInspection, reloadRuntimes, loadEvidence,
  ]);

  return <InspectionContext.Provider value={value}>{children}</InspectionContext.Provider>;
}

export function useInspection() {
  const ctx = useContext(InspectionContext);
  if (!ctx) throw new Error("useInspection must be used inside <InspectionProvider>");
  return ctx;
}
