// Passport, per Gavin's Stitch "32-County Passport" screen: 7 / 32 header + bar,
// Counties | Badges switch, province chips, 2-column county stamp cards.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { AppHeader } from '@/components/AppHeader';
import { Button, Card, Loading, Pill } from '@/components/ui';
import { fetchBadges, fetchCounties, fetchPlaces, myCheckins, myProgress } from '@/lib/api';
import { useSession } from '@/lib/session';
import { colors, radius, spacing, type } from '@/lib/theme';
import type { Badge, County, Progress } from '@/lib/types';

const PROVINCES = ['Leinster', 'Munster', 'Connacht', 'Ulster'] as const;
type Data = {
  p: Progress; counties: County[]; badges: Badge[];
  perCounty: Map<string, { total: number; visited: number; firstStamp: string | null }>;
};

export default function Passport() {
  const { session } = useSession();
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<'counties' | 'badges'>('counties');
  const [province, setProvince] = useState<(typeof PROVINCES)[number] | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      Promise.all([myProgress(), fetchCounties(), fetchBadges(), fetchPlaces(), myCheckins()])
        .then(([p, counties, badges, places, mine]) => {
          const perCounty = new Map<string, { total: number; visited: number; firstStamp: string | null }>();
          for (const pl of places) {
            const c = perCounty.get(pl.county_code) ?? { total: 0, visited: 0, firstStamp: null };
            c.total += 1; if (pl.visited) c.visited += 1;
            perCounty.set(pl.county_code, c);
          }
          for (const ch of mine) { // ordered oldest first → first one per county is the stamp date
            const c = perCounty.get(ch.county_code) ?? { total: 0, visited: 0, firstStamp: null };
            if (!c.firstStamp) c.firstStamp = ch.created_at;
            perCounty.set(ch.county_code, c);
          }
          setData({ p, counties, badges, perCounty });
        })
        .catch((e: Error) => Alert.alert('Could not load passport', e.message));
    }, [session]),
  );

  if (!session) {
    return (
      <View style={{ flex: 1 }}>
        <AppHeader xp={null} />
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
      </View>
    );
  }
  if (!data) return <View style={{ flex: 1 }}><AppHeader xp={null} /><Loading /></View>;

  const { p, counties, badges, perCounty } = data;
  const stamped = new Set(p.counties);
  const pct = Math.round((stamped.size / 32) * 100);
  const shownCounties = counties
    .filter((c) => !province || c.province === province)
    .sort((a, b) => Number(stamped.has(b.code)) - Number(stamped.has(a.code)) || (perCounty.get(b.code)?.total ?? 0) - (perCounty.get(a.code)?.total ?? 0) || a.name.localeCompare(b.name));

  return (
    <View style={{ flex: 1 }}>
      <AppHeader xp={p.xp} />
      <ScrollView contentContainerStyle={styles.pad}>
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={type.headlineLg}>Passport</Text>
            <Text style={[type.bodyMd, styles.muted]}>Collect stamps across all 32 counties</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[type.mono, { fontSize: 24, lineHeight: 30 }]}>{stamped.size} / 32</Text>
            <Text style={[type.labelSm, styles.muted]}>{pct}% stamped</Text>
          </View>
        </View>
        <View style={styles.track}><View style={[styles.fill, { width: `${Math.max(pct, stamped.size ? 3 : 0)}%` }]} /></View>

        <View style={styles.segment}>
          {(['counties', 'badges'] as const).map((t) => (
            <Pressable
              key={t}
              accessibilityRole="button"
              accessibilityState={{ selected: tab === t }}
              onPress={() => setTab(t)}
              style={[styles.segBtn, tab === t && styles.segOn]}
            >
              <Text style={[type.labelLg, { color: tab === t ? colors.onPrimary : colors.onSurface }]}>
                {t === 'counties' ? `Counties (${counties.length})` : `Badges (${p.badges.length})`}
              </Text>
            </Pressable>
          ))}
        </View>

        {tab === 'counties' ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
              {[null, ...PROVINCES].map((pr) => (
                <Pressable
                  key={pr ?? 'all'}
                  accessibilityRole="button"
                  accessibilityState={{ selected: province === pr }}
                  onPress={() => setProvince(pr)}
                  style={[styles.chip, province === pr && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                >
                  <Text style={[type.labelLg, { color: province === pr ? colors.onPrimary : colors.onSurface }]}>{pr ?? 'All'}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={styles.grid}>
              {shownCounties.map((c) => {
                const got = stamped.has(c.code);
                const s = perCounty.get(c.code);
                const total = s?.total ?? 0;
                return (
                  <Pressable
                    key={c.code}
                    accessibilityRole="button"
                    accessibilityLabel={`County ${c.name}, ${got ? 'stamped' : 'not stamped yet'}, ${s?.visited ?? 0} of ${total} places`}
                    onPress={() => total && router.push(`/explore?county=${c.code}`)}
                    style={[styles.county, got ? styles.countyGot : styles.countyTodo]}
                  >
                    <View style={styles.countyTop}>
                      <View style={[styles.badgeIcon, got ? { backgroundColor: colors.primary } : { backgroundColor: colors.surfaceHigh }]}>
                        <Ionicons name={got ? 'ribbon' : total ? 'lock-closed-outline' : 'time-outline'} size={18} color={got ? colors.white : colors.onSurfaceVariant} />
                      </View>
                      <Text style={type.mono}>{s?.visited ?? 0} / {total}</Text>
                    </View>
                    <Text style={[type.titleMd, { marginTop: spacing.md }]} numberOfLines={1}>Co. {c.name}</Text>
                    <Text style={[type.labelMd, styles.muted]}>
                      {got && s?.firstStamp
                        ? `Stamped · ${new Date(s.firstStamp).toLocaleDateString('en-IE', { day: 'numeric', month: 'short' })}`
                        : total ? 'Not yet stamped' : 'Coming soon'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : (
          badges.map((b) => {
            const got = p.badges.includes(b.code);
            return (
              <Card key={b.code} style={[styles.badgeRow, !got && { opacity: 0.6 }]}>
                <View style={[styles.badgeIcon, { backgroundColor: got ? colors.secondaryContainer : colors.surfaceHigh }]}>
                  <Ionicons name={got ? 'medal' : 'lock-closed-outline'} size={18} color={got ? colors.onSecondaryContainer : colors.onSurfaceVariant} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={type.titleMd}>{b.name}</Text>
                  <Text style={[type.bodyMd, styles.muted]}>{b.description}</Text>
                </View>
                <Pill tone={got ? 'amber' : 'neutral'} text={b.tier} />
              </Card>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: spacing.page, paddingBottom: spacing.section + spacing.lg },
  muted: { color: colors.onSurfaceVariant, marginTop: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: spacing.sm },
  track: { height: 8, backgroundColor: colors.surfaceHighest, borderRadius: radius.full, marginTop: spacing.md, overflow: 'hidden' },
  fill: { height: 8, backgroundColor: colors.primary, borderRadius: radius.full },
  segment: { flexDirection: 'row', backgroundColor: colors.surfaceHigh, borderRadius: radius.full, padding: 4, marginVertical: spacing.lg },
  segBtn: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full },
  segOn: { backgroundColor: colors.primary },
  chip: {
    minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.full,
    borderWidth: 1, borderColor: colors.outlineVariant, backgroundColor: colors.surfaceLowest, marginRight: spacing.sm,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md },
  county: { width: '48.3%', borderRadius: radius.lg, padding: spacing.md, minHeight: 120 },
  countyGot: { backgroundColor: colors.surfaceLowest, borderWidth: 1.5, borderColor: colors.primaryContainer },
  countyTodo: { backgroundColor: colors.surfaceLow, borderWidth: 1, borderColor: colors.surfaceHigh },
  countyTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badgeIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
});
