/**
 * Submission success — report id, sync progress indication and next steps.
 *
 * Submission ALWAYS succeeds locally (offline-first). This screen reflects
 * the real sync state: if evidence/report uploads are still queued, the
 * progress is shown honestly until the server confirms.
 */
import React, { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import useInspectionData from "../../../src/state/useInspectionData";
import { useSync } from "../../../src/state/SyncContext";
import { Button, Card, InfoBanner, LoadingView } from "../../../src/components/ui";
import { OP_TYPES } from "../../../src/constants";
import { colors, radius, spacing } from "../../../src/theme";
import { formatDateTime } from "../../../src/utils/format";

export default function SuccessScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { inspection, runtime, loading } = useInspectionData(id);
  const { ops, stats, online } = useSync();

  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1200);
    return () => clearInterval(t);
  }, []);

  // Upload progress for THIS inspection's evidence + report.
  const ourOps = useMemo(
    () => ops.filter((o) => o.payload && o.payload.inspectionId === id),
    [ops, id]
  );
  const evidenceOps = ourOps.filter((o) => o.type === OP_TYPES.EVIDENCE_UPLOAD);
  const reportOp = ourOps.find((o) => o.type === OP_TYPES.SUBMIT_INSPECTION);
  const syncedCount = evidenceOps.filter((o) => o.status === "SYNCED").length;

  if (loading || !runtime) return <LoadingView text="Loading submission…" />;

  const reportId = runtime.serverReportId || runtime.reportId || "—";
  const fullySynced = reportOp && reportOp.status === "SYNCED";
  const uploading = !fullySynced && online;

  return (
    <View style={styles.screen}>
      <View style={styles.hero}>
        <View style={styles.checkBadge}>
          <Ionicons name="checkmark" size={46} color={colors.white} />
        </View>
        <Text style={styles.heroTitle}>Inspection Submitted</Text>
        <Text style={styles.heroSub}>Report ID: {reportId}</Text>
        <View style={styles.rule} />
        <Text style={styles.heroFoot}>
          {runtime.submittedAt ? `Submitted ${formatDateTime(runtime.submittedAt)}` : ""}
        </Text>
      </View>

      <View style={styles.body}>
        <Card>
          {/* Honest synchronization status */}
          {fullySynced ? (
            <InfoBanner tone="ok" message="Your inspection has been synchronized with the control cell." />
          ) : uploading ? (
            <InfoBanner
              tone="info"
              message={
                evidenceOps.length
                  ? `Uploading evidence ${Math.min(syncedCount + 1, evidenceOps.length)}/${evidenceOps.length}…`
                  : "Synchronizing report — please wait…"
              }
            />
          ) : (
            <InfoBanner
              tone="warn"
              message="You are offline. The report is saved on this device and will synchronize automatically when connectivity returns."
            />
          )}

          <View style={styles.statsRow}>
            <Stat label="Evidence" value={ourOps.length === 0 ? "local" : `${syncedCount}/${evidenceOps.length}`} />
            <Stat label="Report" value={fullySynced ? "Synced ✓" : uploading ? "Sending…" : "Queued"} />
            <Stat label="Queue" value={`${stats.pending + stats.failed} pending`} />
          </View>

          <Text style={styles.note}>
            {inspection ? `Institute: ${inspection.instituteName}` : ""}
            {"\n"}Evidence files, GPS stamps and the integrity hash remain on this device until the server confirms receipt.
          </Text>
        </Card>

        <View style={{ marginTop: spacing.lg }}>
          <Button title="GO TO DASHBOARD" icon="home-outline" onPress={() => router.dismissTo("/home")} />
          <View style={{ height: spacing.md }} />
          <Button title="VIEW SYNC QUEUE" variant="outline" icon="cloud-upload-outline" onPress={() => router.replace("/sync")} />
        </View>
      </View>
    </View>
  );
}

function Stat({ label, value }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  hero: {
    backgroundColor: colors.primary,
    alignItems: "center",
    paddingTop: 42,
    paddingBottom: 34,
    paddingHorizontal: spacing.xl,
  },
  checkBadge: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.success,
    borderWidth: 4,
    borderColor: "rgba(255,255,255,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitle: { color: "#fff", fontSize: 22, fontWeight: "800", marginTop: spacing.lg },
  heroSub: { color: colors.accent, fontSize: 15, fontWeight: "600", marginTop: 6, letterSpacing: 0.5 },
  rule: { width: 48, height: 3, backgroundColor: colors.accent, borderRadius: 2, marginTop: spacing.md, marginBottom: spacing.md },
  heroFoot: { color: "#A9C3E0", fontSize: 12.5 },
  body: { padding: spacing.lg },
  statsRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  stat: {
    flex: 1,
    backgroundColor: colors.bg,
    borderRadius: radius.sm,
    alignItems: "center",
    paddingVertical: spacing.md,
  },
  statValue: { fontSize: 14, fontWeight: "800", color: colors.text },
  statLabel: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  note: { fontSize: 12, color: colors.textMuted, lineHeight: 18, marginTop: spacing.md },
});
