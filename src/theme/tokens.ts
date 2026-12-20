/**
 * Nyra design tokens — one calm, warm, premium system.
 * White / graphite base, one blue accent (#2563EB).
 * Amber and red are RESERVED for severity (warning / critical) — never decoration.
 */

export const palette = {
  accent: "#2563EB",
  accentSoft: "#EFF4FF",

  text: "#1B2430",
  textSubtle: "#5B6B7C",
  textFaint: "#8B98A7",

  border: "#E5EAF0",
  surface: "#F5F7FA",
  card: "#FFFFFF",
  bg: "#FFFFFF",

  green: "#0E7A4E",
  greenBg: "#EAF7F0",
  amber: "#9A5B00",
  amberBg: "#FDF3E3",
  red: "#B3261E",
  redBg: "#FCEEEE",
} as const;

export const darkPalette = {
  accent: "#7EA6F7",
  accentSoft: "#16233D",

  text: "#E9EEF4",
  textSubtle: "#A7B4C2",
  textFaint: "#6E7E8E",

  border: "#26303C",
  surface: "#121820",
  card: "#171F29",
  bg: "#0C1117",

  green: "#5BC692",
  greenBg: "#12261C",
  amber: "#E8A54B",
  amberBg: "#2A2113",
  red: "#E5716A",
  redBg: "#2B1614",
} as const;

export type Palette = { [K in keyof typeof palette]: string };

export function paletteFor(dark: boolean): Palette {
  return dark ? darkPalette : palette;
}

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  pill: 999,
} as const;

export const type = {
  title: { fontSize: 26, lineHeight: 32, fontWeight: "700" as const },
  h2: { fontSize: 20, lineHeight: 26, fontWeight: "700" as const },
  h3: { fontSize: 17, lineHeight: 23, fontWeight: "600" as const },
  body: { fontSize: 16, lineHeight: 23, fontWeight: "400" as const },
  bodyStrong: { fontSize: 16, lineHeight: 23, fontWeight: "600" as const },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: "400" as const },
  code: { fontSize: 34, lineHeight: 40, fontWeight: "700" as const },
} as const;

/** Every touchable thing is at least 44 points tall. */
export const minTouch = 44;

/** Motion: calm and short. No bounces anywhere. */
export const motion = {
  durationMs: 300,
  easing: "ease-in-out" as const,
};
