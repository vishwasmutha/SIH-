/**
 * Profile — inspector identity, region, app version, sync status, logout.
 * Deliberately minimal: no sensitive data exposed on this screen.
 */
import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { useApp } from "../../src/state/AppContext";
import { useSync } from "../../src/state/SyncContext";
import AppHeader from "../../src/components/AppHeader";
import DemoBadge from "../../src/components/DemoBadge";
import { Badge, Button, Card, ConfirmSheet, InfoRow, ScreenScroll, SectionTitle } from "../../src/components/ui";
import { colors, spacing } from "../../src/theme";
import { formatDateTime } from "../../src/utils/format";
import { purgeLocalData } from "../../src/services/auth";

export default function ProfileScreen() {
  const { user, logout, isDemo } = useApp();
  const { online, lastSyncAt, stats } = useSync();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmPurge, setConfirmPurge] = useState(false);

  const version = Constants.expoConfig?.version || "1.0.0";

  return (
    <View style={styles.screen}>
      <AppHeader variant="title" title="Profile" subtitle="Inspector identity" />
      <DemoBadge />

      <ScreenScroll>
        {/* Identity card */}
        <Card>
          <View style={styles.identityRow}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={30} color={colors.white} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{user?.name || "—"}</Text>
              <Text style={styles.idText}>Inspector ID: {user?.id || "—"}</Text>
              <View style={styles.badgeRow}>
                <Badge label={user?.role || "inspector"} color={colors.primary} bg={colors.primaryLight} icon="shield-outline" size="sm" />
                {isDemo ? <Badge label="DEMO" color="#8A6D1F" bg="#FBF3DC" size="sm" /> : null}
              </View>
            </View>
          </View>

          <View style={{ marginTop: spacing.md }}>
            <InfoRow label="Assigned region" value={user?.region || "Not provided"} />
            <InfoRow label="App version" value={version} />
            <InfoRow
              label="Network"
              value={online ? "Online" : "Offline"}
              valueColor={online ? colors.success : colors.danger}
            />
            <InfoRow
              label="Last sync"
              value={lastSyncAt ? formatDateTime(lastSyncAt) : "Never"}
              last
            />
          </View>
        </Card>

        <SectionTitle>Data status</SectionTitle>
        <Card>
          <InfoRow label="Queue items" value={`${stats.total} (${stats.pending} pending, ${stats.failed} failed)`} />
          <InfoRow
            label="Device notes"
            value="Evidence files stay on this phone until the server confirms receipt."
            last
          />
        </Card>

        <SectionTitle>Session</SectionTitle>
        <Card>
          <Button title="SIGN OUT" variant="danger" icon="log-out-outline" onPress={() => setConfirmLogout(true)} />
          <View style={{ height: spacing.md }} />
          <Button title="CLEAR LOCAL DATA" variant="outline" icon="trash-outline" onPress={() => setConfirmPurge(true)} />
        </Card>

        <Text style={styles.footer}>
          Smart Monitor · Inspector Field App {"\n"}
          Government Monitoring Ecosystem — unauthorized access is prohibited.
        </Text>
        <View style={{ height: spacing.xxl }} />
      </ScreenScroll>

      <ConfirmSheet
        visible={confirmLogout}
        title="Sign out?"
        message="Drafts and items awaiting sync will stay on this device and upload after your next login."
        confirmLabel="SIGN OUT"
        confirmTone="danger"
        onConfirm={async () => { setConfirmLogout(false); await logout(); }}
        onCancel={() => setConfirmLogout(false)}
      />

      <ConfirmSheet
        visible={confirmPurge}
        title="Clear local data?"
        message="Deletes cached inspection data, drafts and the sync queue from this device. Nothing is deleted from the server."
        confirmLabel="CLEAR"
        confirmTone="danger"
        onConfirm={async () => { setConfirmPurge(false); await purgeLocalData(); await logout(); }}
        onCancel={() => setConfirmPurge(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  identityRow: { flexDirection: "row", alignItems: "center" },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.lg,
  },
  name: { fontSize: 18, fontWeight: "700", color: colors.text },
  idText: { fontSize: 12.5, color: colors.textMuted, marginTop: 3 },
  badgeRow: { flexDirection: "row", gap: 6, marginTop: 8 },
  footer: { fontSize: 11.5, color: colors.textFaint, textAlign: "center", marginTop: spacing.xl, lineHeight: 18 },
});
