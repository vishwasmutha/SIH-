/**
 * AppTabBar.jsx — primary navigation (Home / Inspections / Sync / Profile).
 *
 * Rendered by expo-router's Tabs layout as its custom tabBar. The Sync tab
 * shows a live badge with the number of items awaiting synchronization.
 */
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing } from "../theme";
import { useSync } from "../state/SyncContext";
import { useApp } from "../state/AppContext";

const TABS = [
  { name: "home", label: "Home", icon: "home", iconOutline: "home-outline" },
  { name: "inspections", label: "Inspections", icon: "clipboard", iconOutline: "clipboard-outline" },
  { name: "sync", label: "Sync", icon: "cloud-upload", iconOutline: "cloud-upload-outline" },
  { name: "profile", label: "Profile", icon: "person", iconOutline: "person-outline" },
];

export default function AppTabBar({ state, navigation, descriptors }) {
  const { pendingCount } = useSync();
  const { isDemo } = useApp();

  return (
    <View style={styles.bar}>
      {state.routes.map((route) => {
        const tab = TABS.find((t) => t.name === route.name) || { label: route.name, icon: "ellipse" };
        const focused = state.index === state.routes.indexOf(route);
        const showSyncBadge = route.name === "sync" && pendingCount > 0;
        return (
          <Pressable
            key={route.key}
            style={styles.item}
            onPress={() => {
              const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
          >
            <View>
              <Ionicons
                name={focused ? tab.icon : tab.iconOutline}
                size={21}
                color={focused ? colors.primary : "#8798AB"}
              />
              {showSyncBadge ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{pendingCount > 9 ? "9+" : pendingCount}</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.label, focused && styles.labelActive]}>{tab.label}</Text>
          </Pressable>
        );
      })}
      {isDemo ? <View style={styles.demoDot} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 6,
    paddingBottom: 6,
  },
  item: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 4 },
  label: { fontSize: 10.5, color: "#8798AB", marginTop: 3, fontWeight: "500" },
  labelActive: { color: colors.primary, fontWeight: "700" },
  badge: {
    position: "absolute",
    top: -5,
    right: -10,
    backgroundColor: colors.danger,
    borderRadius: 9,
    minWidth: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: colors.card,
  },
  badgeText: { color: colors.white, fontSize: 9, fontWeight: "700" },
  demoDot: {
    position: "absolute",
    top: 5,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
});
