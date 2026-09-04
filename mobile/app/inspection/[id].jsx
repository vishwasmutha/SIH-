/**
 * Inspection Details — full briefing for one assignment plus the flow
 * progress. "START INSPECTION" requires physical presence (geofence check on
 * the next screen) and is explained to the inspector up front.
 */
import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import useInspectionData from "../../src/state/useInspectionData";
import DemoBadge from "../../src/components/DemoBadge";
import {
  Button, Card, ErrorBanner, InfoBanner, InfoRow, LoadingView, ScreenScroll, SectionTitle,
} from "../../src/components/ui";
import { InspectionStatusBadge, PriorityBadge } from "../../src/components/StatusBadge";
import { INSPECTION_STATUS } from "../../src/constants";
import { colors, radius, spacing } from "../../src/theme";
import { formatDateTime, formatNumber } from "../../src/utils/format";

export default function InspectionDetailsScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { inspection, runtime, loading, error, reload, effectiveStatus, patchRuntime } = useInspectionData(id);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("Ask me about this assignment, the checklist, evidence, or GPS verification.");

  if (loading) return <LoadingView text="Loading inspection…" />;
  if (!inspection) {
    return (
      <ScreenScroll>
        <ErrorBanner message={error || "Inspection not found."} onRetry={reload} />
      </ScreenScroll>
    );
  }

  async function startInspection() {
    if (!runtime || !runtime.identityVerifiedAt) {
      router.push(`/inspection/${id}/verify-inspector`);
      return;
    }
    if (!runtime || !runtime.startedAt) {
      await patchRuntime({ startedAt: new Date().toISOString() });
    }
    router.push(`/inspection/${id}/location`);
  }

  function askAssistant(prompt = question) {
    const text = prompt.trim().toLowerCase();
    if (!text) return;
    if (text.includes("evidence") || text.includes("photo")) {
      setAnswer("Use Live Evidence to capture only fresh camera photos. Add a clear evidence type and short remark before each capture.");
    } else if (text.includes("gps") || text.includes("location")) {
      setAnswer("Complete the GPS Check at the assigned institute. Stay within the required geofence and wait for the verified accuracy result.");
    } else if (text.includes("checklist") || text.includes("start")) {
      setAnswer("Begin with identity verification, then GPS Check, Checklist, Evidence, and finally Review & Submit.");
    } else if (text.includes("risk") || text.includes("priority")) {
      setAnswer(`This assignment is ${inspection.priority} priority${inspection.previousRiskScore != null ? ` with a previous risk score of ${inspection.previousRiskScore}/100` : ""}. Follow every instruction shown below.`);
    } else {
      setAnswer(`For ${inspection.instituteName}, follow the assignment instructions, verify your location, and capture evidence that directly supports each checklist answer.`);
    }
    setQuestion("");
  }

  const started = Boolean(runtime && runtime.startedAt);
  const done = {
    location: Boolean(runtime && runtime.locationVerifiedAt),
    checklist: Boolean(runtime && runtime.checklistCompletedAt),
    evidence: Boolean(runtime && runtime.evidenceCompletedAt),
    review: Boolean(runtime && runtime.submittedAt),
  };

  const steps = [
    { key: "location", label: "GPS Check", icon: "navigate-outline" },
    { key: "checklist", label: "Checklist", icon: "checkbox-outline" },
    { key: "evidence", label: "Evidence", icon: "camera-outline" },
    { key: "review", label: "Report", icon: "document-text-outline" },
  ];

  return (
    <ScreenScroll>
      <DemoBadge />
      {error ? <ErrorBanner message={error} onRetry={reload} /> : null}

      <Pressable style={styles.assistantCard} onPress={() => setAssistantOpen(true)}>
        <View style={styles.assistantIcon}><Ionicons name="chatbubbles-outline" size={22} color={colors.white} /></View>
        <View style={{ flex: 1 }}><Text style={styles.assistantTitle}>Field assistant</Text><Text style={styles.assistantText}>Ask about this inspection before you begin.</Text></View>
        <Ionicons name="chevron-forward" size={18} color={colors.primary} />
      </Pressable>

      {/* Institute identity */}
      <Card>
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.instName}>{inspection.instituteName}</Text>
            <Text style={styles.instType}>{inspection.instituteType}</Text>
          </View>
          <InspectionStatusBadge status={effectiveStatus} />
        </View>
        <View style={styles.badgeRow}>
          <PriorityBadge priority={inspection.priority} />
          <View style={styles.pill}>
            <Ionicons name="calendar-outline" size={12} color={colors.textMuted} />
            <Text style={styles.pillText}>{inspection.inspectionType}</Text>
          </View>
        </View>
      </Card>

      {/* Progress tracker */}
      <SectionTitle>Progress</SectionTitle>
      <Card>
        <View style={styles.stepsRow}>
          {steps.map((s) => (
            <View key={s.key} style={styles.step}>
              <View style={[styles.stepIcon, done[s.key] && styles.stepIconDone]}>
                <Ionicons
                  name={done[s.key] ? "checkmark" : s.icon}
                  size={16}
                  color={done[s.key] ? colors.white : colors.textMuted}
                />
              </View>
              <Text style={[styles.stepLabel, done[s.key] && styles.stepLabelDone]}>{s.label}</Text>
            </View>
          ))}
        </View>
      </Card>

      {/* Details */}
      <SectionTitle>Assignment details</SectionTitle>
      <Card>
        <InfoRow label="Inspection ID" value={inspection.id} />
        <InfoRow label="Institute ID" value={inspection.instituteId} />
        <InfoRow label="Full location" value={inspection.address || `${inspection.latitude.toFixed(5)}, ${inspection.longitude.toFixed(5)}`} />
        <InfoRow label="Expected beneficiaries" value={formatNumber(inspection.expectedBeneficiaries)} />
        <InfoRow label="Assigned" value={formatDateTime(inspection.assignedAt)} />
        <InfoRow label="Assigned to" value={inspection.assignedTo || "—"} />
        {inspection.previousRiskScore != null ? (
          <InfoRow
            label="Previous risk score"
            value={`${inspection.previousRiskScore}/100`}
            valueColor={inspection.previousRiskScore >= 60 ? colors.danger : colors.success}
          />
        ) : null}
        <InfoRow label="Priority" value={inspection.priority.toUpperCase()} last />
      </Card>

      {/* Instructions */}
      <SectionTitle>Inspection instructions</SectionTitle>
      <Card>
        {inspection.instructions && inspection.instructions.length ? (
          inspection.instructions.map((line, i) => (
            <View key={i} style={styles.instructionRow}>
              <View style={styles.bullet} />
              <Text style={styles.instructionText}>{line}</Text>
            </View>
          ))
        ) : (
          <Text style={styles.instructionText}>No special instructions for this inspection.</Text>
        )}
      </Card>

      {/* Presence gate explanation */}
      <InfoBanner
        tone="warn"
        message="You must be physically present at the assigned institute. Your location will be verified before evidence capture."
      />

      <View style={{ marginTop: spacing.md }}>
        <Button
          title={started ? "RESUME INSPECTION" : "START INSPECTION"}
          icon={started ? "arrow-forward-circle-outline" : "navigate-outline"}
          onPress={startInspection}
        />
      </View>

      <Modal visible={assistantOpen} transparent animationType="slide" onRequestClose={() => setAssistantOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.assistantModal}>
            <View style={styles.modalHeader}><View><Text style={styles.modalTitle}>Field assistant</Text><Text style={styles.modalSub}>Assignment-aware guidance</Text></View><Pressable onPress={() => setAssistantOpen(false)} hitSlop={10}><Ionicons name="close" size={24} color={colors.textMuted} /></Pressable></View>
            <View style={styles.answerBox}><Ionicons name="sparkles-outline" size={18} color={colors.accentDark} /><Text style={styles.answerText}>{answer}</Text></View>
            <Text style={styles.quickLabel}>QUICK QUESTIONS</Text>
            <View style={styles.quickRow}>{["What is the order?", "How do I capture evidence?", "Explain GPS check"].map((item) => <Pressable key={item} style={styles.quickChip} onPress={() => askAssistant(item)}><Text style={styles.quickText}>{item}</Text></Pressable>)}</View>
            <View style={styles.questionRow}><TextInput style={styles.questionInput} value={question} onChangeText={setQuestion} placeholder="Ask a question..." placeholderTextColor={colors.textFaint} onSubmitEditing={() => askAssistant()} returnKeyType="send" /><Pressable style={styles.sendButton} onPress={() => askAssistant()}><Ionicons name="arrow-up" size={18} color={colors.white} /></Pressable></View>
          </View>
        </View>
      </Modal>
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: "row", alignItems: "flex-start" },
  instName: { fontSize: 18, fontWeight: "700", color: colors.text },
  instType: { fontSize: 13.5, color: colors.textMuted, marginTop: 3 },
  badgeRow: { flexDirection: "row", gap: 8, marginTop: spacing.md },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.bg,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillText: { fontSize: 12, color: colors.textMuted, marginLeft: 4 },
  stepsRow: { flexDirection: "row", justifyContent: "space-between" },
  step: { alignItems: "center", width: "24%" },
  stepIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.bg,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stepIconDone: { backgroundColor: colors.success, borderColor: colors.success },
  stepLabel: { fontSize: 10.5, color: colors.textMuted, marginTop: 5, fontWeight: "600" },
  stepLabelDone: { color: colors.success },
  instructionRow: { flexDirection: "row", marginBottom: 10 },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accentDark, marginTop: 6, marginRight: 8 },
  instructionText: { flex: 1, fontSize: 13.5, color: colors.text, lineHeight: 19 },
  assistantCard: { flexDirection: "row", alignItems: "center", backgroundColor: colors.primaryLight, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md },
  assistantIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  assistantTitle: { color: colors.primary, fontSize: 15, fontWeight: "700" },
  assistantText: { color: colors.textMuted, fontSize: 12.5, marginTop: 3 },
  modalOverlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: "flex-end" },
  assistantModal: { backgroundColor: colors.card, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.xl, paddingBottom: spacing.xxl },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: spacing.lg },
  modalTitle: { fontSize: 20, fontWeight: "700", color: colors.text },
  modalSub: { color: colors.textMuted, fontSize: 12.5, marginTop: 3 },
  answerBox: { flexDirection: "row", backgroundColor: colors.warningBg, borderRadius: radius.sm, padding: spacing.md, gap: 8 },
  answerText: { flex: 1, color: colors.text, fontSize: 13.5, lineHeight: 19 },
  quickLabel: { color: colors.textMuted, fontSize: 11, fontWeight: "700", marginTop: spacing.lg, marginBottom: spacing.sm },
  quickRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  quickChip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 10 },
  quickText: { color: colors.primary, fontSize: 12 },
  questionRow: { flexDirection: "row", alignItems: "center", marginTop: spacing.lg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingLeft: spacing.md },
  questionInput: { flex: 1, color: colors.text, fontSize: 14, paddingVertical: 12 },
  sendButton: { width: 42, height: 42, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", borderRadius: radius.sm, marginRight: 3 },
});
