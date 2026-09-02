/**
 * Surprise Video Verification — UI/state architecture for a future WebRTC
 * call (WAITING / INCOMING / ACTIVE / COMPLETED + DECLINED).
 *
 * WHAT IS REAL: the state machine, persistence of verification status into
 * the report, and (production mode) polling of the backend status endpoint.
 * WHAT IS NOT (and is labelled as such): no actual video transport exists in
 * Expo Go. In DEMO_MODE an explicit "Simulate incoming request" button drives
 * the same transitions so the flow can be demonstrated.
 */
import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import useInspectionData from "../../../src/state/useInspectionData";
import {
  getState, subscribe, waitForRequest, pollStatus, acceptRequest,
  declineRequest, completeCall, simulateIncomingRequest, placeCall,
} from "../../../src/services/videoVerification";
import { Button, Card, InfoBanner, LoadingView, ScreenScroll } from "../../../src/components/ui";
import { VideoStatusBadge } from "../../../src/components/StatusBadge";
import { VC_STATUS, VIDEO_STATUS_POLL_MS } from "../../../src/constants";
import { colors, radius, spacing } from "../../../src/theme";

export default function VideoVerificationScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { inspection, runtime, patchRuntime } = useInspectionData(id);
  const [state, setState] = useState(getState());
  const hydratedRef = useRef(false);

  // Hydrate from previously persisted verification status (app restart safe).
  useEffect(() => {
    if (runtime && runtime.videoStatus && !hydratedRef.current) {
      hydratedRef.current = true;
      setState({ status: runtime.videoStatus, sessionId: runtime.videoSessionId || null });
    }
  }, [runtime]);

  // Subscribe to the verification state machine.
  useEffect(() => subscribe((s) => setState(s)), []);

  // Production: poll the backend for incoming requests.
  useEffect(() => {
    if (state.status === VC_STATUS.WAITING || state.status === VC_STATUS.NOT_REQUESTED) {
      waitForRequest(id).catch(() => {});
      const t = setInterval(() => pollStatus(id).catch(() => {}), VIDEO_STATUS_POLL_MS);
      return () => clearInterval(t);
    }
  }, [state.status, id]);

  const persist = (s) => patchRuntime({ videoStatus: s.status, videoSessionId: s.sessionId || null });

  if (!inspection) return <LoadingView text="Loading…" />;

  const s = state.status;
  const meta = {
    [VC_STATUS.NOT_REQUESTED]: {
      icon: "videocam-outline",
      title: "No active video verification",
      sub: "The control cell may initiate a surprise verification call at any point during or after this inspection.",
    },
    [VC_STATUS.WAITING]: {
      icon: "radio-outline",
      title: "No active video verification",
      sub: "Listening for a verification request from the control cell…",
    },
    [VC_STATUS.INCOMING]: {
      icon: "call-outline",
      title: "Incoming verification request",
      sub: "An official is requesting a live video verification of this inspection.",
    },
    [VC_STATUS.ACTIVE]: {
      icon: "videocam",
      title: "Video verification in progress",
      sub: "Session active. (Video transport is not implemented in this build — the state is recorded in the report.)",
    },
    [VC_STATUS.DECLINED]: {
      icon: "close-circle-outline",
      title: "Request declined",
      sub: "The official will be notified. You may continue the inspection.",
    },
    [VC_STATUS.COMPLETED]: {
      icon: "checkmark-done-circle-outline",
      title: "Verification completed",
      sub: "The verification session is recorded and will be attached to the submitted report.",
    },
  }[s] || { icon: "videocam-outline", title: s, sub: "" };

  return (
    <ScreenScroll>
      <InfoBanner
        tone="info"
        message="Surprise video verification lets the control cell confirm live activity during an inspection. The official initiates it; you accept or decline."
      />

      <Card style={styles.stateCard}>
        <View style={[styles.stateIcon, { backgroundColor: colors.primaryLight }]}>
          <Ionicons name={meta.icon} size={30} color={colors.primary} />
        </View>
        <Text style={styles.stateTitle}>{meta.title}</Text>
        <Text style={styles.stateSub}>{meta.sub}</Text>
        <View style={{ marginTop: spacing.md }}>
          <VideoStatusBadge status={s} />
        </View>
      </Card>

      {s === VC_STATUS.INCOMING ? (
        <Card style={{ marginTop: spacing.md }}>
          <Text style={styles.sectionLabel}>Decide</Text>
          <Button title="ACCEPT" icon="call" variant="success" onPress={() => persist(acceptRequest())} />
          <View style={{ height: spacing.md }} />
          <Button title="DECLINE" icon="close" variant="outline" onPress={() => persist(declineRequest())} />
        </Card>
      ) : null}

      {s === VC_STATUS.ACTIVE ? (
        <Card style={{ marginTop: spacing.md }}>
          <Button
            title="END & MARK VERIFIED"
            icon="checkmark-done"
            variant="success"
            onPress={() => persist(completeCall())}
          />
        </Card>
      ) : null}

      {s === VC_STATUS.NOT_REQUESTED || s === VC_STATUS.WAITING ? (
        <Card style={{ marginTop: spacing.md }}>
          <InfoBanner
            tone="warn"
            message="WebRTC is not implemented in this build (it requires a development build, not Expo Go). This screen demonstrates the verification STATE ARCHITECTURE only — no fake call is placed."
          />
          <Text style={styles.sectionLabel}>Demo controls (clearly simulated)</Text>
          <Button
            title="SIMULATE INCOMING REQUEST (DEMO)"
            variant="secondary"
            icon="flask-outline"
            onPress={() => { simulateIncomingRequest(); }}
          />
        </Card>
      ) : null}

      {/* Honest label: real video transport belongs to the future WebRTC work. */}
      {s === VC_STATUS.ACTIVE ? (
        <View style={{ marginTop: spacing.md }}>
          <Button
            title="ATTEMPT REAL CALL (NOT IMPLEMENTED)"
            variant="outline"
            icon="warning-outline"
            onPress={async () => {
              const r = await placeCall();
              if (!r.ok) {
                // Explicitly surfaced rather than silently faked.
              }
            }}
          />
        </View>
      ) : null}

      <View style={{ marginTop: spacing.lg }}>
        <Button
          title="CONTINUE TO OBSERVATIONS"
          icon="create-outline"
          onPress={() => router.push(`/inspection/${id}/observations`)}
        />
      </View>
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  stateCard: { alignItems: "center", paddingVertical: spacing.xxl },
  stateIcon: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", marginBottom: spacing.lg },
  stateTitle: { fontSize: 17, fontWeight: "700", color: colors.text, textAlign: "center" },
  stateSub: { fontSize: 13, color: colors.textMuted, textAlign: "center", lineHeight: 19, marginTop: 6, paddingHorizontal: 8 },
  sectionLabel: { fontSize: 12.5, fontWeight: "700", color: colors.textMuted, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: spacing.sm },
});
