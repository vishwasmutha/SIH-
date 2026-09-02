/**
 * theme.js — design tokens for a serious government field application:
 * high contrast, calm navy palette, generous touch targets, minimal décor.
 */

export const colors = {
  primary: "#0D3B66",        // deep government navy
  primaryDark: "#092847",
  primaryLight: "#E8EFF7",
  accent: "#E3B341",         // ceremonial gold (badges, highlights)
  accentDark: "#B8860B",
  success: "#1E7B45",
  successBg: "#E8F5EE",
  warning: "#B45309",
  warningBg: "#FEF3E2",
  danger: "#C0392B",
  dangerBg: "#FDECEA",
  bg: "#F2F5F9",
  card: "#FFFFFF",
  border: "#DDE4EC",
  text: "#14212E",
  textMuted: "#5B6B7C",
  textFaint: "#8E9BAB",
  white: "#FFFFFF",
  overlay: "rgba(9, 40, 71, 0.55)",
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };

export const font = {
  h1: { fontSize: 22, fontWeight: "700", color: colors.text },
  h2: { fontSize: 17, fontWeight: "600", color: colors.text },
  body: { fontSize: 15, color: colors.text },
  caption: { fontSize: 12.5, color: colors.textMuted },
  small: { fontSize: 11.5, color: colors.textMuted },
};

export const shadow = {
  card: {
    shadowColor: "#0D3B66",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
};

/** Standard screen padding wrapper styles (exported for quick use). */
export const layout = {
  screen: { flex: 1, backgroundColor: colors.bg },
  padded: { padding: spacing.lg },
};
