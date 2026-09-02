/**
 * Login screen — username/password with loading, error states and a password
 * visibility toggle. Tokens are stored via expo-secure-store (see auth.js).
 */
import React, { useState } from "react";
import {
  KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, useRouter } from "expo-router";
import { useApp } from "../src/state/AppContext";
import { Button, ErrorBanner, Field, InfoBanner } from "../src/components/ui";
import { colors, spacing } from "../src/theme";
import { DEMO_MODE, DEMO_CREDENTIALS, API_BASE_URL } from "../src/config";

export default function LoginScreen() {
  const { login, isAuthenticated, configCheck } = useApp();
  const router = useRouter();

  const [username, setUsername] = useState(DEMO_MODE ? DEMO_CREDENTIALS.username : "");
  const [password, setPassword] = useState(DEMO_MODE ? DEMO_CREDENTIALS.password : "");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  if (isAuthenticated) return <Redirect href="/home" />;

  async function onLogin() {
    setError(null);
    const fe = {};
    if (!username.trim()) fe.username = "Enter your username.";
    if (!password) fe.password = "Enter your password.";
    setFieldErrors(fe);
    if (Object.keys(fe).length) return;

    setBusy(true);
    try {
      await login(username.trim(), password);
      router.replace("/home");
    } catch (e) {
      setError((e && e.message) || "Login failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={styles.brandArea}>
        <View style={styles.emblem}>
          <Ionicons name="shield-checkmark" size={38} color={colors.accent} />
        </View>
        <Text style={styles.brandName}>Smart Monitor</Text>
        <Text style={styles.brandSub}>Inspector Field App</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Inspector Sign In</Text>
        <Text style={styles.cardCaption}>Use the credentials issued by the control cell.</Text>

        <ErrorBanner message={error} />
        {DEMO_MODE ? (
          <InfoBanner
            tone="warn"
            message={`DEMO MODE — sample account ${DEMO_CREDENTIALS.username} / ${DEMO_CREDENTIALS.password} is pre-filled. Backend at ${API_BASE_URL} is not contacted.`}
          />
        ) : configCheck && !configCheck.ok ? (
          <InfoBanner tone="danger" message={configCheck.hint} />
        ) : null}

        <Field
          label="Username"
          value={username}
          onChangeText={setUsername}
          placeholder="e.g. inspector1"
          autoCapitalize="none"
          error={fieldErrors.username}
        />

        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          secureText={!showPassword}
          autoCapitalize="none"
          error={fieldErrors.password}
          right={
            <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
              <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color={colors.textMuted} />
            </Pressable>
          }
        />

        <Button title="LOGIN" onPress={onLogin} loading={busy} icon="log-in-outline" />
        <Text style={styles.footnote}>
          Authorised inspectors only. All activity is logged and audited.
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.primary,
    padding: spacing.xl,
    justifyContent: "center",
  },
  brandArea: { alignItems: "center", marginBottom: spacing.xl },
  emblem: {
    width: 76,
    height: 76,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.accent,
    backgroundColor: colors.primaryDark,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  brandName: { color: "#fff", fontSize: 24, fontWeight: "800" },
  brandSub: { color: colors.accent, fontSize: 12.5, letterSpacing: 1.6, marginTop: 4, textTransform: "uppercase" },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: spacing.xl,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  cardTitle: { fontSize: 18, fontWeight: "700", color: colors.text },
  cardCaption: { fontSize: 13, color: colors.textMuted, marginTop: 3, marginBottom: spacing.lg },
  footnote: { fontSize: 11.5, color: colors.textFaint, textAlign: "center", marginTop: spacing.md },
});
