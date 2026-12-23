import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
// Dark is the design's own Atlantic pine; light is its daylight counterpart, with accents deepened to stay readable.
const pine = {
  background: "#0a1611",
  foreground: "#f3f7f4",
  card: "#13261e",
  cardForeground: "#f3f7f4",
  primary: "#34d399",
  primaryForeground: "#042414",
  secondary: "#193227",
  secondaryForeground: "#f3f7f4",
  muted: "#193227",
  mutedForeground: "#9dbab0",
  destructive: "#ffb4ab",
  destructiveForeground: "#690005",
  border: "#234235",
  input: "#193227",
  surfaceLow: "#0e1e17",
  surfaceHigh: "#193227",
  surfaceHighest: "#214033",
  outline: "#6e8f82",
  primaryContainer: "#0f402b",
  primarySoft: "#d1fae5",
  gold: "#fbbf24",
  goldForeground: "#231400",
  goldContainer: "#422a04",
  goldSoft: "#fde68a",
  mint: "#6ee7b7",
  bronze: "#d99a6c",
  silver: "#c7d2dc",
  info: "#0284c7",
  sky: "#7dd3fc",
  dangerContainer: "#93000a",
  dangerSoft: "#ffdad6",
  // The evening sky over the quiz map once the day's quiz is done.
  dusk: "#2a2466",
  duskGlow: "#f59e6b",
} as const;

const daylight: Record<keyof typeof pine, string> = {
  background: "#f4f8f5",
  foreground: "#0a1611",
  card: "#ffffff",
  cardForeground: "#0a1611",
  primary: "#047857",
  primaryForeground: "#ffffff",
  secondary: "#e6efe9",
  secondaryForeground: "#0a1611",
  muted: "#e6efe9",
  mutedForeground: "#48625a",
  destructive: "#ba1a1a",
  destructiveForeground: "#ffffff",
  border: "#cdddd4",
  input: "#e6efe9",
  surfaceLow: "#eef4f0",
  surfaceHigh: "#e6efe9",
  surfaceHighest: "#d8e5dd",
  outline: "#6b8378",
  primaryContainer: "#d1fae5",
  primarySoft: "#065f46",
  gold: "#a16207",
  goldForeground: "#ffffff",
  goldContainer: "#fef3c7",
  goldSoft: "#713f12",
  mint: "#0f766e",
  bronze: "#9a5a2e",
  silver: "#5b6b7a",
  info: "#0369a1",
  sky: "#0369a1",
  dangerContainer: "#ffdad6",
  dangerSoft: "#93000a",
  dusk: "#6d5fb5",
  duskGlow: "#f6b48a",
};

export const palette: Record<"light" | "dark", Record<keyof typeof pine, string>> = { light: daylight, dark: pine };

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};

// Sealing wax, one colour per province and grey for a county not stamped yet. These match the seal pictures in
// assets/images/wax-*.png, which are the same in the light and dark looks: `pressed` is the mark cut into the wax,
// `lit` the bright lip under it, `ring` the ripple when a seal lands.
export const wax = {
  Leinster: { pressed: "#7a5a04", lit: "#f8d766", ring: "#e9b213" },
  Munster: { pressed: "#0f3a78", lit: "#7fb2f2", ring: "#2473d8" },
  Connacht: { pressed: "#0c5530", lit: "#74d6a2", ring: "#21a05c" },
  Ulster: { pressed: "#74340a", lit: "#f2a56c", ring: "#d56a1f" },
  locked: { pressed: "#333d43", lit: "#7c8a92", ring: "#5d6b73" },
} as const;

// Enamel pins for badges. These match the pin pictures in assets/images/pin-*.png, which are the same in the light
// and dark looks: `mark` is the badge's symbol on the face, `edge` the shadow or lit lip just under it.
export const pin = {
  green: { mark: "#f7dc8b", edge: "#052a18" },
  blue: { mark: "#f7dc8b", edge: "#0a2562" },
  gorse: { mark: "#0f4a2c", edge: "#fdeaa6" },
  gold: { mark: "#6b4a05", edge: "#fbe9ae" },
  silver: { mark: "#47515b", edge: "#ffffff" },
  bronze: { mark: "#55290e", edge: "#f1bd90" },
  locked: { mark: "#14191c", edge: "#6f7a80" },
} as const;

/** Google's own four colours for its "G" mark; fixed by Google, the same in both looks. */
export const googleMark = { red: "#EA4335", blue: "#4285F4", yellow: "#FBBC05", green: "#34A853" } as const;
