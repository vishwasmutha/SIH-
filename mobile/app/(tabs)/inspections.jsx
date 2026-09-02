/**
 * My Inspections — all inspections with status filters:
 * All / Assigned / In Progress / Completed / Pending Sync.
 * Completed includes server-synced reports.
 */
import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useInspection } from "../../src/state/InspectionContext";
import AppHeader from "../../src/components/AppHeader";
import DemoBadge from "../../src/components/DemoBadge";
import InspectionCard from "../../src/components/InspectionCard";
import { EmptyState, ErrorBanner, LoadingView, ScreenScroll } from "../../src/components/ui";
import { INSPECTION_STATUS } from "../../src/constants";
import { colors, radius, spacing } from "../../src/theme";

const FILTERS = [
  { key: "all", label: "All" },
  { key: INSPECTION_STATUS.ASSIGNED, label: "Assigned" },
  { key: INSPECTION_STATUS.IN_PROGRESS, label: "In Progress" },
  { key: "completed", label: "Completed" },
  { key: INSPECTION_STATUS.PENDING_SYNC, label: "Pending Sync" },
];

export default function InspectionsScreen() {
  const { inspections, loading, refreshing, listError, refreshList, runtimes, statusOf } = useInspection();
  const router = useRouter();
  const [filter, setFilter] = useState("all");

  const items = useMemo(() => {
    const mapped = inspections.map((ins) => ({
      inspection: ins,
      status: statusOf(ins, runtimes[ins.id]),
    }));
    const isCompleted = (s) => [INSPECTION_STATUS.COMPLETED, INSPECTION_STATUS.PENDING_SYNC, INSPECTION_STATUS.SYNCED].includes(s);
    return mapped.filter(({ status }) => {
      if (filter === "all") return true;
      if (filter === "completed") return isCompleted(status);
      return status === filter;
    });
  }, [inspections, runtimes, statusOf, filter]);

  return (
    <View style={styles.screen}>
      <AppHeader variant="title" title="My Inspections" subtitle="All assignments and reports" />
      <DemoBadge />

      <View style={styles.filters}>
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <Pressable
              key={f.key}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setFilter(f.key)}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>{f.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <ScreenScroll refreshing={refreshing} onRefresh={() => refreshList(true)}>
        <ErrorBanner message={listError} onRetry={() => refreshList(true)} />
        {loading ? (
          <LoadingView text="Loading inspections…" />
        ) : items.length === 0 ? (
          <EmptyState
            icon="filter-outline"
            title="Nothing here"
            subtitle={filter === "all" ? "No inspections assigned." : "No inspections match this filter."}
          />
        ) : (
          items.map(({ inspection, status }) => (
            <InspectionCard
              key={inspection.id}
              inspection={inspection}
              status={status}
              onPress={() => router.push(`/inspection/${inspection.id}`)}
            />
          ))
        )}
      </ScreenScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  filters: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { fontSize: 12.5, fontWeight: "600", color: colors.textMuted },
  filterTextActive: { color: colors.white },
});
