/**
 * Inspector identity preflight — captures a live front-camera selfie before
 * an inspection starts. The record is ready for server-side face matching,
 * while the offline app only verifies that a live capture was completed.
 */
import React, { useRef, useState } from "react";
import { ActivityIndicator, Image, StyleSheet, Text, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import useInspectionData from "../../../src/state/useInspectionData";
import { Button, InfoBanner, ScreenScroll } from "../../../src/components/ui";
import { colors, radius, spacing } from "../../../src/theme";

export default function VerifyInspectorScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { inspection, patchRuntime } = useInspectionData(id);
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraReady, setCameraReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [photoUri, setPhotoUri] = useState(null);
  const [error, setError] = useState(null);
  const cameraRef = useRef(null);

  async function captureAndContinue() {
    if (!cameraRef.current || !cameraReady || capturing) return;
    setCapturing(true);
    setError(null);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.65, skipProcessing: true });
      setPhotoUri(photo.uri);
      await patchRuntime({
        identityVerifiedAt: new Date().toISOString(),
        identityVerification: { method: "live_camera_capture", status: "captured", photoUri: photo.uri },
      });
      router.replace(`/inspection/${id}/location`);
    } catch (e) {
      setError((e && e.message) || "The identity check could not be completed.");
    } finally {
      setCapturing(false);
    }
  }

  if (!inspection) return null;
  if (!permission) return <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>;
  if (!permission.granted) {
    return (
      <ScreenScroll>
        <View style={styles.hero}><View style={styles.iconCircle}><Ionicons name="scan-outline" size={30} color={colors.primary} /></View><Text style={styles.title}>Verify your identity</Text><Text style={styles.subtitle}>A live camera capture is required before this field visit begins.</Text></View>
        <InfoBanner tone="warn" message="Camera access is used for a live inspector check. Gallery images are not accepted." />
        <Button title="GRANT CAMERA ACCESS" icon="camera-outline" onPress={requestPermission} />
      </ScreenScroll>
    );
  }

  return (
    <ScreenScroll contentStyle={{ paddingTop: spacing.md }}>
      <View style={styles.hero}><View style={styles.iconCircle}><Ionicons name="person-circle-outline" size={30} color={colors.primary} /></View><Text style={styles.title}>Inspector identity check</Text><Text style={styles.subtitle}>Look into the camera and capture a live selfie before inspecting {inspection.instituteName}.</Text></View>
      {error ? <InfoBanner tone="danger" message={error} /> : null}
      <View style={styles.cameraFrame}>
        {photoUri ? <Image source={{ uri: photoUri }} style={styles.camera} /> : <CameraView ref={cameraRef} style={styles.camera} facing="front" onCameraReady={() => setCameraReady(true)} onMountError={() => setError("Camera unavailable. Check permissions and try again.")} />}
        <View style={styles.guide}><View style={styles.guideOval} /><Text style={styles.guideText}>Position your face inside the frame</Text></View>
      </View>
      <InfoBanner tone="info" message="This offline check records a live capture for later server-side face matching. No gallery upload is used." />
      <Button title={photoUri ? "CONTINUE TO GPS CHECK" : "CAPTURE & CONTINUE"} icon={photoUri ? "arrow-forward-circle-outline" : "camera-outline"} loading={capturing} disabled={!cameraReady && !photoUri} onPress={photoUri ? () => router.replace(`/inspection/${id}/location`) : captureAndContinue} />
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },
  hero: { alignItems: "center", marginBottom: spacing.lg },
  iconCircle: { width: 62, height: 62, borderRadius: 31, backgroundColor: colors.primaryLight, alignItems: "center", justifyContent: "center", marginBottom: spacing.md },
  title: { fontSize: 21, fontWeight: "700", color: colors.text, textAlign: "center" },
  subtitle: { fontSize: 14, color: colors.textMuted, textAlign: "center", lineHeight: 20, marginTop: spacing.sm },
  cameraFrame: { height: 360, borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.primaryDark, marginBottom: spacing.lg, position: "relative" },
  camera: { flex: 1 },
  guide: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  guideOval: { width: 190, height: 250, borderRadius: 100, borderWidth: 2, borderColor: colors.accent, backgroundColor: "transparent" },
  guideText: { color: colors.white, backgroundColor: colors.overlay, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill, marginTop: spacing.lg, fontSize: 12 },
});
