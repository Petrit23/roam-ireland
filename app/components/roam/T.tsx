import { Text, type TextProps } from "react-native";

import { cn } from "@/lib/utils";

const jakarta600 = "PlusJakartaSans_600SemiBold";
const jakarta700 = "PlusJakartaSans_700Bold";
const inter400 = "Inter_400Regular";
const inter600 = "Inter_600SemiBold";
const mono = "JetBrainsMono_600SemiBold";

/** The design's type scale: Plus Jakarta Sans for headings, Inter for reading, JetBrains Mono for figures. */
export const type = {
  display: { fontFamily: jakarta700, fontSize: 30, lineHeight: 36, letterSpacing: -0.4 },
  headline: { fontFamily: jakarta700, fontSize: 24, lineHeight: 30, letterSpacing: -0.25 },
  headlineMd: { fontFamily: jakarta600, fontSize: 20, lineHeight: 26, letterSpacing: -0.15 },
  titleLg: { fontFamily: jakarta600, fontSize: 18, lineHeight: 24, letterSpacing: -0.1 },
  titleMd: { fontFamily: inter600, fontSize: 16, lineHeight: 22 },
  bodyLg: { fontFamily: inter400, fontSize: 16, lineHeight: 24 },
  body: { fontFamily: inter400, fontSize: 14, lineHeight: 20 },
  italic: { fontFamily: "Inter_400Regular_Italic", fontSize: 14, lineHeight: 20 },
  labelLg: { fontFamily: inter600, fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  label: { fontFamily: inter600, fontSize: 12, lineHeight: 16, letterSpacing: 0.2 },
  small: { fontFamily: "Inter_400Regular_Italic", fontSize: 11, lineHeight: 14 },
  figure: { fontFamily: mono, fontSize: 16, lineHeight: 22, fontVariant: ["tabular-nums" as const] },
  mono: { fontFamily: mono, fontSize: 13, lineHeight: 18, fontVariant: ["tabular-nums" as const] },
  monoSm: { fontFamily: mono, fontSize: 11, lineHeight: 14, fontVariant: ["tabular-nums" as const] },
} as const;

export type TypeVariant = keyof typeof type;

export function T({ v = "body", className, style, ...props }: TextProps & { v?: TypeVariant }) {
  return <Text className={cn("text-foreground", className)} style={[type[v], style]} {...props} />;
}
