/**
 * DemoBadge.jsx — subtle "DEMO MODE" marker shown when DEMO_MODE is on.
 * Keeps the demo honest without cluttering the government UI.
 */
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "../theme";
import { useApp } from "../state/AppContext";

export default function DemoBadge({ text = "DEMO MODE — sample data" }) {
  const { isDemo } = useApp();
  if (!isDemo) return null;
  return (
    <View style={styles.wrap}>
      <View style={styles.dot} />
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FBF3DC",
    paddingVertical: 5,
    paddingHorizontal: 12,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.accentDark,
    marginRight: 6,
  },
  text: { color: "#8A6D1F", fontSize: 10.5, fontWeight: "600", letterSpacing: 0.4 },
});
