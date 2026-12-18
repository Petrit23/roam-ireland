import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Button, Card, Loading } from '@/components/ui';
import { fetchBadges, fetchCounties, myProgress } from '@/lib/api';
import { useSession } from '@/lib/session';
import { colors } from '@/lib/theme';
import type { Badge, County, Progress } from '@/lib/types';

const XP_PER_LEVEL = 500; // matches level_for_xp() in the database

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
        <Text style={styles.title}>Your 32-county passport</Text>
        <Text style={styles.body}>Sign in to collect county stamps, XP and badges.</Text>
        <View style={{ marginTop: 16 }}><Button title="Sign in" onPress={() => router.push('/sign-in')} /></View>
      </View>
    );
  }
  if (!data) return <Loading />;

  const { p, counties, badges } = data;
  const stamped = new Set(p.counties);
  const intoLevel = p.xp % XP_PER_LEVEL;

  return (
    <ScrollView contentContainerStyle={styles.pad}>
      <Card>
        <Text style={styles.level}>Level {p.level}</Text>
        <Text style={styles.body}>{p.xp} XP · {p.places} places · {stamped.size}/32 counties</Text>
        <View style={styles.track} accessibilityLabel={`${intoLevel} of ${XP_PER_LEVEL} XP to next level`}>
          <View style={[styles.fill, { width: `${(intoLevel / XP_PER_LEVEL) * 100}%` }]} />
        </View>
        {p.pending > 0 && <Text style={styles.meta}>{p.pending} check-in(s) waiting for review</Text>}
      </Card>

      <Text style={styles.h}>County stamps</Text>
      <View style={styles.grid}>
        {counties.map((c) => {
          const got = stamped.has(c.code);
          return (
            <View key={c.code} style={[styles.stamp, got && styles.stampGot]} accessibilityLabel={`${c.name}${got ? ', stamped' : ''}`}>
              <Text style={[styles.stampText, got && { color: colors.white }]} numberOfLines={1}>
                {got ? '✓ ' : ''}{c.name}
              </Text>
            </View>
          );
        })}
      </View>

      <Text style={styles.h}>Badges</Text>
      {badges.map((b) => {
        const got = p.badges.includes(b.code);
        return (
          <Card key={b.code} style={{ marginTop: 8, opacity: got ? 1 : 0.55 }}>
            <Text style={styles.badge}>{got ? '🏅 ' : '🔒 '}{b.name} <Text style={styles.meta}>· {b.tier}</Text></Text>
            <Text style={styles.meta}>{b.description}</Text>
          </Card>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '800', color: colors.green },
  level: { fontSize: 26, fontWeight: '800', color: colors.green },
  body: { fontSize: 15, color: colors.ink, marginTop: 6 },
  meta: { color: colors.muted, marginTop: 4, fontSize: 13 },
  h: { fontSize: 18, fontWeight: '800', marginTop: 22, marginBottom: 8, color: colors.ink },
  track: { height: 10, backgroundColor: colors.line, borderRadius: 5, marginTop: 10, overflow: 'hidden' },
  fill: { height: 10, backgroundColor: colors.amber },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stamp: { width: '31.5%', paddingVertical: 10, paddingHorizontal: 6, borderRadius: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, alignItems: 'center' },
  stampGot: { backgroundColor: colors.green, borderColor: colors.green },
  stampText: { fontSize: 13, fontWeight: '600', color: colors.ink },
  badge: { fontSize: 16, fontWeight: '700', color: colors.ink },
});
