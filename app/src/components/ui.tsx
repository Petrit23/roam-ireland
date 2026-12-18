import type { ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import { colors, minTap, radius, spacing, type } from '@/lib/theme';

type Kind = 'primary' | 'secondary' | 'outline' | 'danger';

/** Pill-shaped action button (design system: button-primary). */
export function Button({ title, onPress, kind = 'primary', disabled, busy, icon, size = 'md' }: {
  title: string; onPress: () => void; kind?: Kind; disabled?: boolean; busy?: boolean; icon?: string; size?: 'md' | 'sm';
}) {
  const s = buttonColors[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.btn,
        size === 'sm' && styles.btnSm,
        { backgroundColor: s.bg, borderColor: s.border },
        pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
        (disabled || busy) && { opacity: 0.5 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={s.fg} />
      ) : (
        <Text style={[type.labelLg, { color: s.fg, fontSize: size === 'sm' ? 14 : 16 }]}>{icon ? `${icon}  ` : ''}{title}</Text>
      )}
    </Pressable>
  );
}

const buttonColors: Record<Kind, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
  secondary: { bg: colors.secondaryContainer, fg: colors.onSecondaryContainer, border: colors.secondaryContainer },
  outline: { bg: colors.surfaceLowest, fg: colors.primary, border: colors.outlineVariant },
  danger: { bg: colors.errorContainer, fg: colors.onErrorContainer, border: colors.errorContainer },
};

/** Tonal card with a crisp 1px outline (no heavy shadows). */
export function Card({ children, style, tone = 'lowest' }: {
  children: ReactNode; style?: StyleProp<ViewStyle>; tone?: 'lowest' | 'low' | 'primary';
}) {
  const bg = tone === 'primary' ? colors.primaryContainer : tone === 'low' ? colors.surfaceLow : colors.surfaceLowest;
  return (
    <View style={[styles.card, { backgroundColor: bg, borderColor: tone === 'primary' ? colors.primaryContainer : colors.outlineVariant }, style]}>
      {children}
    </View>
  );
}

/** Pill filter chip (chip-action). */
export function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.chip, active && { backgroundColor: colors.primary, borderColor: colors.primary }]}
    >
      <Text style={[type.labelLg, { color: active ? colors.onPrimary : colors.onSurface }]}>{label}</Text>
    </Pressable>
  );
}

/** Amber pill for XP / counts, tabular numbers. */
export function Pill({ text, tone = 'amber' }: { text: string; tone?: 'amber' | 'green' | 'coastal' | 'neutral' }) {
  const map = {
    amber: [colors.secondaryContainer, colors.onSecondaryContainer],
    green: [colors.primaryContainer, colors.white],
    coastal: [colors.tertiaryContainer, colors.white],
    neutral: [colors.surfaceHigh, colors.onSurfaceVariant],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[type.mono, { color: fg }]}>{text}</Text>
    </View>
  );
}

export function SectionTitle({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[type.titleLg, { marginTop: spacing.xl, marginBottom: spacing.sm }, style]}>{children}</Text>;
}

export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <View style={styles.center}>
      <Text style={[type.bodyLg, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 52, borderRadius: radius.full, borderWidth: 1, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: spacing.xl, flexDirection: 'row',
  },
  btnSm: { minHeight: 40, paddingHorizontal: spacing.lg },
  card: { borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1 },
  chip: {
    minHeight: minTap - 4, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radius.full,
    borderWidth: 1, borderColor: colors.outlineVariant, backgroundColor: colors.surfaceLowest, marginRight: spacing.sm,
  },
  pill: { alignSelf: 'flex-start', paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.full },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
});
