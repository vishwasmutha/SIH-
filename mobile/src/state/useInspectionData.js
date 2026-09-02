/**
 * useInspectionData.js — single hook that loads everything a flow screen
 * needs: the inspection record, its runtime progress, its evidence list and
 * the effective status. Screens stay small and consistent.
 */
import { useCallback, useEffect, useState } from "react";
import { useInspection } from "./InspectionContext";

export default function useInspectionData(id) {
  const {
    getInspection, getRuntime, statusOf, saveRuntimePatch, loadEvidence,
    evidenceByInspection,
  } = useInspection();

  const [inspection, setInspection] = useState(null);
  const [runtime, setRuntime] = useState(null);
  const [evidence, setEvidence] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const ins = await getInspection(id);
      if (!ins) {
        setError("This inspection could not be found on the device or the server.");
      } else {
        setInspection(ins);
      }
      const rt = await getRuntime(id);
      setRuntime(rt);
      const ev = await loadEvidence(id);
      setEvidence(ev);
    } catch (e) {
      setError((e && e.message) || "Could not load inspection data.");
    } finally {
      setLoading(false);
    }
  }, [id, getInspection, getRuntime, loadEvidence]);

  useEffect(() => { reload(); }, [reload]);

  const patchRuntime = useCallback(async (patch) => {
    const rt = await saveRuntimePatch(id, patch);
    setRuntime(rt);
    return rt;
  }, [id, saveRuntimePatch]);

  const refreshEvidence = useCallback(async () => {
    const ev = await loadEvidence(id);
    setEvidence(ev);
    return ev;
  }, [id, loadEvidence]);

  return {
    inspection,
    runtime,
    evidence: evidence !== null ? evidence : evidenceByInspection[id] || null,
    loading,
    error,
    reload,
    patchRuntime,
    refreshEvidence,
    effectiveStatus: inspection ? statusOf(inspection, runtime) : null,
  };
}
