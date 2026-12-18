// Explore, per Gavin's Stitch "Explore Map" screen: search + Map/List, category chips with
// counts, map in a rounded card with category pins, selected place card with
// "View challenge" + "Directions".
import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { Alert, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AppHeader } from '@/components/AppHeader';
import { CategoryArt, categoryIcon } from '@/components/CategoryArt';
import { Button, Empty, Loading } from '@/components/ui';
import { fetchPlaces } from '@/lib/api';
import { openDirections } from '@/lib/geo';
import { distanceM, getFix } from '@/lib/location';
import { useProgress } from '@/lib/useProgress';
import { categoryColor, categoryLabel, colors, fonts, formatDistance, radius, spacing, type } from '@/lib/theme';
import type { Category, Place } from '@/lib/types';

const IRELAND = { latitude: 53.4, longitude: -8.0, latitudeDelta: 4.6, longitudeDelta: 4.6 };
const CATEGORIES: Category[] = ['nature', 'history', 'coast', 'culture'];

export default function Explore() {
  const params = useLocalSearchParams<{ category?: string; county?: string }>();
  const progress = useProgress();
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [mode, setMode] = useState<'map' | 'list'>('map');
  const [category, setCategory] = useState<Category | null>(null);
  const [county, setCounty] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [selected, setSelected] = useState<Place | null>(null);
  const [locating, setLocating] = useState(false);
  const mapRef = useRef<MapView>(null);

  // links from Home ("Find coastal spots", "Continue collection")
  useEffect(() => {
    if (params.category) setCategory(params.category as Category);
    if (params.county) setCounty(params.county);
  }, [params.category, params.county]);

  useFocusEffect(
    useCallback(() => {
      fetchPlaces().then(setPlaces).catch((e: Error) => Alert.alert('Could not load places', e.message));
    }, []),
  );

  const base = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (places ?? []).filter((p) => (!county || p.county_code === county) && (!q || p.name.toLowerCase().includes(q)));
  }, [places, county, query]);

  const shown = useMemo(() => {
    const list = base.filter((p) => !category || p.category === category);
    if (!me) return list;
    return list
      .map((p) => ({ p, d: distanceM(me.lat, me.lng, p.lat, p.lng) }))
      .sort((a, b) => a.d - b.d)
      .map((x) => x.p);
  }, [base, category, me]);

  const region = useMemo(() => regionFor(shown), [shown]);

  async function locate() {
    setLocating(true);
    try {
      const fix = await getFix();
      setMe({ lat: fix.lat, lng: fix.lng });
      mapRef.current?.animateToRegion({ latitude: fix.lat, longitude: fix.lng, latitudeDelta: 0.3, longitudeDelta: 0.3 }, 400);
    } catch (e) {
      Alert.alert('Location', (e as Error).message);
    } finally {
      setLocating(false);
    }
  }

  if (!places) return <View style={{ flex: 1 }}><AppHeader xp={progress?.xp ?? null} /><Loading /></View>;

  const countyName = county ? places.find((p) => p.county_code === county)?.county_name : null;
  const count = (c: Category | null) => base.filter((p) => !c || p.category === c).length;

  return (
    <View style={{ flex: 1 }}>
      <AppHeader xp={progress?.xp ?? null} />

      {/* search + map/list */}
      <View style={styles.searchRow}>
        <View style={styles.search}>
          <Ionicons name="search" size={18} color={colors.onSurfaceVariant} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={countyName ? `Search Co. ${countyName}` : 'Search places'}
            placeholderTextColor={colors.outline}
            style={styles.searchInput}
            returnKeyType="search"
            accessibilityLabel="Search places"
          />
          {!!county && (
            <Pressable accessibilityLabel="Clear county filter" onPress={() => setCounty(null)}>
              <Ionicons name="close-circle" size={18} color={colors.onSurfaceVariant} />
            </Pressable>
          )}
        </View>
        <View style={styles.segment}>
          {(['map', 'list'] as const).map((m) => (
            <Pressable
              key={m}
              accessibilityRole="button"
              accessibilityState={{ selected: mode === m }}
              onPress={() => setMode(m)}
              style={[styles.segBtn, mode === m && styles.segOn]}
            >
              <Ionicons name={m === 'map' ? 'map' : 'list'} size={14} color={mode === m ? colors.onPrimary : colors.onSurface} />
              <Text style={[type.labelMd, { color: mode === m ? colors.onPrimary : colors.onSurface }]}>{m === 'map' ? 'Map' : 'List'}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* category chips with counts */}
      <View style={{ paddingLeft: spacing.page, marginBottom: spacing.md }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <CatChip label={`All (${count(null)})`} active={!category} onPress={() => setCategory(null)} />
          {CATEGORIES.map((c) => (
            <CatChip key={c} icon={categoryIcon[c]} label={categoryLabel[c]} active={category === c} onPress={() => setCategory(c)} />
          ))}
        </ScrollView>
      </View>

      {shown.length === 0 ? (
        <Empty text="No places match. Try another filter." />
      ) : mode === 'map' ? (
        <View style={{ flex: 1, paddingHorizontal: spacing.page, paddingBottom: spacing.md }}>
          <View style={styles.mapCard}>
            <MapView
              ref={mapRef}
              key={`${category ?? 'all'}-${county ?? 'all'}`}
              style={{ flex: 1 }}
              initialRegion={region}
              showsUserLocation={!!me}
              onPress={() => setSelected(null)}
            >
              {shown.map((p) => {
                const on = selected?.id === p.id;
                return (
                  <Marker
                    key={on ? `${p.id}-on` : p.id}
                    coordinate={{ latitude: p.lat, longitude: p.lng }}
                    onPress={(e) => { e.stopPropagation(); setSelected(p); }}
                    tracksViewChanges={false}
                    anchor={{ x: 0.5, y: 0.5 }}
                    zIndex={on ? 10 : 1}
                  >
                    <View style={[styles.pin, { backgroundColor: p.visited ? colors.success : categoryColor[p.category] }, on && styles.pinOn]}>
                      <Ionicons name={p.visited ? 'checkmark' : categoryIcon[p.category]} size={on ? 16 : 13} color={colors.white} />
                    </View>
                  </Marker>
                );
              })}
            </MapView>
            <Pressable accessibilityRole="button" accessibilityLabel="Show my location" onPress={locate} style={styles.locate}>
              <Ionicons name={locating ? 'hourglass-outline' : 'locate'} size={22} color={colors.primary} />
            </Pressable>
          </View>
          {selected && <PlaceCard place={selected} me={me} />}
        </View>
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ paddingHorizontal: spacing.page, paddingBottom: spacing.xl }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          renderItem={({ item }) => <PlaceCard place={item} me={me} compact />}
        />
      )}
    </View>
  );
}

function CatChip({ label, icon, active, onPress }: {
  label: string; icon?: ComponentProps<typeof Ionicons>['name']; active: boolean; onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.chip, active && { backgroundColor: colors.primary, borderColor: colors.primary }]}
    >
      {icon && <Ionicons name={icon} size={14} color={active ? colors.onPrimary : colors.onSurfaceVariant} />}
      <Text style={[type.labelLg, { color: active ? colors.onPrimary : colors.onSurface }]}>{label}</Text>
    </Pressable>
  );
}

function PlaceCard({ place, me, compact }: { place: Place; me: { lat: number; lng: number } | null; compact?: boolean }) {
  const dist = me ? formatDistance(distanceM(me.lat, me.lng, place.lat, place.lng)) : null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/place/${place.id}`)}
      style={[styles.placeCard, !compact && { marginTop: spacing.md }]}
    >
      <View style={styles.placeRow}>
        <CategoryArt category={place.category} imageUrl={place.image_url} style={styles.thumb} iconSize={26} />
        <View style={{ flex: 1 }}>
          <View style={styles.placeMeta}>
            <Text style={[type.labelMd, { color: categoryColor[place.category] }]}>
              {categoryLabel[place.category]}{place.visited ? ' · ✓ Visited' : ''}
            </Text>
            <Text style={[type.mono, { color: colors.secondary }]}>+100 XP</Text>
          </View>
          <Text style={type.titleLg} numberOfLines={1}>{place.name}</Text>
          <Text style={[type.bodyMd, { color: colors.onSurfaceVariant }]}>Co. {place.county_name}{dist ? ` · ${dist}` : ''}</Text>
        </View>
      </View>
      {!compact && (
        <View style={styles.cardBtns}>
          <View style={{ flex: 1.4 }}><Button title="View challenge" size="sm" onPress={() => router.push(`/place/${place.id}`)} /></View>
          <View style={{ flex: 1 }}><Button title="Directions" size="sm" kind="outline" onPress={() => openDirections(place.lat, place.lng, place.name)} /></View>
        </View>
      )}
    </Pressable>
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
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.page, marginBottom: spacing.md },
  search: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44, paddingHorizontal: spacing.md,
    borderRadius: radius.full, borderWidth: 1, borderColor: colors.outlineVariant, backgroundColor: colors.surfaceLowest,
  },
  searchInput: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.onSurface, paddingVertical: 8 },
  segment: { flexDirection: 'row', backgroundColor: colors.surfaceHigh, borderRadius: radius.full, padding: 3 },
  segBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.md, minHeight: 38, borderRadius: radius.full },
  segOn: { backgroundColor: colors.primary },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 38, paddingHorizontal: spacing.md, borderRadius: radius.full,
    borderWidth: 1, borderColor: colors.outlineVariant, backgroundColor: colors.surfaceLowest, marginRight: spacing.sm,
  },
  mapCard: { flex: 1, borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: colors.outlineVariant },
  locate: {
    position: 'absolute', right: spacing.md, bottom: spacing.md, width: 46, height: 46, borderRadius: 23,
    backgroundColor: colors.surfaceLowest, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.outlineVariant,
  },
  pin: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.white },
  pinOn: { width: 36, height: 36, borderRadius: 18, borderColor: colors.secondaryContainer, borderWidth: 3 },
  placeCard: { backgroundColor: colors.surfaceLowest, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.outlineVariant, padding: spacing.md },
  placeRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  placeMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  thumb: { width: 72, height: 72, borderRadius: radius.md },
  cardBtns: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
});
