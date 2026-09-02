/**
 * Home / Dashboard — assigned inspections, summary counters, inventory of
 * today's inspections with pull-to-refresh. This is the inspector's command
 * surface after login.
 */
import React, { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useApp } from "../../src/state/AppContext";
import { useInspection } from "../../src/state/InspectionContext";
import { useSync } from "../../src/state/SyncContext";
import AppHeader from "../../src/components/AppHeader";
import DemoBadge from "../../src/components/DemoBadge";
import StatCard from "../../src/components/StatCard";
import InspectionCard from "../../src/components/InspectionCard";
import { ConfirmSheet, EmptyState, ErrorBanner, InfoBanner, LoadingView, ScreenScroll, SectionTitle } from "../../src/components/ui";
import { INSPECTION_STATUS } from "../../src/constants";
import { colors, spacing } from "../../src/theme";

export default function HomeScreen() {
  const { user, logout } = useApp();
  const { inspections, loading, refreshing, listError, refreshList, runtimes, statusOf } = useInspection();
  const { pendingCount, lastMessage } = useSync();
  const router = useRouter();
  const [confirmLogout, setConfirmLogout] = useState(false);

  const items = useMemo(() => {
    const mapped = inspections.map((ins) => ({
      inspection: ins,
      status: statusOf(ins, runtimes[ins.id]),
    }));
    // High priority first, then assigned.
    const rank = { high: 0, medium: 1, low: 2 };
    return mapped.sort((a, b) => {
      if (a.status !== b.status) {
        const o = { assigned: 0, in_progress: 1, pending_sync: 2, synced: 3, completed: 4 };
        return (o[a.status] ?? 5) - (o[b.status] ?? 5);
      }
      return rank[a.inspection.priority] - rank[b.inspection.priority];
    });
  }, [inspections, runtimes, statusOf]);

  const counts = useMemo(() => {
    let assigned = 0, inProgress = 0, completed = 0, highPriority = 0;
    for (const { inspection, status } of items) {
      if (status === INSPECTION_STATUS.ASSIGNED) assigned += 1;
      if (status === INSPECTION_STATUS.IN_PROGRESS) inProgress += 1;
      if ([INSPECTION_STATUS.COMPLETED, INSPECTION_STATUS.PENDING_SYNC, INSPECTION_STATUS.SYNCED].includes(status)) completed += 1;
      if (inspection.priority === "high" && ![INSPECTION_STATUS.COMPLETED, INSPECTION_STATUS.PENDING_SYNC, INSPECTION_STATUS.SYNCED].includes(status)) highPriority += 1;
    }
    return { assigned, inProgress, completed, highPriority };
  }, [items]);

  const firstName = user?.name ? user.name.split(" ")[0] : "Inspector";

  function actionFor(item) {
    if (item.status === INSPECTION_STATUS.ASSIGNED) return "START INSPECTION";
    if (item.status === INSPECTION_STATUS.IN_PROGRESS) return "CONTINUE";
    if ([INSPECTION_STATUS.PENDING_SYNC].includes(item.status)) return "VIEW / SYNC";
    return "VIEW REPORT";
  }

  return (
    <View style={styles.screen}>
      <AppHeader
        variant="full"
        rightIcon="log-out-outline"
        onRightPress={() => setConfirmLogout(true)}
      />
      <DemoBadge />

      <ScreenScroll refreshing={refreshing} onRefresh={() => refreshList(true)}>
        {/* Greeting + sync status */}
        <View style={styles.greeting}>
          <View style={{ flex: 1 }}>
            <Text style={styles.hello}>Good day, {firstName}</Text>
            <Text style={styles.inspectorId}>Inspector ID: {user?.id || "—"}</Text>
          </View>
          {pendingCount > 0 ? (
            <View style={styles.pendingSync}>
              <Ionicons name="cloud-upload-outline" size={14} color={colors.warning} />
              <Text style={styles.pendingSyncText}>{pendingCount} pending sync</Text>
            </View>
          ) : null}
        </View>

        <ErrorBanner message={listError} onRetry={() => refreshList(true)} />
        {lastMessage ? <InfoBanner tone="info" message={lastMessage} /> : null}

        {/* Summary cards */}
        <View style={styles.statsRow}>
          <StatCard label="Assigned" count={counts.assigned} icon="briefcase-outline" tone="navy" />
          <StatCard label="In Progress" count={counts.inProgress} icon="hourglass-outline" tone="amber" />
        </View>
        <View style={[styles.statsRow, { marginTop: spacing.md }]}>
          <StatCard label="Completed" count={counts.completed} icon="checkmark-done-outline" tone="green" />
          <StatCard label="High Priority" count={counts.highPriority} icon="alert-circle-outline" tone="red" />
        </View>

        {/* Today's inspections */}
        <SectionTitle
          right={<Text style={styles.countLabel}>{items.length} assigned</Text>}
        >
          Today's Inspections
        </SectionTitle>

        {loading ? (
          <LoadingView text="Loading inspections…" />
        ) : items.length === 0 ? (
          <EmptyState
            icon="file-tray-outline"
            title="No inspections assigned."
            subtitle="New assignments from the control cell will appear here. Pull down to refresh."
          />
        ) : (
          items.map(({ inspection, status }) => (
            <InspectionCard
              key={inspection.id}
              inspection={inspection}
              status={status}
              actionLabel={actionFor({ status })}
              onAction={() => router.push(`/inspection/${inspection.id}`)}
              onPress={() => router.push(`/inspection/${inspection.id}`)}
            />
          ))
        )}
      </ScreenScroll>

      <ConfirmSheet
        visible={confirmLogout}
        title="Sign out?"
        message="Drafts and items awaiting sync will stay on this device and upload after your next login."
        confirmLabel="SIGN OUT"
        onConfirm={async () => { setConfirmLogout(false); await logout(); }}
        onCancel={() => setConfirmLogout(false)}
        confirmTone="danger"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  greeting: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  hello: { fontSize: 21, fontWeight: "700", color: colors.text },
  inspectorId: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  pendingSync: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.warningBg,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  pendingSyncText: { marginLeft: 5, fontSize: 11.5, fontWeight: "600", color: colors.warning },
  statsRow: { flexDirection: "row", gap: spacing.md },
  countLabel: { fontSize: 12.5, color: colors.textMuted },
});
