import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { router, useFocusEffect } from 'expo-router';
import { Button, Chip, Empty, Loading, Pill } from '@/components/ui';
import { fetchPlaces } from '@/lib/api';
import { distanceM, getFix } from '@/lib/location';
import { categoryColor, categoryLabel, colors, formatDistance, radius, spacing, type } from '@/lib/theme';
import type { Category, Place } from '@/lib/types';

const IRELAND = { latitude: 53.4, longitude: -8.0, latitudeDelta: 4.6, longitudeDelta: 4.6 };
const CATEGORIES: Category[] = ['coast', 'history', 'nature', 'culture'];

export default function Explore() {
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [mode, setMode] = useState<'map' | 'list'>('map');
  const [category, setCategory] = useState<Category | null>(null);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  useFocusEffect(
    useCallback(() => {
      fetchPlaces().then(setPlaces).catch((e: Error) => Alert.alert('Could not load places', e.message));
    }, []),
  );

  const shown = useMemo(() => {
    const list = (places ?? []).filter((p) => !category || p.category === category);
    if (!me) return list;
    return list
      .map((p) => ({ p, d: distanceM(me.lat, me.lng, p.lat, p.lng) }))
      .sort((a, b) => a.d - b.d)
      .map((x) => x.p);
  }, [places, category, me]);

  async function nearMe() {
    setLocating(true);
    try {
      const fix = await getFix();
      setMe({ lat: fix.lat, lng: fix.lng });
      setMode('list');
    } catch (e) {
      Alert.alert('Location', (e as Error).message);
    } finally {
      setLocating(false);
    }
  }

  // zoom the map to the places actually shown (falls back to all of Ireland)
  const region = useMemo(() => regionFor(shown), [shown]);

  if (!places) return <Loading />;
  const visited = places.filter((p) => p.visited).length;

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <Text style={type.bodyMd}>
          <Text style={{ color: colors.onSurfaceVariant }}>Places to discover · </Text>
          <Text style={type.mono}>{visited} / {places.length}</Text>
          <Text style={{ color: colors.onSurfaceVariant }}> visited</Text>
        </Text>
      </View>
      <View style={styles.chips}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Chip label="All" active={!category} onPress={() => setCategory(null)} />
          {CATEGORIES.map((c) => (
            <Chip key={c} label={categoryLabel[c]} active={category === c} onPress={() => setCategory(c)} />
          ))}
        </ScrollView>
      </View>
      <View style={styles.toggleRow}>
        <View style={styles.segment}>
          {(['map', 'list'] as const).map((m) => (
            <Pressable
              key={m}
              accessibilityRole="button"
              accessibilityState={{ selected: mode === m }}
              onPress={() => setMode(m)}
              style={[styles.segBtn, mode === m && styles.segOn]}
            >
              <Text style={[type.labelLg, { color: mode === m ? colors.onPrimary : colors.onSurface }]}>
                {m === 'map' ? 'Map' : 'List'}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={{ flex: 1 }} />
        <Button title={me ? 'Refresh' : 'Near me'} icon="📍" kind="outline" size="sm" onPress={nearMe} busy={locating} />
      </View>

      {shown.length === 0 ? (
        <Empty text="No places here yet. New ones are added every week." />
      ) : mode === 'map' ? (
        <MapView key={category ?? 'all'} style={{ flex: 1 }} initialRegion={region} showsUserLocation={!!me}>
          {shown.map((p) => (
            <Marker
              key={p.id}
              coordinate={{ latitude: p.lat, longitude: p.lng }}
              title={p.name}
              description={`${categoryLabel[p.category]} · Co. ${p.county_name}${p.visited ? ' · ✓ visited' : ''}`}
              pinColor={p.visited ? colors.success : categoryColor[p.category]}
              tracksViewChanges={false}
              onCalloutPress={() => router.push(`/place/${p.id}`)}
            />
          ))}
        </MapView>
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ padding: spacing.page, paddingTop: 0 }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(`/place/${item.id}`)}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceLow }]}
            >
              <View style={[styles.dot, { backgroundColor: item.visited ? colors.success : categoryColor[item.category] }]}>
                {item.visited && <Text style={{ color: colors.white, fontSize: 12 }}>✓</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={type.titleMd} numberOfLines={1}>{item.name}</Text>
                <Text style={[type.bodyMd, { color: colors.onSurfaceVariant }]}>
                  {categoryLabel[item.category]} · Co. {item.county_name}
                </Text>
              </View>
              {me && <Pill tone="neutral" text={formatDistance(distanceM(me.lat, me.lng, item.lat, item.lng))} />}
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

function regionFor(list: Place[]) {
  if (list.length === 0) return IRELAND;
  const lats = list.map((p) => p.lat);
  const lngs = list.map((p) => p.lng);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max((maxLat - minLat) * 1.3, 0.05),
    longitudeDelta: Math.max((maxLng - minLng) * 1.3, 0.05),
  };
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.page, paddingTop: spacing.sm },
  chips: { paddingHorizontal: spacing.page, paddingTop: spacing.md },
  toggleRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.page, gap: spacing.sm },
  segment: { flexDirection: 'row', backgroundColor: colors.surfaceHigh, borderRadius: radius.full, padding: 4 },
  segBtn: { paddingHorizontal: spacing.lg, minHeight: 40, justifyContent: 'center', borderRadius: radius.full },
  segOn: { backgroundColor: colors.primary },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surfaceLowest,
    padding: spacing.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outlineVariant, minHeight: 64,
  },
  dot: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
