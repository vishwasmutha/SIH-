/**
 * Splash screen — government branding. Waits for the auth restore, shows the
 * mark briefly, then routes to Dashboard (token) or Login (no token).
 */
import React, { useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useApp } from "../src/state/AppContext";
import { APP_NAME, APP_SUBTITLE, APP_TAGLINE } from "../src/constants";
import { colors } from "../src/theme";

export default function SplashScreen() {
  const { booting, isAuthenticated } = useApp();
  const router = useRouter();
  const routedRef = useRef(false);

  useEffect(() => {
    if (booting || routedRef.current) return;
    routedRef.current = true;
    // Brief branded pause so the splash is legible, then route.
    const t = setTimeout(() => {
      router.replace(isAuthenticated ? "/home" : "/login");
    }, 1400);
    return () => clearTimeout(t);
  }, [booting, isAuthenticated, router]);

  return (
    <View style={styles.screen}>
      <View style={styles.emblem}>
        <Ionicons name="shield-checkmark" size={54} color={colors.accent} />
      </View>
      <Text style={styles.name}>{APP_NAME}</Text>
      <Text style={styles.subtitle}>{APP_SUBTITLE}</Text>

      <View style={styles.rule} />

      <Text style={styles.tagline}>{APP_TAGLINE}</Text>
      <Text style={styles.brand}>Government of India • Smart Monitoring Cell</Text>
      <Text style={styles.loading}>{booting ? "Securing session…" : ""}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  emblem: {
    width: 108,
    height: 108,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: colors.accent,
    backgroundColor: colors.primaryDark,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 26,
  },
  name: { color: "#fff", fontSize: 30, fontWeight: "800", letterSpacing: 0.5 },
  subtitle: { color: colors.accent, fontSize: 14.5, fontWeight: "600", letterSpacing: 2, marginTop: 8, textTransform: "uppercase" },
  rule: {
    width: 56,
    height: 3,
    backgroundColor: colors.accent,
    marginTop: 26,
    marginBottom: 22,
    borderRadius: 2,
  },
  tagline: { color: "#A9C3E0", fontSize: 13, textAlign: "center", lineHeight: 19 },
  brand: { color: "#6E8FB4", fontSize: 11, marginTop: 10, textAlign: "center" },
  loading: { color: "#6E8FB4", fontSize: 11, marginTop: 34, height: 14 },
});
