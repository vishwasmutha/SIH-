/**
 * Live Evidence Capture — the ground-truth acquisition core.
 *
 * - expo-camera ONLY. There is deliberately NO gallery picker anywhere in
 *   this screen (expo-image-picker is not installed at all).
 * - Every capture is stamped with the verified GPS fix, accuracy, timestamps,
 *   evidence type, remarks and a SHA-256 hash, then stored in the app's
 *   document directory (survives restarts / offline).
 * - Each capture is queued as an EVIDENCE_UPLOAD operation; the offline
 *   engine pushes it as soon as the network allows.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Image, Modal, Pressable, StyleSheet, Text, TextInput, View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useLocalSearchParams, useRouter } from "expo-router";
import useInspectionData from "../../../src/state/useInspectionData";
import { captureEvidence, deleteEvidence, updateEvidence } from "../../../src/services/evidence";
import { enqueueOp } from "../../../src/services/sync";
import { useSync } from "../../../src/state/SyncContext";
import { useApp } from "../../../src/state/AppContext";
import { Button, ConfirmSheet, InfoBanner, ScreenScroll } from "../../../src/components/ui";
import EvidenceThumb from "../../../src/components/EvidenceThumb";
import { EVIDENCE_TYPES, OP_TYPES } from "../../../src/constants";
import { colors, radius, spacing } from "../../../src/theme";
import { formatDateTime } from "../../../src/utils/format";

export default function EvidenceScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { inspection, runtime, evidence, refreshEvidence, patchRuntime } = useInspectionData(id);
  const { user } = useApp();
  const { syncNow } = useSync();

  const cameraRef = useRef(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [camReady, setCamReady] = useState(false);
  const [camError, setCamError] = useState(null);
  const [flash, setFlash] = useState("off");
  const [evidenceType, setEvidenceType] = useState(EVIDENCE_TYPES[0].key);
  const [remarks, setRemarks] = useState("");
  const [capturing, setCapturing] = useState(false);
  const [selected, setSelected] = useState(null);   // evidence record under review
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (t) => { setToast(t); setTimeout(() => setToast(null), 2600); };

  // Re-trigger auto-sync when queue contents change while online.
  const onCaptureComplete = useCallback(
    (ev) => {
      refreshEvidence();
      patchRuntime({ evidenceCompletedAt: new Date().toISOString() });
      syncNow().catch(() => {});
      showToast(`Evidence saved (${ev.hash ? "SHA-256 ✓" : "awaiting hash"}) — upload queued.`);
    },
    [refreshEvidence, patchRuntime, syncNow]
  );

  async function takePhoto() {
    if (!cameraRef.current || capturing) return;
    setCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8, exif: false });
      const fix = runtime && runtime.locationFix && runtime.locationFix.fix ? runtime.locationFix.fix : null;
      const ev = await captureEvidence({
        inspectionId: id,
        inspectorId: user ? user.id : "",
        type: evidenceType,
        photoUri: photo.uri,
        fix,
        remarks,
      });
      await enqueueOp(OP_TYPES.EVIDENCE_UPLOAD, {
        inspectionId: id,
        evidenceId: ev.id,
        fileUri: ev.fileUri,
      });
      setRemarks("");
      onCaptureComplete(ev);
    } catch (e) {
      showToast("Capture failed: " + ((e && e.message) || "unknown error"));
    } finally {
      setCapturing(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await deleteEvidence(id, deleteTarget.id);
    setDeleteTarget(null);
    await refreshEvidence();
    showToast("Evidence removed.");
  }

  if (!inspection) return null;

  // Permission handling (denied / undetermined).
  if (!permission) {
    return <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>;
  }
  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Ionicons name="videocam-off-outline" size={44} color={colors.textFaint} />
        <Text style={styles.centerTitle}>Camera permission required</Text>
        <Text style={styles.centerSub}>
          Live evidence can only be captured with the phone camera. Gallery uploads are not
          permitted for inspection evidence.
        </Text>
        <Button title="GRANT CAMERA ACCESS" icon="camera-outline" onPress={requestPermission} />
      </View>
    );
  }

  const verifiedFix = runtime && runtime.locationFix && runtime.locationFix.fix;

  return (
    <View style={styles.screen}>
      <ScreenScroll contentStyle={{ padding: 0 }}>
        <InfoBanner
          tone="info"
          message="LIVE EVIDENCE — Capture evidence using the camera. Existing gallery photos cannot be submitted."
        />

        {/* Camera preview */}
        <View style={styles.cameraBox}>
          {camError ? (
            <View style={styles.camErrorBox}>
              <Ionicons name="warning-outline" size={30} color={colors.warning} />
              <Text style={styles.camErrorText}>{camError}</Text>
              <Button title="RETRY CAMERA" variant="outline" small onPress={() => { setCamError(null); setCamReady(false); }} />
            </View>
          ) : (
            <CameraView
              ref={cameraRef}
              style={{ flex: 1 }}
              facing="back"
              flash={flash}
              onCameraReady={() => setCamReady(true)}
              onMountError={(err) => setCamError("Camera unavailable: " + ((err && err.message) || "could not start"))}
            />
          )}
          <View style={styles.camTopBar}>
            <View style={styles.livePill}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>RECORDING DEVICE (LOCAL)</Text>
            </View>
            <Pressable style={styles.flashBtn} onPress={() => setFlash((f) => (f === "off" ? "on" : "off"))}>
              <Ionicons name={flash === "on" ? "flash" : "flash-off"} size={18} color="#fff" />
            </Pressable>
          </View>

          {/* Capture button */}
          <View style={styles.captureBar}>
            <View style={styles.shutterOuter}>
              <Pressable
                style={[styles.shutter, capturing && { opacity: 0.5 }]}
                disabled={capturing || !camReady || Boolean(camError)}
                onPress={takePhoto}
              >
                {capturing ? <ActivityIndicator color="#fff" /> : <View style={styles.shutterInner} />}
              </Pressable>
            </View>
          </View>
        </View>

        {/* Evidence type + remarks for the NEXT capture */}
        <View style={styles.controls}>
          <Text style={styles.controlLabel}>Evidence type for next capture</Text>
          <View style={styles.typeRow}>
            {EVIDENCE_TYPES.map((t) => {
              const active = evidenceType === t.key;
              return (
                <Pressable key={t.key} style={[styles.typeChip, active && styles.typeChipActive]} onPress={() => setEvidenceType(t.key)}>
                  <Ionicons name={t.icon} size={13} color={active ? "#fff" : colors.textMuted} />
                  <Text style={[styles.typeChipText, active && styles.typeChipTextActive]}>{t.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <TextInput
            style={styles.remarkInput}
            value={remarks}
            onChangeText={setRemarks}
            placeholder="Remarks for the next capture (optional)"
            placeholderTextColor={colors.textFaint}
          />
          <Text style={styles.stampNote}>
            {verifiedFix
              ? `Captures are stamped with your verified inspection position (${verifiedFix.latitude.toFixed(5)}, ${verifiedFix.longitude.toFixed(5)}) and GPS accuracy ±${Math.round(verifiedFix.accuracy || 0)} m.`
              : "WARNING: no verified position on record — return to location verification before capturing."}
          </Text>
        </View>

        {/* Captured evidence */}
        <View style={styles.thumbsSection}>
          <Text style={styles.thumbsTitle}>Captured evidence ({evidence ? evidence.length : 0})</Text>
          {evidence && evidence.length > 0 ? (
            <View style={styles.thumbsRow}>
              {evidence.map((ev) => (
                <EvidenceThumb key={ev.id} evidence={ev} onPress={() => setSelected(ev)} onDelete={(e) => setDeleteTarget(e)} />
              ))}
            </View>
          ) : (
            <Text style={styles.noEvidence}>
              No evidence captured yet. Point the camera and press the shutter.{"\n"}
              (Retake = capture again; tap a thumbnail to edit remarks or delete.)
            </Text>
          )}
        </View>

        <View style={{ padding: spacing.lg, paddingTop: 0 }}>
          <Button
            title="CONTINUE TO VIDEO VERIFICATION"
            icon="videocam-outline"
            onPress={() => router.push(`/inspection/${id}/video`)}
          />
        </View>
      </ScreenScroll>

      {/* Edit / review modal for one evidence item */}
      <Modal visible={Boolean(selected)} transparent animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            {selected ? (
              <>
                <Text style={styles.modalTitle}>Evidence details</Text>
                <Image source={{ uri: selected.fileUri }} style={styles.modalImage} resizeMode="cover" />
                <Text style={styles.modalMeta}>
                  {selected.typeLabel} · {formatDateTime(selected.capturedAt)}
                  {"\n"}Position: {selected.latitude ? `${selected.latitude.toFixed(5)}, ${selected.longitude.toFixed(5)}` : "n/a"} · ±{Math.round(selected.accuracy || 0)} m
                  {"\n"}SHA-256: {selected.hash ? selected.hash.slice(0, 24) + "…" : "not available"}
                </Text>

                <Text style={styles.controlLabel}>Type</Text>
                <View style={styles.typeRow}>
                  {EVIDENCE_TYPES.map((t) => (
                    <Pressable
                      key={t.key}
                      style={[styles.typeChip, selected.type === t.key && styles.typeChipActive]}
                      onPress={() => {
                        setSelected({ ...selected, type: t.key, typeLabel: t.label });
                        updateEvidence(id, selected.id, { type: t.key }).then(refreshEvidence);
                      }}
                    >
                      <Text style={[styles.typeChipText, selected.type === t.key && styles.typeChipTextActive]}>{t.label}</Text>
                    </Pressable>
                  ))}
                </View>

                <TextInput
                  style={styles.modalRemark}
                  value={selected.remarks}
                  onChangeText={(t) => setSelected({ ...selected, remarks: t })}
                  placeholder="Add remarks…"
                  placeholderTextColor={colors.textFaint}
                  multiline
                />

                <View style={styles.modalButtons}>
                  <Button
                    title="SAVE"
                    variant="primary"
                    style={{ flex: 1, marginRight: spacing.sm }}
                    onPress={async () => {
                      await updateEvidence(id, selected.id, { remarks: selected.remarks, type: selected.type });
                      setSelected(null);
                      await refreshEvidence();
                      showToast("Remarks saved.");
                    }}
                  />
                  <Button
                    title="DELETE"
                    variant="danger"
                    style={{ flex: 1 }}
                    onPress={() => { setSelected(null); setDeleteTarget(selected); }}
                  />
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>

      <ConfirmSheet
        visible={Boolean(deleteTarget)}
        title="Delete evidence?"
        message="This live capture and its integrity record will be removed from the device. This cannot be undone."
        confirmLabel="DELETE"
        confirmTone="danger"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {toast ? (
        <View style={styles.toast}><Text style={styles.toastText}>{toast}</Text></View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  centerTitle: { fontSize: 17, fontWeight: "700", color: colors.text, marginTop: spacing.md },
  centerSub: { fontSize: 13, color: colors.textMuted, textAlign: "center", marginVertical: spacing.md, lineHeight: 19 },
  cameraBox: { height: 380, backgroundColor: "#000", borderRadius: radius.md, overflow: "hidden", margin: spacing.md },
  camErrorBox: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  camErrorText: { color: colors.warning, fontSize: 13, textAlign: "center", marginBottom: spacing.md },
  camTopBar: {
    position: "absolute", top: spacing.md, left: spacing.md, right: spacing.md,
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
  },
  livePill: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.55)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999,
  },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#E74C3C", marginRight: 6 },
  liveText: { color: "#fff", fontSize: 10, fontWeight: "700", letterSpacing: 0.6 },
  flashBtn: {
    width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center", justifyContent: "center",
  },
  captureBar: {
    position: "absolute", bottom: spacing.md, left: 0, right: 0, alignItems: "center",
  },
  shutterOuter: {
    width: 72, height: 72, borderRadius: 36, borderWidth: 4, borderColor: "#fff",
    alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.15)",
  },
  shutter: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#E74C3C", alignItems: "center", justifyContent: "center" },
  shutterInner: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#fff" },
  controls: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  controlLabel: { fontSize: 12.5, fontWeight: "700", color: colors.textMuted, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.4 },
  typeRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  typeChip: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 7,
  },
  typeChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  typeChipText: { fontSize: 12, fontWeight: "600", color: colors.textMuted, marginLeft: 5 },
  typeChipTextActive: { color: "#fff" },
  remarkInput: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 13.5, color: colors.text, marginTop: spacing.md,
  },
  stampNote: { fontSize: 11.5, color: colors.textFaint, marginTop: spacing.sm, lineHeight: 17 },
  thumbsSection: { paddingHorizontal: spacing.lg, marginTop: spacing.sm },
  thumbsTitle: { fontSize: 13.5, fontWeight: "700", color: colors.text, marginBottom: spacing.md },
  thumbsRow: { flexDirection: "row", flexWrap: "wrap" },
  noEvidence: { fontSize: 12.5, color: colors.textMuted, lineHeight: 19, marginBottom: spacing.md },
  modalOverlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: "flex-end" },
  modalCard: {
    backgroundColor: colors.card, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg,
    padding: spacing.xl, maxHeight: "88%",
  },
  modalTitle: { fontSize: 17, fontWeight: "700", color: colors.text, marginBottom: spacing.md },
  modalImage: { width: "100%", height: 180, borderRadius: radius.sm, backgroundColor: colors.primaryDark },
  modalMeta: { fontSize: 12, color: colors.textMuted, lineHeight: 18, marginVertical: spacing.md },
  modalRemark: {
    backgroundColor: colors.bg, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 13.5, color: colors.text, minHeight: 70, marginTop: spacing.sm,
  },
  modalButtons: { flexDirection: "row", marginTop: spacing.md },
  toast: {
    position: "absolute", bottom: 30, alignSelf: "center",
    backgroundColor: "rgba(13,59,102,0.95)", paddingHorizontal: 16, paddingVertical: 10,
    borderRadius: radius.sm, maxWidth: "86%",
  },
  toastText: { color: "#fff", fontSize: 12.5, textAlign: "center" },
});
