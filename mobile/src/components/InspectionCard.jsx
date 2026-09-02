/**
 * InspectionCard.jsx — compact card used in "Today's Inspections" and the
 * Inspections tab. Shows institute identity, type, location, priority,
 * beneficiaries and a status badge, with an optional primary action.
 */
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "../theme";
import { formatNumber } from "../utils/format";
import { InspectionStatusBadge, PriorityBadge } from "./StatusBadge";
import { Button } from "./ui";

export default function InspectionCard({ inspection, status, actionLabel, onAction, onPress }) {
  const Wrapper = onPress ? Pressable : View;
  // Pressables accept a style function (pressed state); plain Views need an object.
  const style = onPress
    ? ({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]
    : styles.card;
  return (
    <Wrapper style={style} onPress={onPress}>
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{inspection.instituteName}</Text>
          <Text style={styles.type}>{inspection.instituteType}</Text>
        </View>
        <InspectionStatusBadge status={status} />
      </View>

      <View style={styles.metaRow}>
        <Ionicons name="location-outline" size={14} color={colors.textMuted} />
        <Text style={styles.metaText} numberOfLines={1}>
          {inspection.address ? inspection.address : `${inspection.latitude.toFixed(4)}, ${inspection.longitude.toFixed(4)}`}
        </Text>
      </View>

      <View style={styles.pillRow}>
        <PriorityBadge priority={inspection.priority} />
        <BadgePlain icon="people-outline" label={`Beneficiaries: ${formatNumber(inspection.expectedBeneficiaries)}`} />
        <BadgePlain icon="calendar-outline" label={inspection.inspectionType} />
      </View>

      {actionLabel ? (
        <View style={{ marginTop: spacing.md }}>
          <Button title={actionLabel} variant="primary" small onPress={onAction} />
        </View>
      ) : null}
    </Wrapper>
  );
}

function BadgePlain({ icon, label }) {
  return (
    <View style={styles.pill}>
      <Ionicons name={icon} size={12} color={colors.textMuted} />
      <Text style={styles.pillText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  topRow: { flexDirection: "row", alignItems: "flex-start" },
  name: { fontSize: 16, fontWeight: "700", color: colors.text },
  type: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  metaRow: { flexDirection: "row", alignItems: "center", marginTop: 10 },
  metaText: { flex: 1, fontSize: 12.5, color: colors.textMuted, marginLeft: 5 },
  pillRow: { flexDirection: "row", flexWrap: "wrap", marginTop: 10, gap: 6 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.bg,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginRight: 6,
    marginTop: 4,
  },
  pillText: { fontSize: 11.5, color: colors.textMuted, marginLeft: 4 },
});
