/**
 * ui.jsx — shared UI primitives (government field style).
 *
 * Kept intentionally small: Card, Button, Badge, Field/TextArea, headers,
 * states (empty/loading/error), confirmation sheet. Every screen composes
 * these — no screen re-implements a button.
 */
import React from "react";
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable,
  RefreshControl, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, font, radius, shadow, spacing } from "../theme";

/* ---------------- Card ---------------- */

export function Card({ children, style, padded = true }) {
  return (
    <View style={[styles.card, padded && styles.cardPadded, style]}>
      {children}
    </View>
  );
}

/* ---------------- Button ---------------- */

/**
 * variant: "primary" (navy) | "secondary" (light navy) | "outline" | "danger"
 *          | "success" | "ghost"
 */
export function Button({
  title, onPress, variant = "primary", loading = false, disabled = false,
  icon, small = false, full = true, style,
}) {
  const isDisabled = disabled || loading;
  const bg = {
    primary: colors.primary,
    secondary: colors.primaryLight,
    outline: colors.card,
    danger: colors.danger,
    success: colors.success,
    ghost: "transparent",
  }[variant];
  const fg = {
    primary: colors.white,
    secondary: colors.primary,
    outline: colors.primary,
    danger: colors.white,
    success: colors.white,
    ghost: colors.primary,
  }[variant];
  const border = variant === "outline" ? { borderWidth: 1.5, borderColor: colors.primary } : null;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        full && styles.buttonFull,
        { backgroundColor: bg },
        border,
        pressed && !isDisabled && { opacity: 0.85 },
        isDisabled && { opacity: 0.55 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 15 : 18} color={fg} style={{ marginRight: 8 }} /> : null}
          <Text style={[styles.buttonText, small && styles.buttonTextSmall, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

/* ---------------- Badge ---------------- */

export function Badge({ label, color = colors.textMuted, bg = colors.primaryLight, icon, size = "md" }) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }, size === "sm" && styles.badgeSm]}>
      {icon ? <Ionicons name={icon} size={size === "sm" ? 10 : 12} color={color} style={{ marginRight: 4 }} /> : null}
      <Text style={[styles.badgeText, size === "sm" && styles.badgeTextSm, { color }]}>{label}</Text>
    </View>
  );
}

/* ---------------- Section title ---------------- */

export function SectionTitle({ children, right, style }) {
  return (
    <View style={[styles.sectionRow, style]}>
      <Text style={styles.sectionTitle}>{children}</Text>
      {right}
    </View>
  );
}

/* ---------------- Info row (label/value) ---------------- */

export function InfoRow({ label, value, last = false, valueColor }) {
  return (
    <View style={[styles.infoRow, !last && styles.infoRowBorder]}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, valueColor ? { color: valueColor } : null]} numberOfLines={3}>
        {value ?? "—"}
      </Text>
    </View>
  );
}

/* ---------------- Field ---------------- */

export function Field({ label, value, onChangeText, placeholder, secureText = false, multiline = false, autoCapitalize = "sentences", keyboardType = "default", error, right }) {
  return (
    <View style={{ marginBottom: spacing.lg }}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <View style={[styles.fieldWrap, multiline && styles.fieldWrapMultiline, error && styles.fieldWrapError]}>
        <TextInput
          style={[styles.input, multiline && styles.inputMultiline]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textFaint}
          secureTextEntry={secureText}
          multiline={multiline}
          autoCapitalize={autoCapitalize}
          keyboardType={keyboardType}
        />
        {right}
      </View>
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

/* ---------------- State blocks ---------------- */

export function LoadingView({ text = "Loading…" }) {
  return (
    <View style={styles.stateBox}>
      <ActivityIndicator color={colors.primary} size="large" />
      <Text style={styles.stateText}>{text}</Text>
    </View>
  );
}

export function EmptyState({ icon = "file-tray-outline", title, subtitle, action }) {
  return (
    <View style={styles.stateBox}>
      <Ionicons name={icon} size={44} color={colors.textFaint} />
      <Text style={styles.stateTitle}>{title}</Text>
      {subtitle ? <Text style={styles.stateText}>{subtitle}</Text> : null}
      {action}
    </View>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <View style={styles.errorBanner}>
      <Ionicons name="alert-circle" size={18} color={colors.danger} style={{ marginRight: 8 }} />
      <Text style={styles.errorBannerText}>{message}</Text>
      {onRetry ? (
        <Pressable onPress={onRetry} hitSlop={8}>
          <Text style={styles.errorBannerRetry}>RETRY</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function InfoBanner({ message, tone = "info" }) {
  if (!message) return null;
  const meta = {
    info: { bg: colors.primaryLight, fg: colors.primary, icon: "information-circle" },
    warn: { bg: colors.warningBg, fg: colors.warning, icon: "warning" },
    ok: { bg: colors.successBg, fg: colors.success, icon: "checkmark-circle" },
    danger: { bg: colors.dangerBg, fg: colors.danger, icon: "alert-circle" },
  }[tone] || { bg: colors.primaryLight, fg: colors.primary, icon: "information-circle" };
  return (
    <View style={[styles.infoBanner, { backgroundColor: meta.bg }]}>
      <Ionicons name={meta.icon} size={18} color={meta.fg} style={{ marginRight: 8 }} />
      <Text style={[styles.infoBannerText, { color: meta.fg }]}>{message}</Text>
    </View>
  );
}

/* ---------------- Confirm modal ---------------- */

export function ConfirmSheet({ visible, title, message, confirmLabel = "Confirm", onConfirm, onCancel, confirmTone = "primary", loading = false }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>{title}</Text>
          {message ? <Text style={styles.modalMessage}>{message}</Text> : null}
          <View style={{ flexDirection: "row", marginTop: spacing.xl }}>
            <Button title="Cancel" variant="outline" onPress={onCancel} style={{ flex: 1, marginRight: spacing.sm }} />
            <Button
              title={confirmLabel}
              variant={confirmTone === "danger" ? "danger" : "primary"}
              onPress={onConfirm}
              loading={loading}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/* ---------------- Screen scaffold ---------------- */

/** ScrollView with pull-to-refresh + KeyboardAvoiding. */
export function ScreenScroll({ children, refreshing, onRefresh, contentStyle, bounces = true }) {
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[{ padding: spacing.lg, paddingBottom: spacing.xxl }, contentStyle]}
        refreshControl={refreshing !== undefined ? (
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />
        ) : undefined}
        bounces={bounces}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  cardPadded: { padding: spacing.lg },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    minHeight: 48,
  },
  buttonSmall: { paddingVertical: 8, minHeight: 36, borderRadius: radius.sm },
  buttonFull: { alignSelf: "stretch" },
  buttonText: { fontSize: 15.5, fontWeight: "600", letterSpacing: 0.2 },
  buttonTextSmall: { fontSize: 13 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  badgeSm: { paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontSize: 12, fontWeight: "600" },
  badgeTextSm: { fontSize: 10.5 },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  sectionTitle: { ...font.h2, fontSize: 16 },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
  },
  infoRowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  infoLabel: { color: colors.textMuted, fontSize: 13.5, maxWidth: "42%" },
  infoValue: { color: colors.text, fontSize: 13.5, fontWeight: "500", flex: 1, textAlign: "right" },
  fieldLabel: { color: colors.text, fontSize: 13.5, fontWeight: "600", marginBottom: 6 },
  fieldWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
  },
  fieldWrapMultiline: { alignItems: "flex-start" },
  fieldWrapError: { borderColor: colors.danger },
  input: { flex: 1, paddingVertical: 12, fontSize: 15, color: colors.text },
  inputMultiline: { minHeight: 96, textAlignVertical: "top", paddingTop: spacing.md },
  fieldError: { color: colors.danger, fontSize: 12, marginTop: 4 },
  stateBox: { alignItems: "center", paddingVertical: 48, paddingHorizontal: spacing.xl },
  stateTitle: { ...font.h2, marginTop: spacing.md, textAlign: "center" },
  stateText: { ...font.caption, marginTop: 6, textAlign: "center", lineHeight: 18 },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.dangerBg,
    borderRadius: radius.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorBannerText: { color: colors.danger, flex: 1, fontSize: 13, lineHeight: 18 },
  errorBannerRetry: { color: colors.danger, fontWeight: "700", fontSize: 12, marginLeft: 8 },
  infoBanner: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  infoBannerText: { flex: 1, fontSize: 13, lineHeight: 18 },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: "center",
    padding: spacing.xl,
  },
  modalCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.xl,
  },
  modalTitle: { ...font.h2, textAlign: "center" },
  modalMessage: { ...font.caption, marginTop: spacing.sm, textAlign: "center", lineHeight: 19 },
});
