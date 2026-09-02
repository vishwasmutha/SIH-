/**
 * Inspector Observations — free text + severity classification.
 *
 * Terminology discipline: language like "potential anomaly", "mismatch" and
 * "requires verification" is encouraged; accusations of fraud are not — the
 * control cell performs adjudication, not the field app.
 */
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import useInspectionData from "../../../src/state/useInspectionData";
import { Button, Card, InfoBanner, ScreenScroll, SectionTitle } from "../../../src/components/ui";
import { SeverityBadge } from "../../../src/components/StatusBadge";
import { SEVERITY, SEVERITY_META } from "../../../src/constants";
import { colors, radius, spacing } from "../../../src/theme";

const SEVERITIES = [SEVERITY.NORMAL, SEVERITY.CONCERN, SEVERITY.CRITICAL];

export default function ObservationsScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { inspection, runtime, patchRuntime } = useInspectionData(id);

  const [text, setText] = useState("");
  const [severity, setSeverity] = useState(SEVERITY.NORMAL);
  const [dirty, setDirty] = useState(false);

  // Hydrate saved observations.
  useEffect(() => {
    if (runtime && !dirty) {
      setText(runtime.observations || "");
      setSeverity(runtime.severity || SEVERITY.NORMAL);
    }
  }, [runtime, dirty]);

  function save(nextText = text, nextSeverity = severity) {
    setDirty(true);
    patchRuntime({ observations: nextText, severity: nextSeverity });
  }

  return (
    <ScreenScroll>
      <InfoBanner
        tone="info"
        message="Record what you observed. Prefer measured language — 'potential anomaly', 'mismatch', 'requires verification'. Findings are adjudicated by the control cell."
      />

      <SectionTitle style={{ marginTop: spacing.sm }}>Field findings</SectionTitle>
      <Card padded={false} style={{ overflow: "hidden" }}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={(t) => { setText(t); save(t, severity); }}
          placeholder={
            "Example: 32 beneficiaries were present. Attendance register was available. Classroom activity was in progress. Attendance count shows a mismatch of 3 vs the register — requires verification."
          }
          placeholderTextColor={colors.textFaint}
          multiline
          textAlignVertical="top"
        />
      </Card>

      <SectionTitle>Severity</SectionTitle>
      <View style={styles.sevRow}>
        {SEVERITIES.map((s) => {
          const m = SEVERITY_META[s];
          const active = severity === s;
          return (
            <Pressable
              key={s}
              style={[styles.sevChip, { borderColor: active ? m.color : colors.border, backgroundColor: active ? m.bg : colors.card }]}
              onPress={() => { setSeverity(s); save(text, s); }}
            >
              <View style={[styles.sevDot, { backgroundColor: m.color }]} />
              <Text style={[styles.sevText, { color: active ? m.color : colors.textMuted, fontWeight: active ? "700" : "600" }]}>{m.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ marginTop: spacing.sm, flexDirection: "row" }}>
        <SeverityBadge severity={severity} />
      </View>

      {/* Voice-to-text: capability gate */}
      <Card style={{ marginTop: spacing.lg }}>
        <View style={styles.voiceRow}>
          <Ionicons name="mic-outline" size={18} color={colors.textMuted} />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={styles.voiceTitle}>Voice-to-text</Text>
            <Text style={styles.voiceSub}>
              Not enabled in this build (requires a speech-recognition module). The architecture keeps
              observations as pure text so dictation can be added without changing the report format.
            </Text>
          </View>
        </View>
      </Card>

      <View style={{ marginTop: spacing.lg }}>
        <Button
          title="CONTINUE TO REVIEW"
          icon="document-text-outline"
          onPress={() => router.push(`/inspection/${id}/review`)}
        />
      </View>
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 170,
    padding: spacing.lg,
    fontSize: 14.5,
    color: colors.text,
    lineHeight: 21,
  },
  sevRow: { flexDirection: "row", gap: spacing.sm },
  sevChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderRadius: radius.sm,
    paddingVertical: 12,
  },
  sevDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  sevText: { fontSize: 13 },
  voiceRow: { flexDirection: "row", alignItems: "flex-start" },
  voiceTitle: { fontSize: 13.5, fontWeight: "700", color: colors.text },
  voiceSub: { fontSize: 12.5, color: colors.textMuted, lineHeight: 18, marginTop: 3 },
});
