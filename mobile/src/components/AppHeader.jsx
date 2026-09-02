/**
 * AppHeader.jsx — government-style screen header with EMblem, title and
 * optional right action. Used by tab screens.
 */
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing } from "../theme";
import { APP_NAME, APP_SUBTITLE } from "../constants";

/**
 * variant "full"  → emblem + "Smart Monitor / Inspector Field App" + right action
 * variant "title" → compact screen title + right action
 */
export default function AppHeader({ variant = "full", title, subtitle, right, onRightPress, rightIcon, rightLabel }) {
  return (
    <View style={styles.wrap}>
      {variant === "full" ? (
        <View style={styles.brandRow}>
          <View style={styles.emblem}>
            <Ionicons name="shield-checkmark" size={22} color={colors.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.brandName}>{APP_NAME}</Text>
            <Text style={styles.brandSub}>{APP_SUBTITLE}</Text>
          </View>
          {renderRight(onRightPress, rightIcon, rightLabel, right)}
        </View>
      ) : (
        <View style={styles.brandRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.brandSub}>{subtitle}</Text> : null}
          </View>
          {renderRight(onRightPress, rightIcon, rightLabel, right)}
        </View>
      )}
    </View>
  );
}

function renderRight(onRightPress, rightIcon, rightLabel, right) {
  if (right) return right;
  if (!onRightPress) return null;
  return (
    <Pressable onPress={onRightPress} hitSlop={8} style={styles.rightAction}>
      {rightIcon ? <Ionicons name={rightIcon} size={22} color={colors.white} /> : null}
      {rightLabel ? <Text style={styles.rightLabel}>{rightLabel}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  brandRow: { flexDirection: "row", alignItems: "center" },
  emblem: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
    backgroundColor: colors.primaryDark,
  },
  brandName: { color: colors.white, fontSize: 17, fontWeight: "700", letterSpacing: 0.3 },
  brandSub: { color: "#A9C3E0", fontSize: 12, marginTop: 1 },
  title: { color: colors.white, fontSize: 17, fontWeight: "700" },
  rightAction: { flexDirection: "row", alignItems: "center" },
  rightLabel: { color: colors.white, fontSize: 13, fontWeight: "600", marginLeft: 6 },
});
