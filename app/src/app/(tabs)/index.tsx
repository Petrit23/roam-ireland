import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { router, useFocusEffect } from 'expo-router';
import { Button, Chip, Empty, Loading } from '@/components/ui';
import { fetchPlaces } from '@/lib/api';
import { distanceM, getFix } from '@/lib/location';
import { categoryLabel, colors } from '@/lib/theme';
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

  if (!places) return <Loading />;

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.bar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
          <Chip label="All" active={!category} onPress={() => setCategory(null)} />
          {CATEGORIES.map((c) => (
            <Chip key={c} label={categoryLabel[c]} active={category === c} onPress={() => setCategory(c)} />
          ))}
        </ScrollView>
      </View>
      <View style={styles.toggleRow}>
        <Chip label="Map" active={mode === 'map'} onPress={() => setMode('map')} />
        <Chip label="List" active={mode === 'list'} onPress={() => setMode('list')} />
        <View style={{ flex: 1 }} />
        <Button title={me ? 'Refresh location' : 'Near me'} kind="secondary" onPress={nearMe} busy={locating} />
      </View>

      {shown.length === 0 ? (
        <Empty text="No places here yet. New ones are added every week." />
      ) : mode === 'map' ? (
        <MapView style={{ flex: 1 }} initialRegion={IRELAND} showsUserLocation={!!me}>
          {shown.map((p) => (
            <Marker
              key={p.id}
              coordinate={{ latitude: p.lat, longitude: p.lng }}
              title={p.name}
              description={`${categoryLabel[p.category]} · ${p.county_name}${p.visited ? ' · ✓ visited' : ''}`}
              pinColor={p.visited ? colors.greenLight : colors.amber}
              tracksViewChanges={false}
              onCalloutPress={() => router.push(`/place/${p.id}`)}
            />
          ))}
        </MapView>
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ padding: 12 }}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(`/place/${item.id}`)}
              style={styles.row}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.visited ? '✓ ' : ''}{item.name}</Text>
                <Text style={styles.meta}>
                  {categoryLabel[item.category]} · {item.county_name}
                  {me ? ` · ${formatKm(distanceM(me.lat, me.lng, item.lat, item.lng))}` : ''}
                </Text>
              </View>
              <Text style={{ color: colors.muted, fontSize: 20 }}>›</Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

function formatKm(m: number) {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`;
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: 12, paddingTop: 10 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.line },
  name: { fontSize: 16, fontWeight: '700', color: colors.ink },
  meta: { color: colors.muted, marginTop: 2 },
});
