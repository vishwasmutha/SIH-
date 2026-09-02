/**
 * Inspection Checklist — data-driven questionnaire rendered from
 * getChecklist(instituteType) (src/services/checklist.js). The real backend
 * can later supply items per institute type without touching this UI.
 *
 * Each item: PASS / FAIL / NOT VERIFIED + optional remark.
 * Submission is blocked until every REQUIRED item is Pass or Fail.
 */
import React, { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import useInspectionData from "../../../src/state/useInspectionData";
import { getChecklist, isChecklistComplete, checklistTally } from "../../../src/services/checklist";
import ChecklistItemRow from "../../../src/components/ChecklistItemRow";
import { Button, Card, ConfirmSheet, InfoBanner, LoadingView, ScreenScroll, SectionTitle } from "../../../src/components/ui";

import { colors, spacing } from "../../../src/theme";

export default function ChecklistScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { inspection, runtime, patchRuntime } = useInspectionData(id);

  const [items, setItems] = useState(null);
  const [warnContinue, setWarnContinue] = useState(false);

  // Build items once the inspection loads; hydrate from saved progress.
  useEffect(() => {
    if (!inspection || items) return;
    const base = getChecklist(inspection.instituteType);
    const saved = runtime && runtime.checklist ? runtime.checklist : {};
    const hydrated = base.map((it) => ({
      ...it,
      status: saved[it.id] ? saved[it.id].status || null : null,
      remarks: saved[it.id] ? saved[it.id].remarks || "" : "",
    }));
    setItems(hydrated);
  }, [inspection, runtime, items]);

  const onAnswer = (itemId, status, remarks) => {
    setItems((prev) => {
      const next = prev.map((it) =>
        it.id === itemId
          ? { ...it, status, remarks: remarks !== undefined ? remarks : it.remarks }
          : it
      );
      // Persist immediately — the app can be killed at any point.
      const map = {};
      for (const it of next) map[it.id] = { status: it.status, remarks: it.remarks };
      patchRuntime({
        checklist: map,
        checklistCompletedAt: isChecklistComplete(next)
          ? new Date().toISOString()
          : undefined,
      });
      return next;
    });
  };

  const tally = useMemo(() => (items ? checklistTally(items) : { total: 0, pass: 0, fail: 0, notVerified: 0, complete: false }), [items]);

  if (!inspection) return <LoadingView text="Loading checklist…" />;

  // Presence gate: location verification must have passed before field work.
  if (!runtime || !runtime.locationVerifiedAt) {
    return (
      <ScreenScroll>
        <InfoBanner tone="danger" message="Location verification is required before the checklist can be completed." />
        <Button title="GO TO LOCATION VERIFICATION" icon="navigate-outline" onPress={() => router.push(`/inspection/${id}/location`)} />
      </ScreenScroll>
    );
  }

  if (!items) return <LoadingView text="Preparing checklist…" />;

  // Group items by category (data-driven; categories come from the data).
  const categories = [];
  for (const it of items) {
    const existing = categories.find((c) => c.name === it.category);
    if (existing) existing.items.push(it);
    else categories.push({ name: it.category, items: [it] });
  }

  return (
    <ScreenScroll>
      <InfoBanner
        tone="info"
        message={`${tally.pass + tally.fail}/${tally.total} answered · ${tally.total - tally.notVerified}/${tally.total} definitive. Required items must be Pass or Fail before submission.`}
      />

      {categories.map((cat) => (
        <View key={cat.name}>
          <SectionTitle style={{ marginTop: spacing.lg }}>{cat.name}</SectionTitle>
          <Card padded={false} style={{ overflow: "hidden" }}>
            <View style={{ padding: spacing.sm }}>
              {cat.items.map((item) => (
                <View key={item.id}>
                  <ChecklistItemRow item={item} onAnswer={onAnswer} index={items.indexOf(item)} />
                </View>
              ))}
            </View>
          </Card>
        </View>
      ))}

      <View style={{ marginTop: spacing.lg }}>
        <Button
          title={tally.complete ? "CONTINUE TO EVIDENCE" : "SAVE & CONTINUE (INCOMPLETE)"}
          icon="camera-outline"
          variant={tally.complete ? "primary" : "secondary"}
          onPress={() => (tally.complete ? router.push(`/inspection/${id}/evidence`) : setWarnContinue(true))}
        />
        <Text style={styles.hint}>
          {tally.complete
            ? "All mandatory items answered."
            : `${tally.total - tally.notVerified}/${tally.total} answered — submission will be blocked until required items are answered.`}
        </Text>
      </View>

      <ConfirmSheet
        visible={warnContinue}
        title="Checklist incomplete"
        message="You can continue to evidence capture now, but this inspection CANNOT be submitted until every required item is answered Pass or Fail."
        confirmLabel="CONTINUE ANYWAY"
        onConfirm={() => { setWarnContinue(false); router.push(`/inspection/${id}/evidence`); }}
        onCancel={() => setWarnContinue(false)}
      />
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: 12, color: colors.textMuted, textAlign: "center", marginTop: spacing.sm },
});
