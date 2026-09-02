/**
 * Sync — the offline-first synchronization console.
 *
 * Shows connectivity, queue statistics and every queued operation with its
 * status. The inspector can force a sync pass and retry failed operations.
 * Automatic sync happens on connectivity regain / app foreground (see
 * SyncContext).
 */
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSync } from "../../src/state/SyncContext";
import AppHeader from "../../src/components/AppHeader";
import DemoBadge from "../../src/components/DemoBadge";
import { Button, Card, EmptyState, InfoBanner, ScreenScroll, SectionTitle } from "../../src/components/ui";
import { OpStatusBadge } from "../../src/components/StatusBadge";
import { OP_TYPES } from "../../src/constants";
import { colors, radius, spacing } from "../../src/theme";
import { formatDateTime } from "../../src/utils/format";

export default function SyncScreen() {
  const { ops, stats, online, processing, lastSyncAt, lastMessage, syncNow, retry } = useSync();

  const opLabel = (op) =>
    op.type === OP_TYPES.EVIDENCE_UPLOAD
      ? `Evidence upload · ${op.payload.inspectionId}`
      : `Inspection report · ${op.payload.inspectionId}`;

  return (
    <View style={styles.screen}>
      <AppHeader variant="title" title="Synchronization" subtitle="Offline-first queue" />
      <DemoBadge />

      <ScreenScroll>
        {/* Connectivity card */}
        <Card>
          <View style={styles.connRow}>
            <View style={[styles.connIcon, { backgroundColor: online ? colors.successBg : colors.dangerBg }]}>
              <Ionicons name={online ? "cloud-done-outline" : "cloud-offline-outline"} size={22} color={online ? colors.success : colors.danger} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.connTitle}>{online ? "Connected" : "Offline"}</Text>
              <Text style={styles.connSub}>
                {online
                  ? "Queue operations are being pushed as they occur."
                  : "Working offline — everything is saved on this device and uploads automatically when connectivity returns."}
              </Text>
            </View>
          </View>

          <View style={styles.statsRow}>
            <StatPill label="Pending" value={stats.pending} tone="warn" />
            <StatPill label="Failed" value={stats.failed} tone="danger" />
            <StatPill label="Synced" value={stats.synced} tone="ok" />
          </View>

          {lastSyncAt ? (
            <Text style={styles.lastSync}>Last attempt: {formatDateTime(lastSyncAt)}</Text>
          ) : null}
          {lastMessage ? <View style={{ marginTop: spacing.sm }}><InfoBanner tone="info" message={lastMessage} /></View> : null}

          <View style={{ marginTop: spacing.md }}>
            <Button
              title={processing ? "SYNCING…" : "SYNC NOW"}
              onPress={syncNow}
              loading={processing}
              disabled={!online}
              icon="cloud-upload-outline"
            />
            {!online ? <Text style={styles.offlineNote}>The queue will sync automatically when the network returns.</Text> : null}
          </View>
        </Card>

        {/* Queue */}
        <SectionTitle right={<Text style={styles.countLabel}>{ops.length} operations</Text>}>
          Sync Queue
        </SectionTitle>

        {ops.length === 0 ? (
          <EmptyState
            icon="checkmark-done-circle-outline"
            title="Queue is empty"
            subtitle="Captured evidence and submitted reports appear here when they are created, even with no internet."
          />
        ) : (
          ops.map((op) => (
            <Card key={op.id} style={styles.opCard} padded={false}>
              <View style={styles.opRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.opTitle}>{opLabel(op)}</Text>
                  <Text style={styles.opSub}>
                    Created {formatDateTime(op.createdAt)}
                    {op.retryCount > 0 ? ` · retried ${op.retryCount}×` : ""}
                  </Text>
                  {op.lastError ? <Text style={styles.opError}>{op.lastError}</Text> : null}
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <OpStatusBadge status={op.status} />
                  {op.status === "FAILED" ? (
                    <Text style={styles.retryLink} onPress={() => retry(op.id)}>RETRY</Text>
                  ) : null}
                </View>
              </View>
            </Card>
          ))
        )}

        <View style={{ height: spacing.xxl }} />
      </ScreenScroll>
    </View>
  );
}

function StatPill({ label, value, tone }) {
  const meta = {
    warn: { bg: colors.warningBg, fg: colors.warning },
    danger: { bg: colors.dangerBg, fg: colors.danger },
    ok: { bg: colors.successBg, fg: colors.success },
  }[tone];
  return (
    <View style={[styles.statPill, { backgroundColor: meta.bg }]}>
      <Text style={[styles.statValue, { color: meta.fg }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  connRow: { flexDirection: "row", alignItems: "center" },
  connIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  connTitle: { fontSize: 15.5, fontWeight: "700", color: colors.text },
  connSub: { fontSize: 12.5, color: colors.textMuted, lineHeight: 18, marginTop: 2 },
  statsRow: { flexDirection: "row", gap: spacing.md, marginTop: spacing.lg },
  statPill: {
    flex: 1,
    borderRadius: radius.sm,
    alignItems: "center",
    paddingVertical: spacing.md,
  },
  statValue: { fontSize: 18, fontWeight: "800" },
  statLabel: { fontSize: 11, marginTop: 2, color: colors.textMuted },
  lastSync: { fontSize: 11.5, color: colors.textFaint, marginTop: spacing.md },
  offlineNote: { fontSize: 12, color: colors.textFaint, textAlign: "center", marginTop: spacing.sm },
  countLabel: { fontSize: 12.5, color: colors.textMuted },
  opCard: { marginBottom: spacing.sm },
  opRow: { flexDirection: "row", padding: spacing.md, alignItems: "center" },
  opTitle: { fontSize: 13.5, fontWeight: "600", color: colors.text },
  opSub: { fontSize: 11.5, color: colors.textMuted, marginTop: 2 },
  opError: { fontSize: 11.5, color: colors.danger, marginTop: 3 },
  retryLink: { color: colors.primary, fontSize: 11.5, fontWeight: "700", marginTop: 8 },
});
