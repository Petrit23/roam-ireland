import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Button, Card, Loading, Pill, SectionTitle } from '@/components/ui';
import { fetchBadges, fetchCounties, myProgress } from '@/lib/api';
import { useSession } from '@/lib/session';
import { colors, formatXp, radius, spacing, type } from '@/lib/theme';
import type { Badge, County, Progress } from '@/lib/types';

const XP_PER_LEVEL = 500; // matches level_for_xp() in the database
const PROVINCES = ['Leinster', 'Munster', 'Connacht', 'Ulster'];

export default function Passport() {
  const { session } = useSession();
  const [data, setData] = useState<{ p: Progress; counties: County[]; badges: Badge[] } | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      Promise.all([myProgress(), fetchCounties(), fetchBadges()])
        .then(([p, counties, badges]) => setData({ p, counties, badges }))
        .catch((e: Error) => Alert.alert('Could not load passport', e.message));
    }, [session]),
  );

  if (!session) {
    return (
      <View style={styles.pad}>
        <Card tone="primary">
          <Text style={[type.headlineMd, { color: colors.white }]}>Your 32-county passport</Text>
          <Text style={[type.bodyLg, { color: colors.onPrimaryContainer, marginTop: spacing.sm }]}>
            Collect a stamp in every county, earn XP and unlock badges.
          </Text>
          <View style={{ marginTop: spacing.lg }}>
            <Button title="Sign in to start" kind="secondary" onPress={() => router.push('/sign-in')} />
          </View>
        </Card>
      </View>
    );
  }
  if (!data) return <Loading />;

  const { p, counties, badges } = data;
  const stamped = new Set(p.counties);
  const intoLevel = p.xp % XP_PER_LEVEL;

  return (
    <ScrollView contentContainerStyle={styles.pad}>
      <Card tone="primary">
        <View style={styles.heroRow}>
          <Text style={[type.headlineLg, { color: colors.white }]}>Level {p.level}</Text>
          <Pill tone="amber" text={formatXp(p.xp)} />
        </View>
        <View style={styles.statsRow}>
          <Stat value={`${stamped.size} / 32`} label="counties" />
          <Stat value={String(p.places)} label="places" />
          <Stat value={String(p.badges.length)} label="badges" />
        </View>
        <View style={styles.track} accessibilityLabel={`${intoLevel} of ${XP_PER_LEVEL} XP to level ${p.level + 1}`}>
          <View style={[styles.fill, { width: `${(intoLevel / XP_PER_LEVEL) * 100}%` }]} />
        </View>
        <Text style={[type.labelMd, { color: colors.onPrimaryContainer, marginTop: spacing.sm }]}>
          {XP_PER_LEVEL - intoLevel} XP to level {p.level + 1}
        </Text>
        {p.pending > 0 && (
          <Text style={[type.labelMd, { color: colors.secondaryContainer, marginTop: spacing.xs }]}>
            {p.pending} check-in{p.pending > 1 ? 's' : ''} waiting for review
          </Text>
        )}
      </Card>

      <SectionTitle>County stamps</SectionTitle>
      {PROVINCES.map((prov) => (
        <View key={prov} style={{ marginBottom: spacing.md }}>
          <Text style={[type.labelMd, styles.province]}>{prov.toUpperCase()}</Text>
          <View style={styles.grid}>
            {counties.filter((c) => c.province === prov).map((c) => {
              const got = stamped.has(c.code);
              return (
                <View
                  key={c.code}
                  style={[styles.stamp, got && styles.stampGot]}
                  accessibilityLabel={`${c.name}${got ? ', stamped' : ', not yet'}`}
                >
                  <Text style={[type.labelLg, { color: got ? colors.white : colors.onSurfaceVariant }]} numberOfLines={1}>
                    {got ? '✓ ' : ''}{c.name}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      ))}

      <SectionTitle>Badges</SectionTitle>
      {badges.map((b) => {
        const got = p.badges.includes(b.code);
        return (
          <Card key={b.code} style={[styles.badge, !got && { opacity: 0.6 }]}>
            <Text style={styles.badgeIcon}>{got ? '🏅' : '🔒'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={type.titleMd}>{b.name}</Text>
              <Text style={[type.bodyMd, { color: colors.onSurfaceVariant }]}>{b.description}</Text>
            </View>
            <Pill tone={got ? 'amber' : 'neutral'} text={b.tier} />
          </Card>
        );
      })}
    </ScrollView>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={[type.mono, { color: colors.white, fontSize: 18, lineHeight: 24 }]}>{value}</Text>
      <Text style={[type.labelMd, { color: colors.onPrimaryContainer }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.page, paddingBottom: spacing.section + spacing.lg },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statsRow: { flexDirection: 'row', marginTop: spacing.lg },
  track: { height: 10, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: radius.full, marginTop: spacing.lg, overflow: 'hidden' },
  fill: { height: 10, backgroundColor: colors.secondaryContainer, borderRadius: radius.full },
  province: { color: colors.onSurfaceVariant, marginBottom: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stamp: {
    width: '31.5%', minHeight: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.xs,
    borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.outline, backgroundColor: colors.surfaceLowest,
  },
  stampGot: { backgroundColor: colors.primaryContainer, borderColor: colors.primaryContainer, borderStyle: 'solid' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
  badgeIcon: { fontSize: 26 },
});
