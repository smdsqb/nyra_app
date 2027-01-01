/**
 * Design tokens — matched to the Nyra marketing site (nyra2026.vercel.app):
 * white surfaces, near-black text, one blue accent, generous whitespace.
 * Type sizes are tuned for readers over sixty: body never below 17.
 */

export const palette = {
  light: {
    bg: "#ffffff",
    card: "#ffffff",
    gray: "#f5f5f7",
    text: "#1d1d1f",
    muted: "#6e6e73",
    faint: "#86868b",
    border: "rgba(0, 0, 0, 0.12)",
    borderSoft: "rgba(0, 0, 0, 0.08)",
    blue: "#0071e3",
    blueHover: "#0077ed",
    blueSoft: "rgba(0, 113, 227, 0.10)",
    // Calm, never alarming: amber reads as attention, red is reserved for
    // critical alerts only (fall alert and medication warnings from Nyra).
    warnText: "#92400e",
    warnBg: "#fef3c7",
    warnBorder: "rgba(146, 64, 14, 0.25)",
    criticalText: "#b3261e",
    criticalBg: "#fdecea",
    criticalBorder: "rgba(179, 38, 30, 0.25)",
    okText: "#1d7a4f",
    okBg: "#e8f5ee",
    onBlue: "#ffffff",
  },
  dark: {
    bg: "#000000",
    card: "#1c1c1e",
    gray: "#1c1c1e",
    text: "#f5f5f7",
    muted: "#a1a1a6",
    faint: "#86868b",
    border: "rgba(255, 255, 255, 0.14)",
    borderSoft: "rgba(255, 255, 255, 0.10)",
    blue: "#2997ff",
    blueHover: "#409cff",
    blueSoft: "rgba(41, 151, 255, 0.16)",
    warnText: "#fbbf24",
    warnBg: "rgba(251, 191, 36, 0.12)",
    warnBorder: "rgba(251, 191, 36, 0.30)",
    criticalText: "#ff6b61",
    criticalBg: "rgba(255, 107, 97, 0.12)",
    criticalBorder: "rgba(255, 107, 97, 0.30)",
    okText: "#30d158",
    okBg: "rgba(48, 209, 88, 0.12)",
    onBlue: "#ffffff",
  },
} as const;

/** A resolved palette for one scheme. Literal strings differ per scheme,
 * so the shape is declared once and both palettes implement it. */
export interface Palette {
  bg: string;
  card: string;
  gray: string;
  text: string;
  muted: string;
  faint: string;
  border: string;
  borderSoft: string;
  blue: string;
  blueHover: string;
  blueSoft: string;
  warnText: string;
  warnBg: string;
  warnBorder: string;
  criticalText: string;
  criticalBg: string;
  criticalBorder: string;
  okText: string;
  okBg: string;
  onBlue: string;
}

export const spacing = {
  xs: 4,
  s: 8,
  m: 12,
  l: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
} as const;

export const radius = { card: 18, sheet: 28, pill: 999, small: 10 } as const;

export const font = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
} as const;

export const type = {
  display: { fontSize: 32, fontWeight: "700" as const, letterSpacing: -0.6, fontFamily: font.bold },
  title: { fontSize: 24, fontWeight: "700" as const, letterSpacing: -0.4, fontFamily: font.bold },
  heading: { fontSize: 20, fontWeight: "600" as const, letterSpacing: -0.3, fontFamily: font.semibold },
  body: { fontSize: 17, fontWeight: "400" as const, letterSpacing: -0.2, fontFamily: font.regular },
  emphasis: { fontSize: 19, fontWeight: "600" as const, letterSpacing: -0.2, fontFamily: font.semibold },
  large: { fontSize: 22, fontWeight: "600" as const, letterSpacing: -0.3, fontFamily: font.semibold },
  stat: { fontSize: 34, fontWeight: "700" as const, letterSpacing: -0.8, fontFamily: font.bold },
  footnote: { fontSize: 15, fontWeight: "400" as const, fontFamily: font.regular },
  caption: { fontSize: 13, fontWeight: "400" as const, fontFamily: font.regular },
} as const;

/** Severity -> calm visual tone. Color never carries meaning alone: every
 * badge also has a text label. */
export function severityTone(
  severity: "info" | "warning" | "critical",
  p: Palette,
): { fg: string; bg: string; border: string; label: string } {
  if (severity === "critical") return { fg: p.criticalText, bg: p.criticalBg, border: p.criticalBorder, label: "Urgent" };
  if (severity === "warning") return { fg: p.warnText, bg: p.warnBg, border: p.warnBorder, label: "Attention" };
  return { fg: p.muted, bg: p.gray, border: p.borderSoft, label: "Info" };
}
