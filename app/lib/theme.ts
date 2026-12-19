import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
// Irish Roam has one appearance, so light and dark share the pine palette.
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
    // Beyond the template's roles: the design's tonal surfaces and its gorse-gold, mint and sea-blue accents.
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
    info: "#0284c7",
    sky: "#7dd3fc",
    dangerContainer: "#93000a",
    dangerSoft: "#ffdad6",
  } as const;

export const palette = { light: pine, dark: pine } as const;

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
