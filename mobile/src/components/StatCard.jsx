/**
 * StatCard.jsx — summary tile for the dashboard (Assigned / In Progress /
 * Completed / High Priority).
 */
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "../theme";

const TONES = {
  navy: { bg: colors.primaryLight, fg: colors.primary },
  amber: { bg: "#FEF3E2", fg: "#B45309" },
  green: { bg: "#E8F5EE", fg: "#1E7B45" },
  red: { bg: "#FDECEA", fg: "#C0392B" },
};

export default function StatCard({ label, count, icon, tone = "navy", onPress }) {
  const t = TONES[tone] || TONES.navy;
  return (
    <View style={styles.wrap}>
      <View style={[styles.iconBox, { backgroundColor: t.bg }]}>
        <Ionicons name={icon} size={18} color={t.fg} />
      </View>
      <View>
        <Text style={styles.count}>{count}</Text>
        <Text style={styles.label}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    flex: 1,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  count: { fontSize: 18, fontWeight: "700", color: colors.text },
  label: { fontSize: 11.5, color: colors.textMuted, marginTop: 1 },
});
