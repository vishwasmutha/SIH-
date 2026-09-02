/**
 * Review & Submit — complete pre-submission summary with hard gates:
 *   - location verified (mandatory)
 *   - all required checklist items answered (mandatory)
 * Submission is offline-safe: the report is stored locally and queued.
 */
import React, { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import useInspectionData from "../../../src/state/useInspectionData";
import { getChecklist, isChecklistComplete, checklistTally } from "../../../src/services/checklist";
import { evidenceIntegrityCheck } from "../../../src/services/evidence";
import { useInspection } from "../../../src/state/InspectionContext";
import { Button, Card, ConfirmSheet, ErrorBanner, InfoBanner, InfoRow, LoadingView, ScreenScroll, SectionTitle } from "../../../src/components/ui";
import { VideoStatusBadge, SeverityBadge } from "../../../src/components/StatusBadge";
import { VC_STATUS } from "../../../src/constants";
import { colors, radius, spacing } from "../../../src/theme";
import { formatMeters } from "../../../src/utils/format";

export default function ReviewScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { inspection, runtime, evidence, patchRuntime } = useInspectionData(id);
  const { submitInspection } = useInspection();

  const [items, setItems] = useState([]);
  const [integrity, setIntegrity] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  useEffect(() => {
    if (!inspection || items.length) return;
    const base = getChecklist(inspection.instituteType);
    const saved = (runtime && runtime.checklist) || {};
    setItems(base.map((it) => ({
      ...it,
      status: saved[it.id] ? saved[it.id].status : null,
      remarks: saved[it.id] ? saved[it.id].remarks || "" : "",
    })));
  }, [inspection, runtime, items.length]);

  useEffect(() => {
    if (!id) return;
    evidenceIntegrityCheck(id).then(setIntegrity).catch(() => setIntegrity(null));
  }, [id, evidence]);

  const tally = useMemo(() => checklistTally(items), [items]);
  const locationOk = Boolean(runtime && runtime.locationVerifiedAt);
  const checklistOk = items.length > 0 && isChecklistComplete(items);
  const hasObservations = Boolean(runtime && runtime.observations && runtime.observations.trim());
  const evidenceCount = evidence ? evidence.length : 0;

  const gates = [
    { ok: locationOk, label: "Location verified (geofence passed)" },
    { ok: checklistOk, label: "All mandatory checklist items answered" },
    { ok: evidenceCount > 0, label: "At least one live evidence capture", soft: true },
    { ok: true, label: "Observations recorded (optional)", soft: true },
  ];
  const canSubmit = locationOk && checklistOk;

  async function doSubmit() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await submitInspection(id, {
        checklist: items.map((it) => ({ id: it.id, category: it.category, question: it.question, required: it.required, status: it.status, remarks: it.remarks })),
        observations: (runtime && runtime.observations) || "",
        severity: (runtime && runtime.severity) || "normal",
        videoVerification: (runtime && runtime.videoStatus) || VC_STATUS.NOT_REQUESTED,
        evidenceIds: (evidence || []).map((e) => e.id),
        locationSummary: runtime && runtime.locationFix
          ? {
              latitude: runtime.locationFix.fix.latitude,
              longitude: runtime.locationFix.fix.longitude,
              accuracy: runtime.locationFix.fix.accuracy,
              distanceMeters: runtime.locationFix.result.distanceMeters,
              radiusMeters: runtime.locationFix.result.radiusMeters,
              verifiedAt: runtime.locationVerifiedAt,
              serverConfirmed: runtime.locationFix.serverConfirmed,
            }
          : null,
      });
      router.replace(`/inspection/${id}/success`);
    } catch (e) {
      setSubmitError((e && e.message) || "Could not submit. The draft is saved; retry shortly.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!inspection) return <LoadingView text="Preparing review…" />;

  const fixSummary = runtime && runtime.locationFix;

  return (
    <ScreenScroll>
      <SectionTitle style={{ marginTop: 0 }}>Inspection Summary</SectionTitle>
      <Card>
        <InfoRow label="Institute" value={inspection.instituteName} />
        <InfoRow label="Inspection ID" value={inspection.id} />
        <InfoRow
          label="Location"
          value={locationOk
            ? `Verified ✓ · ${formatMeters(fixSummary.result.distanceMeters)} from institute (radius ${formatMeters(fixSummary.result.radiusMeters)})`
            : "Not verified ✕"}
          valueColor={locationOk ? colors.success : colors.danger}
        />
        <InfoRow label="Checklist" value={`${tally.pass + tally.fail}/${tally.total} answered${tally.fail ? ` · ${tally.fail} FAIL` : ""}`} />
        <InfoRow label="Evidence" value={`${evidenceCount} live capture${evidenceCount === 1 ? "" : "s"}${integrity && !integrity.ok ? " · integrity issue!" : ""}`} />
        <InfoRow
          label="Video verification"
          value={<VideoStatusBadge status={(runtime && runtime.videoStatus) || VC_STATUS.NOT_REQUESTED} />}
        />
        <InfoRow label="Severity" value={<SeverityBadge severity={(runtime && runtime.severity) || "normal"} />} />
        <InfoRow label="Observations" value={hasObservations ? `${runtime.observations.trim().slice(0, 80)}${runtime.observations.trim().length > 80 ? "…" : ""}` : "None recorded"} last />
      </Card>

      <SectionTitle>Submission gates</SectionTitle>
      <Card>
        {gates.map((g, i) => (
          <View key={i} style={styles.gateRow}>
            <Ionicons
              name={g.ok ? "checkmark-circle" : "alert-circle"}
              size={19}
              color={g.ok ? colors.success : colors.warning}
            />
            <Text style={[styles.gateText, !g.ok && { color: colors.warning }]}>
              {g.label}{g.soft ? " (soft)" : ""}
            </Text>
          </View>
        ))}
      </Card>

      {submitError ? <ErrorBanner message={submitError} onRetry={() => setConfirm(true)} /> : null}

      {!canSubmit ? (
        <InfoBanner
          tone="danger"
          message="Submission is blocked: location must be verified and every mandatory checklist item answered Pass or Fail."
        />
      ) : (
        <InfoBanner
          tone="warn"
          message="Once submitted, the inspection report cannot be edited."
        />
      )}

      <View style={{ marginTop: spacing.md }}>
        <Button
          title="SUBMIT INSPECTION"
          icon="checkmark-done-outline"
          disabled={!canSubmit}
          onPress={() => setConfirm(true)}
        />
      </View>

      <ConfirmSheet
        visible={confirm}
        title="Submit inspection report?"
        message="Once submitted, the inspection report cannot be edited. It will be synchronized to the control cell — immediately if online, otherwise automatically when connectivity returns."
        confirmLabel="SUBMIT"
        loading={submitting}
        onConfirm={doSubmit}
        onCancel={() => setConfirm(false)}
      />
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  gateRow: { flexDirection: "row", alignItems: "center", paddingVertical: 7 },
  gateText: { fontSize: 13.5, color: colors.text, marginLeft: 10, flex: 1 },
});
