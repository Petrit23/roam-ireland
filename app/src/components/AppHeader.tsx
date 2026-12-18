import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, formatXp, radius, spacing, type } from '@/lib/theme';

/** "Roam Ireland" bar with the player's XP, used at the top of every main tab. */
export function AppHeader({ xp }: { xp: number | null }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.logo}>
        <Ionicons name="compass" size={18} color={colors.white} />
      </View>
      <Text style={[type.titleMd, { flex: 1 }]}>Roam Ireland</Text>
      {xp !== null && (
        <View style={styles.xp} accessibilityLabel={`${xp} XP`}>
          <View style={styles.coin} />
          <Text style={type.mono}>{formatXp(xp)}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.page, paddingBottom: spacing.md, backgroundColor: colors.background },
  logo: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  xp: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, paddingVertical: 6,
    borderRadius: radius.full, borderWidth: 1, borderColor: colors.outlineVariant, backgroundColor: colors.surfaceLowest,
  },
  coin: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.accentAmber },
});
