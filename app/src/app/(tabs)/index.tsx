// Home, per Gavin's Stitch "Home" screen: greeting, passport progress, nearby challenge,
// weekly mission, continue collection.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { AppHeader } from '@/components/AppHeader';
import { CategoryArt } from '@/components/CategoryArt';
import { Button, Card, Loading, Pill } from '@/components/ui';
import { fetchChallenges, fetchPlaces, myCheckins, myProfile, type MyCheckin } from '@/lib/api';
import { openDirections, quietFix } from '@/lib/geo';
import { distanceM, getFix } from '@/lib/location';
import { useProgress } from '@/lib/useProgress';
import { useSession } from '@/lib/session';
import { categoryLabel, colors, formatDistance, radius, spacing, type } from '@/lib/theme';
import type { Challenge, Place } from '@/lib/types';

const WEEKLY_TARGET = 2; // coastal check-ins this week
const DIFFICULTY = ['Easy', 'Easy', 'Medium', 'Hard'];

function startOfWeek(d = new Date()) {
  const x = new Date(d);
  const day = (x.getDay() + 6) % 7; // Monday = 0
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - day);
  return x;
}

export default function Home() {
  const { session } = useSession();
  const progress = useProgress();
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [mine, setMine] = useState<MyCheckin[]>([]);
  const [name, setName] = useState<string | null>(null);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [nearby, setNearby] = useState<{ place: Place; ch: Challenge | null } | null>(null);
  const [locating, setLocating] = useState(false);

  useFocusEffect(
    useCallback(() => {
      fetchPlaces().then(setPlaces).catch((e: Error) => Alert.alert('Could not load places', e.message));
      quietFix().then((f) => f && setMe(f));
      if (session) {
        myCheckins().then(setMine).catch(() => setMine([]));
        myProfile(session.user.id).then((p) => setName(p.display_name.split(' ')[0])).catch(() => {});
      } else {
        setMine([]); setName(null);
      }
    }, [session]),
  );

  // nearest place not yet visited (or the first one if we don't know where you are)
  const pick = useMemo(() => {
    const todo = (places ?? []).filter((p) => !p.visited);
    if (!todo.length) return null;
    if (!me) return { place: todo[0], d: null as number | null };
    let best = todo[0]; let bd = Infinity;
    for (const p of todo) { const d = distanceM(me.lat, me.lng, p.lat, p.lng); if (d < bd) { bd = d; best = p; } }
    return { place: best, d: bd };
  }, [places, me]);

  const pickId = pick?.place.id;
  useEffect(() => {
    if (!pick) { setNearby(null); return; }
    let live = true;
    fetchChallenges(pick.place.id)
      .then((c) => live && setNearby({ place: pick.place, ch: c[0] ?? null }))
      .catch(() => live && setNearby({ place: pick.place, ch: null }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickId]);

  async function locateMe() {
    setLocating(true);
    try { const f = await getFix(); setMe({ lat: f.lat, lng: f.lng }); }
    catch (e) { Alert.alert('Location', (e as Error).message); }
    finally { setLocating(false); }
  }

  if (!places) return <View style={{ flex: 1 }}><AppHeader xp={progress?.xp ?? null} /><Loading /></View>;

  // home area = county with the most live places (the pilot county)
  const byCounty = new Map<string, { name: string; total: number; visited: number }>();
  for (const p of places) {
    const c = byCounty.get(p.county_code) ?? { name: p.county_name, total: 0, visited: 0 };
    c.total += 1; if (p.visited) c.visited += 1;
    byCounty.set(p.county_code, c);
  }
  const counties = [...byCounty.entries()].sort((a, b) => b[1].total - a[1].total);
  const homeArea = counties[0]?.[1].name;
  const stampedCount = progress?.counties.length ?? 0;
  const nextCounty = counties.find(([code]) => !progress?.counties.includes(code))?.[1].name;
  const weekly = mine.filter((c) => c.category === 'coast' && new Date(c.created_at) >= startOfWeek()).length;
  const collection = [...counties].sort((a, b) => b[1].visited - a[1].visited || b[1].total - a[1].total)[0];

  return (
    <View style={{ flex: 1 }}>
      <AppHeader xp={progress?.xp ?? null} />
      <ScrollView contentContainerStyle={styles.pad}>
        {/* greeting + Finn */}
        <View style={styles.greetRow}>
          <View style={{ flex: 1 }}>
            <Text style={type.displayLg}>{name ? `Ready to roam, ${name}?` : 'Ready to roam?'}</Text>
            <Text style={[type.bodyMd, styles.muted]}>
              {progress ? `Level ${progress.level} explorer` : 'Explore Ireland one place at a time'}{homeArea ? ` · Co. ${homeArea}` : ''}
            </Text>
          </View>
          <View style={styles.finn} accessibilityLabel="Finn the hare (placeholder)">
            <Text style={{ fontSize: 34 }}>🐇</Text>
          </View>
        </View>

        {/* passport */}
        <Pressable accessibilityRole="button" onPress={() => router.push(session ? '/passport' : '/sign-in')}>
          <Card tone="low" style={{ marginTop: spacing.lg }}>
            <View style={styles.rowBetween}>
              <View style={styles.rowGap}>
                <Ionicons name="book" size={18} color={colors.primary} />
                <Text style={type.titleMd}>32-County Passport</Text>
              </View>
              <Text style={type.mono}>{stampedCount} / 32</Text>
            </View>
            <View style={styles.track}><View style={[styles.fill, { width: `${(stampedCount / 32) * 100}%` }]} /></View>
            <Text style={[type.labelMd, styles.muted]}>
              {session ? (nextCounty ? `Next up: one check-in in Co. ${nextCounty} earns a stamp.` : 'Every live county stamped. Nice!') : 'Sign in to start collecting county stamps.'}
            </Text>
          </Card>
        </Pressable>

        {/* nearby challenge */}
        <View style={[styles.rowBetween, styles.section]}>
          <Text style={type.headlineMd}>Nearby challenge</Text>
          {pick?.d != null && <Text style={[type.mono, styles.muted]}>{formatDistance(pick.d)} away</Text>}
        </View>
        {nearby ? (
          <Card style={styles.challenge}>
            <View>
              <CategoryArt category={nearby.place.category} imageUrl={nearby.place.image_url} style={styles.hero} iconSize={56} />
              <View style={[styles.heroTag, { left: spacing.md }]}>
                <Text style={type.labelMd}>{categoryLabel[nearby.place.category]} · {DIFFICULTY[nearby.ch?.difficulty ?? 1]}</Text>
              </View>
              {nearby.ch && <View style={[styles.heroXp, { right: spacing.md }]}><Text style={[type.mono, { color: colors.white }]}>+{nearby.ch.xp} XP</Text></View>}
            </View>
            <View style={{ padding: spacing.lg }}>
              <Text style={type.titleLg}>{nearby.ch?.title ?? nearby.place.name}</Text>
              <Text style={[type.labelMd, styles.muted]}>{nearby.place.name}, Co. {nearby.place.county_name}</Text>
              {!!nearby.ch?.task && <Text style={[type.bodyMd, styles.muted, { marginTop: spacing.sm }]}>{nearby.ch.task}</Text>}
              <View style={[styles.rowGap, { marginTop: spacing.md }]}>
                <View style={{ flex: 1 }}>
                  <Button title="Start challenge" icon="📍" onPress={() => router.push(`/place/${nearby.place.id}`)} />
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Directions"
                  onPress={() => openDirections(nearby.place.lat, nearby.place.lng, nearby.place.name)}
                  style={styles.iconBtn}
                >
                  <Ionicons name="navigate-outline" size={22} color={colors.primary} />
                </Pressable>
              </View>
              {!me && (
                <Text style={[type.labelLg, styles.link]} onPress={locateMe}>
                  {locating ? 'Finding you…' : 'Use my location to find the closest one →'}
                </Text>
              )}
            </View>
          </Card>
        ) : (
          <Card><Text style={[type.bodyMd, styles.muted]}>You've visited every live place. New ones are added every week.</Text></Card>
        )}

        {/* weekly mission */}
        <Text style={[type.headlineMd, styles.section]}>Weekly mission</Text>
        <Card>
          <View style={styles.rowBetween}>
            <Text style={type.titleMd}>Coastal horizon</Text>
            <Pill tone="amber" text={`${Math.min(weekly, WEEKLY_TARGET)} / ${WEEKLY_TARGET}`} />
          </View>
          <Text style={[type.labelMd, styles.muted]}>Ends Sunday</Text>
          <Text style={[type.bodyMd, styles.muted, { marginTop: spacing.sm }]}>
            {weekly >= WEEKLY_TARGET
              ? 'Mission complete. See you at the coast next week!'
              : `Check in at ${WEEKLY_TARGET} coastal spots this week.${weekly ? ` ${WEEKLY_TARGET - weekly} more to go.` : ''}`}
          </Text>
          <View style={{ alignItems: 'flex-end', marginTop: spacing.md }}>
            <Button title="Find coastal spots" kind="outline" size="sm" onPress={() => router.push('/explore?category=coast')} />
          </View>
        </Card>

        {/* continue collection */}
        {collection && (
          <>
            <Text style={[type.headlineMd, styles.section]}>Continue collection</Text>
            <Pressable accessibilityRole="button" onPress={() => router.push(`/explore?county=${collection[0]}`)}>
              <Card style={styles.collection}>
                <CategoryArt category="history" style={styles.thumb} iconSize={24} />
                <View style={{ flex: 1 }}>
                  <Text style={type.titleMd}>Co. {collection[1].name} places</Text>
                  <Text style={[type.bodyMd, styles.muted]}>{collection[1].visited} of {collection[1].total} places stamped</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.onSurfaceVariant} />
              </Card>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: spacing.page, paddingBottom: spacing.section + spacing.lg },
  muted: { color: colors.onSurfaceVariant, marginTop: spacing.xs },
  greetRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
  finn: { width: 68, height: 68, borderRadius: 34, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  section: { marginTop: spacing.xl, marginBottom: spacing.md },
  track: { height: 8, backgroundColor: colors.surfaceHighest, borderRadius: radius.full, marginTop: spacing.md, marginBottom: spacing.sm, overflow: 'hidden' },
  fill: { height: 8, backgroundColor: colors.primary, borderRadius: radius.full },
  challenge: { padding: 0, overflow: 'hidden' },
  hero: { height: 170, width: '100%' },
  heroTag: { position: 'absolute', top: spacing.md, backgroundColor: 'rgba(255,255,255,0.92)', paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.full },
  heroXp: { position: 'absolute', top: spacing.md, backgroundColor: colors.primary, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.full },
  iconBtn: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, borderColor: colors.outlineVariant, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceLowest },
  link: { color: colors.primary, marginTop: spacing.md },
  collection: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: { width: 56, height: 56, borderRadius: radius.default },
});
