/**
 * SyncContext.jsx — connectivity + sync-queue state for the tab bar badge,
 * the Sync screen and the automatic background synchronization.
 *
 * Auto-triggers a queue pass whenever:
 *   - the app boots with a valid session,
 *   - the network becomes reachable again,
 *   - the app returns to the foreground,
 *   - the inspector presses "Sync now".
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import * as Network from "expo-network";
import { AppState } from "react-native";
import { useApp } from "./AppContext";
import { loadQueue, processQueue, retryOp, getStats, isProcessing, subscribeQueue } from "../services/sync";

const SyncContext = createContext(null);

export function SyncProvider({ children }) {
  const { isAuthenticated } = useApp();
  const [ops, setOps] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, syncing: 0, failed: 0, synced: 0 });
  const [online, setOnline] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState(null);
  const [lastMessage, setLastMessage] = useState(null);
  const runningRef = useRef(false);

  const refreshStats = useCallback(async () => {
    setStats(await getStats());
  }, []);

  const runPass = useCallback(async (source) => {
    if (runningRef.current) return { processed: 0 };
    runningRef.current = true;
    setProcessing(true);
    try {
      const result = await processQueue();
      const s = await getStats();
      setStats(s);
      setLastSyncAt(new Date().toISOString());
      setLastMessage(
        result.stoppedBecauseOffline
          ? "Network unavailable — queue paused. It will resume automatically."
          : result.processed > 0
          ? `${result.processed} item${result.processed === 1 ? "" : "s"} synchronized.`
          : s.pending === 0
          ? "All items synchronized."
          : "Queue cleaned; nothing to send."
      );
      return result;
    } catch (e) {
      setLastMessage("Synchronization error: " + ((e && e.message) || "unknown"));
      return { processed: 0 };
    } finally {
      runningRef.current = false;
      setProcessing(false);
    }
  }, []);

  // Keep local queue state mirrored.
  useEffect(() => {
    const update = async () => setOps(await loadQueue());
    update();
    return subscribeQueue((q) => setOps([...q]));
  }, []);

  // Connectivity watcher.
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const s = await Network.getNetworkStateAsync();
        if (mounted) setOnline(Boolean(s.isConnected && s.isInternetReachable !== false));
      } catch (e) { /* default online */ }
    })();
    const sub = Network.addNetworkStateListener((s) => {
      setOnline(Boolean(s.isConnected && s.isInternetReachable !== false));
    });
    return () => { mounted = false; sub.remove(); };
  }, []);

  // Auto-sync triggers.
  useEffect(() => {
    if (isAuthenticated && online) runPass("boot-or-network");
  }, [isAuthenticated, online, runPass]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active" && isAuthenticated) runPass("foreground");
    });
    return () => sub.remove();
  }, [isAuthenticated, runPass]);

  const syncNow = useCallback(async () => runPass("manual"), [runPass]);

  const retry = useCallback(async (opId) => {
    await retryOp(opId);
    setOps(await loadQueue());
    await runPass("retry");
  }, [runPass]);

  const value = useMemo(() => ({
    ops,
    stats,
    online,
    processing: processing || isProcessing(),
    lastSyncAt,
    lastMessage,
    syncNow,
    retry,
    refreshStats,
    pendingCount: stats.pending + stats.failed,
  }), [ops, stats, online, processing, lastSyncAt, lastMessage, syncNow, retry, refreshStats]);

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync() {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error("useSync must be used inside <SyncProvider>");
  return ctx;
}
