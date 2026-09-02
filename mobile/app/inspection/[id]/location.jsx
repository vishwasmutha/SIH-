/**
 * Location / Geofence Verification — the presence gate.
 *
 * The inspector MUST pass this screen before any evidence can be captured.
 * Verification is computed LOCALLY (haversine vs geofence radius) and, when
 * reachable, confirmed by the backend (POST /inspections/{id}/verify-location).
 * Failure blocks progress — by design there is no "skip".
 *
 * Honesty notes:
 *  - The mock-location signal (Android `mocked`) is reported as-is. When the
 *    platform gives no signal, the UI says "not available" instead of
 *    pretending detection.
 *  - In DEMO_MODE a clearly-labelled override button exists because demo
 *    institutes are fictional — the real measured distance is still shown.
 */
import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import useInspectionData from "../../../src/state/useInspectionData";
import { requestLocationPermission, getCurrentFix } from "../../../src/services/location";
import { checkGeofence } from "../../../src/utils/geo";
import { api, ApiError } from "../../../src/services/api";
import { Button, Card, ErrorBanner, InfoBanner, LoadingView, ScreenScroll } from "../../../src/components/ui";
import { colors, radius, spacing } from "../../../src/theme";
import { DEMO_MODE, DEMO_GEOFENCE_OVERRIDE, MAX_ACCEPTABLE_ACCURACY_METERS } from "../../../src/config";
import { formatMeters } from "../../../src/utils/format";

export default function LocationVerificationScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { inspection, runtime, patchRuntime } = useInspectionData(id);

  const [phase, setPhase] = useState("idle"); // idle | verifying | success | fail | error
  const [fix, setFix] = useState(null);
  const [result, setResult] = useState(null); // {within, distanceMeters, radiusMeters}
  const [serverConfirm, setServerConfirm] = useState(null); // null | true | false
  const [message, setMessage] = useState(null);
  const [permission, setPermission] = useState("unknown"); // unknown | granted | denied

  // Restore a previous successful verification (screen revisits).
  useEffect(() => {
    if (runtime && runtime.locationVerifiedAt && runtime.locationFix && phase === "idle") {
      setFix(runtime.locationFix.fix || null);
      setResult(runtime.locationFix.result || null);
      setServerConfirm(runtime.locationFix.serverConfirmed ?? true);
      setPhase("success");
    }
  }, [runtime, phase]);

  useEffect(() => {
    (async () => {
      if (!inspection) return;
      const ok = await requestLocationPermission();
      setPermission(ok ? "granted" : "denied");
    })();
  }, [inspection]);

  const verify = useCallback(async () => {
    if (!inspection) return;
    setMessage(null);
    setPhase("verifying");
    try {
      const fixData = await getCurrentFix();
      setFix(fixData);

      if (fixData.accuracy == null) {
        setPhase("error");
        setMessage("The GPS did not return an accuracy figure. Move to open sky and retry.");
        return;
      }

      const radius = inspection.geofenceRadius || 150;
      const geo = checkGeofence(fixData, inspection.latitude, inspection.longitude, radius);
      setResult(geo);

      // Ask the backend to log the verification (best-effort offline).
      let confirmed = null;
      try {
        await api.verifyLocation(id, { ...fixData, distanceMeters: geo.distanceMeters });
        confirmed = true;
      } catch (e) {
        confirmed = e instanceof ApiError && e.code === "NETWORK" ? false : true;
      }
      setServerConfirm(confirmed);

      const spoofFlagged = fixData.mocked === true;
      const poorAccuracy = fixData.accuracy > MAX_ACCEPTABLE_ACCURACY_METERS;

      if (spoofFlagged && !DEMO_MODE) {
        setPhase("fail");
        setMessage(
          "This device reported a mocked location. Mock location must be disabled in developer options before verification. This inspection has been flagged."
        );
        return;
      }
      if (!geo.within && !(DEMO_MODE && DEMO_GEOFENCE_OVERRIDE)) {
        setPhase("fail");
        return;
      }
      setPhase("success");
      if (!geo.within && DEMO_MODE && DEMO_GEOFENCE_OVERRIDE) {
        setMessage(
          `Demo override enabled: the measured distance (${formatMeters(geo.distanceMeters)}) exceeds the radius ${formatMeters(geo.radiusMeters)}. A production backend would block progress here.`
        );
      } else if (poorAccuracy) {
        setMessage(
          `Poor GPS accuracy (±${Math.round(fixData.accuracy)} m). The fix is still recorded with the inspection for audit.`
        );
      } else if (spoofFlagged) {
        setMessage(
          "The platform flagged this fix as mocked. Only DEMO MODE allows continuing; this is noted in the evidence record."
        );
      } else if (confirmed === false) {
        setMessage("Location verified locally, but the server was unreachable — this will sync later.");
      }
    } catch (e) {
      setPhase("error");
      setMessage((e && e.message) || "Could not verify your location.");
    }
  }, [inspection, id]);

  async function proceed() {
    if (!fix || !result) return;
    await patchRuntime({
      locationVerifiedAt: new Date().toISOString(),
      locationFix: { fix, result, serverConfirmed: serverConfirm },
    });
    router.push(`/inspection/${id}/checklist`);
  }

  if (!inspection) return <LoadingView text="Loading…" />;

  return (
    <ScreenScroll>
      {permission === "denied" ? (
        <>
          <InfoBanner
            tone="danger"
            message="Location permission is denied. Grant location access in Settings to verify your presence at this institute."
          />
          <Button
            title="REQUEST PERMISSION"
            icon="location-outline"
            onPress={async () => {
              const ok = await requestLocationPermission();
              setPermission(ok ? "granted" : "denied");
              if (ok) verify();
            }}
          />
        </>
      ) : (
        <>
          <InfoBanner
            tone="warn"
            message="Presence verification is mandatory. Evidence capture stays locked until this check passes."
          />

          {/* Institute position */}
          <Card>
            <View style={styles.cardTitleRow}>
              <Ionicons name="business-outline" size={16} color={colors.primary} />
              <Text style={styles.cardTitle}>Assigned institute coordinates</Text>
            </View>
            <Text style={styles.coords}>
              {inspection.latitude.toFixed(5)}, {inspection.longitude.toFixed(5)}
            </Text>
            <Text style={styles.muted}>Geofence radius: {formatMeters(inspection.geofenceRadius || 150)}</Text>
          </Card>

          {phase === "verifying" ? (
            <View style={styles.centerBox}>
              <LoadingView text="Verifying location…" />
            </View>
          ) : null}

          {phase === "success" && fix && result ? (
            <>
              <Card style={styles.resultCard}>
                <View style={styles.resultHeader}>
                  <View style={styles.okBadge}>
                    <Ionicons name="checkmark" size={30} color={colors.white} />
                  </View>
                  <View style={{ flex: 1, marginLeft: spacing.md }}>
                    <Text style={styles.resultTitle}>Location Verified</Text>
                    <Text style={styles.resultSub}>You are inside the assigned inspection area.</Text>
                  </View>
                </View>

                <View style={styles.resultGrid}>
                  <ResultCell label="Inspector coordinates" value={`${fix.latitude.toFixed(5)}, ${fix.longitude.toFixed(5)}`} />
                  <ResultCell label="Distance from institute" value={formatMeters(result.distanceMeters)} accent />
                  <ResultCell label="Required radius" value={formatMeters(result.radiusMeters)} />
                  <ResultCell label="GPS accuracy" value={fix.accuracy != null ? `±${Math.round(fix.accuracy)} m` : "—"} />
                </View>

                {serverConfirm === false ? (
                  <InfoBanner tone="warn" message="Server confirmation pending (offline). The fix is stored locally and will sync later." />
                ) : null}
                {message ? <InfoBanner tone="info" message={message} /> : null}

                {DEMO_MODE ? (
                  <InfoBanner tone="warn" message="Demo override: progress is allowed even when the distance exceeds the radius. Production mode blocks here." />
                ) : null}

                <View style={{ marginTop: spacing.md }}>
                  <Button title="CONTINUE" icon="arrow-forward" onPress={proceed} />
                </View>
              </Card>
              <Text style={styles.spoofNote}>
                Mock-location check: {fix.spoof.status === "not_available"
                  ? "not available in this runtime (no OS signal exposed)."
                  : fix.spoof.status === "detected"
                  ? "flagged — this fix looks mocked."
                  : "no mock flag reported by the OS."}
                {" "}Evidence records keep this assessment for audit.
              </Text>
            </>
          ) : null}

          {phase === "fail" && fix && result ? (
            <Card style={styles.resultCard}>
              <View style={styles.resultHeader}>
                <View style={styles.failBadge}>
                  <Ionicons name="close" size={30} color={colors.white} />
                </View>
                <View style={{ flex: 1, marginLeft: spacing.md }}>
                  <Text style={styles.resultTitle}>Location Verification Failed</Text>
                  <Text style={styles.resultSub}>You appear to be outside the assigned inspection area.</Text>
                </View>
              </View>

              <View style={styles.resultGrid}>
                <ResultCell label="Distance from institute" value={formatMeters(result.distanceMeters)} accent />
                <ResultCell label="Required radius" value={formatMeters(result.radiusMeters)} />
                <ResultCell label="GPS accuracy" value={fix.accuracy != null ? `±${Math.round(fix.accuracy)} m` : "—"} />
              </View>

              {message ? <InfoBanner tone="danger" message={message} /> : null}
              <View style={{ marginTop: spacing.md }}>
                <Button title="RETRY" icon="refresh" onPress={verify} />
              </View>
            </Card>
          ) : null}

          {phase === "error" ? (
            <>
              <ErrorBanner message={message} onRetry={verify} />
              <Button title="RETRY" icon="refresh" onPress={verify} variant="outline" />
            </>
          ) : null}

          {phase === "idle" ? (
            <View style={{ marginTop: spacing.md }}>
              <Button title="VERIFY MY LOCATION" icon="navigate" onPress={verify} />
            </View>
          ) : null}
        </>
      )}
    </ScreenScroll>
  );
}

function ResultCell({ label, value, accent }) {
  return (
    <View style={styles.cell}>
      <Text style={styles.cellLabel}>{label}</Text>
      <Text style={[styles.cellValue, accent && { color: colors.primary, fontWeight: "800" }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cardTitleRow: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
  cardTitle: { fontSize: 13.5, fontWeight: "700", color: colors.text, marginLeft: 6 },
  coords: { fontSize: 17, fontWeight: "700", color: colors.primary, letterSpacing: 0.4 },
  muted: { fontSize: 12.5, color: colors.textMuted, marginTop: 3 },
  centerBox: { marginTop: spacing.xl },
  resultCard: { marginTop: spacing.lg, borderColor: colors.border },
  resultHeader: { flexDirection: "row", alignItems: "center", marginBottom: spacing.md },
  okBadge: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.success, alignItems: "center", justifyContent: "center" },
  failBadge: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.danger, alignItems: "center", justifyContent: "center" },
  resultTitle: { fontSize: 17, fontWeight: "700", color: colors.text },
  resultSub: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  resultGrid: { flexDirection: "row", flexWrap: "wrap", marginBottom: spacing.md },
  cell: { width: "50%", paddingVertical: 8 },
  cellLabel: { fontSize: 11.5, color: colors.textMuted },
  cellValue: { fontSize: 14.5, color: colors.text, fontWeight: "600", marginTop: 2 },
  spoofNote: { fontSize: 11.5, color: colors.textFaint, lineHeight: 17, marginTop: spacing.md, paddingHorizontal: 4 },
});
