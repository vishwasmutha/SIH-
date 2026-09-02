/**
 * EvidenceThumb.jsx — thumbnail tile for a captured evidence item with its
 * type label, timestamp, sync state dot and delete affordance.
 */
import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "../theme";
import { formatDateTimeShort } from "../utils/format";

const SYNC_COLORS = {
  pending: colors.warning,
  uploading: "#1D4ED8",
  synced: colors.success,
  failed: colors.danger,
};

export default function EvidenceThumb({ evidence, onDelete, onPress }) {
  const Wrapper = onPress ? Pressable : View;
  const style = onPress
    ? ({ pressed }) => [styles.wrap, pressed && { opacity: 0.9 }]
    : styles.wrap;
  return (
    <Wrapper style={style} onPress={onPress}>
      <View style={styles.thumbBox}>
        <Image source={{ uri: evidence.fileUri }} style={styles.image} resizeMode="cover" />
        {onDelete ? (
          <Pressable style={styles.delete} onPress={() => onDelete(evidence)} hitSlop={6}>
            <Ionicons name="trash" size={12} color="#fff" />
          </Pressable>
        ) : null}
        <View style={[styles.syncDot, { backgroundColor: SYNC_COLORS[evidence.syncStatus] || colors.textFaint }]} />
      </View>
      <Text style={styles.type} numberOfLines={1}>{evidence.typeLabel}</Text>
      <Text style={styles.time}>{formatDateTimeShort(evidence.capturedAt)}</Text>
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  wrap: { width: 124, marginBottom: spacing.md, marginRight: spacing.md },
  thumbBox: {
    width: 124,
    height: 86,
    borderRadius: radius.sm,
    overflow: "hidden",
    backgroundColor: colors.primaryDark,
  },
  image: { width: "100%", height: "100%" },
  delete: {
    position: "absolute",
    top: 5,
    right: 5,
    backgroundColor: "rgba(192,57,43,0.92)",
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  syncDot: {
    position: "absolute",
    bottom: 5,
    left: 5,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: "#fff",
  },
  type: { fontSize: 12, fontWeight: "600", color: colors.text, marginTop: 5 },
  time: { fontSize: 11, color: colors.textMuted, marginTop: 1 },
});
