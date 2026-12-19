import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures } from "react-native-gesture-handler";
import Animated, { type SharedValue, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Icon } from "@/components/roam/Icon";
import { T, type } from "@/components/roam/T";
import { Chip, CircleButton, Panel, PillButton, XpBadge } from "@/components/roam/ui";
import { COUNTY_LABELS, type PlaceCategory } from "@/lib/game";
import { openDirections, useHere } from "@/lib/geo";
import { distanceKm, formatKm, type RoamPlace } from "@/lib/places";
import { tick } from "@/lib/haptics";
import { READABLE_WIDTH } from "@/lib/layout";
import { tempo } from "@/lib/motion";
import { useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

const mapWithCounties = require("../../assets/images/ireland-map.jpg");
const mapPlain = require("../../assets/images/ireland-map-plain.jpg");

const MAP_RATIO = 896 / 1200;
const MIN_ZOOM = 0.85;
const MAX_ZOOM = 9;
/** Pins closer than this on screen (pt) merge into one numbered pin. */
const CLUSTER_PT = 34;
const SETTLE = { dampingRatio: 1, duration: tempo.card };

const filters: { key: "all" | PlaceCategory; label: string; icon?: string }[] = [
  { key: "all", label: "All" },
  { key: "city", label: "Cities & Towns", icon: "location_city" },
  { key: "beach", label: "Beaches", icon: "waves" },
  { key: "mountain", label: "Nature", icon: "forest" },
  { key: "lore", label: "Heritage & Culture", icon: "castle" },
];

type Pin = { id: string; x: number; y: number; places: RoamPlace[] };

export default function ExploreScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const roam = useRoam();
  const here = useHere();
  const params = useLocalSearchParams<{ id?: string; county?: string }>();
  const [filter, setFilter] = useState<"all" | PlaceCategory>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(params.id ?? null);
  const [borders, setBorders] = useState(true);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [zoomLevel, setZoomLevel] = useState(1);

  const tints: Record<PlaceCategory, string> = { city: c.gold, beach: c.sky, mountain: c.primary, animal: c.mint, lore: c.gold };
  const needle = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      roam.places.filter(
        (p) =>
          (filter === "all" || p.category === filter) &&
          (!needle || `${p.title} ${p.subtitle} ${p.county}`.toLowerCase().includes(needle)),
      ),
    [roam.places, filter, needle],
  );
  const nearest = useMemo(() => {
    if (!here || roam.places.length === 0) return null;
    return roam.places.reduce((a, b) =>
      distanceKm(here.lat, here.lng, a.lat, a.lng) <= distanceKm(here.lat, here.lng, b.lat, b.lng) ? a : b,
    );
  }, [here, roam.places]);
  const selected =
    roam.place(selectedId ?? "") ?? nearest ?? roam.places.find((p) => p.county === roam.homeCounty) ?? roam.places[0];
  const away = selected && here ? formatKm(distanceKm(here.lat, here.lng, selected.lat, selected.lng)) : null;

  const stageW = Math.max(0, Math.min(box.w - 46, (box.h - 16) * MAP_RATIO, READABLE_WIDTH));
  const stageH = stageW / MAP_RATIO;

  const scale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const pan = usePanGesture({
    activeOffsetX: [-8, 8],
    activeOffsetY: [-8, 8],
    onUpdate: (e) => {
      "worklet";
      const rx = (stageW / 2) * scale.value;
      const ry = (stageH / 2) * scale.value;
      tx.value = Math.max(-rx, Math.min(rx, tx.value + e.changeX));
      ty.value = Math.max(-ry, Math.min(ry, ty.value + e.changeY));
    },
  });
  const pinch = usePinchGesture({
    onUpdate: (e) => {
      "worklet";
      scale.value = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, scale.value * e.scaleChange));
    },
    onDeactivate: () => {
      "worklet";
      scheduleOnRN(setZoomLevel, scale.value);
    },
  });
  const gesture = useSimultaneousGestures(pan, pinch);
  const stageStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));

  /** Zoom to `next`, keeping the point (x, y) in percent of the map in the middle when given. */
  const zoomTo = (next: number, at?: { x: number; y: number }) => {
    const s = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(next * 100) / 100));
    scale.value = withSpring(s, SETTLE);
    setZoomLevel(s);
    if (at) {
      tx.value = withSpring(-s * ((at.x / 100) * stageW - stageW / 2), SETTLE);
      ty.value = withSpring(-s * ((at.y / 100) * stageH - stageH / 2), SETTLE);
    } else if (s <= 1) {
      tx.value = withSpring(0, SETTLE);
      ty.value = withSpring(0, SETTLE);
    }
  };
  const zoom = (step: number) => zoomTo(scale.value + step * Math.max(1, scale.value));
  const fit = () => {
    if (here && selected) {
      zoomTo(5, nearest ?? selected);
      return;
    }
    zoomTo(1);
  };

  // Opening from Home or Passport ("/explore?county=kerry" or "?id=…") zooms to that spot.
  useEffect(() => {
    if (stageW <= 0) return;
    if (params.id) {
      const p = roam.place(params.id);
      if (p) {
        setSelectedId(p.id);
        zoomTo(5, p);
      }
    } else if (params.county) {
      const inCounty = roam.places.filter((p) => p.countyCode === params.county);
      if (inCounty.length) {
        const mid = {
          x: inCounty.reduce((t, p) => t + p.x, 0) / inCounty.length,
          y: inCounty.reduce((t, p) => t + p.y, 0) / inCounty.length,
        };
        setSelectedId(inCounty[0].id);
        zoomTo(3.5, mid);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id, params.county, stageW, roam.places.length]);

  // Group pins that would overlap at this zoom into one numbered pin.
  const pins = useMemo<Pin[]>(() => {
    if (stageW <= 0) return [];
    const cell = (CLUSTER_PT / (stageW * zoomLevel)) * 100;
    const groups = new Map<string, RoamPlace[]>();
    for (const p of visible) {
      const k = `${Math.floor(p.x / cell)}:${Math.floor(p.y / (cell * MAP_RATIO))}`;
      groups.set(k, [...(groups.get(k) ?? []), p]);
    }
    return [...groups.entries()].map(([k, places]) => ({
      id: places.length === 1 ? places[0].id : k,
      x: places.reduce((t, p) => t + p.x, 0) / places.length,
      y: places.reduce((t, p) => t + p.y, 0) / places.length,
      places,
    }));
  }, [visible, zoomLevel, stageW]);

  const bottom = Platform.OS === "web" ? clearance : Platform.OS === "ios" ? insets.bottom + 64 : 8;
  const done = selected ? roam.completed.includes(selected.id) : false;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top + 8, paddingBottom: bottom }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View className="gap-2">
        <View className="flex-row items-center gap-2 px-4">
          <View className="min-h-[48px] flex-1 flex-row items-center gap-2 rounded-full border border-border bg-card px-4">
            <Icon name="search" size={20} color={c.mutedForeground} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search cities, beaches, villages..."
              placeholderTextColor={c.mutedForeground}
              accessibilityLabel="Search the map"
              returnKeyType="search"
              autoCorrect={false}
              style={[type.body, { flex: 1, minWidth: 0, fontSize: 15, color: c.foreground, paddingVertical: 10, lineHeight: undefined }]}
            />
          </View>
          <CircleButton icon="my_location" label="Fit the whole map" onPress={fit} className="h-[48px] w-[48px]" />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        >
          {filters.map((f) => {
            const on = filter === f.key;
            return (
              <Chip
                key={f.key}
                label={f.label}
                selected={on}
                onPress={() => {
                  tick();
                  setFilter(f.key);
                }}
                icon={
                  f.icon && f.key !== "all" ? (
                    <Icon name={f.icon} size={16} color={on ? c.primaryForeground : tints[f.key]} filled />
                  ) : undefined
                }
              />
            );
          })}
        </ScrollView>
      </View>

      <View
        className="flex-1 overflow-hidden"
        onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        <GestureDetector gesture={gesture}>
          <View style={{ flex: 1 }} collapsable={false}>
            {stageW > 0 ? (
              <Animated.View
                style={[
                  { position: "absolute", left: (box.w - stageW) / 2, top: (box.h - stageH) / 2, width: stageW, height: stageH },
                  stageStyle,
                ]}
              >
                <Image
                  source={borders ? mapWithCounties : mapPlain}
                  style={{ width: stageW, height: stageH, opacity: 0.86 }}
                  contentFit="cover"
                  accessibilityLabel="Illustrated map of the island of Ireland"
                />
                {/* The artwork's sea melts into the ground, so the map has no box around it. */}
                <LinearGradient pointerEvents="none" colors={[c.background, `${c.background}00`]} style={{ position: "absolute", top: 0, left: 0, right: 0, height: 36 }} />
                <LinearGradient pointerEvents="none" colors={[`${c.background}00`, c.background]} style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 36 }} />
                <LinearGradient pointerEvents="none" colors={[c.background, `${c.background}00`]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: 28 }} />
                <LinearGradient pointerEvents="none" colors={[`${c.background}00`, c.background]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: "absolute", top: 0, bottom: 0, right: 0, width: 28 }} />
                {borders
                  ? COUNTY_LABELS.map((l) => (
                      <T
                        key={l.name}
                        v="label"
                        pointerEvents="none"
                        style={{
                          position: "absolute",
                          left: (l.x / 100) * stageW - 45,
                          top: (l.y / 100) * stageH - 8,
                          width: 90,
                          textAlign: "center",
                          fontSize: 11,
                          textShadowColor: c.background,
                          textShadowRadius: 3,
                        }}
                      >
                        {l.name}
                      </T>
                    ))
                  : null}
                {pins.map((pin) => (
                  <MapPin
                    key={pin.id}
                    pin={pin}
                    scale={scale}
                    stageW={stageW}
                    stageH={stageH}
                    selectedId={selected?.id ?? null}
                    completed={roam.completed}
                    tints={tints}
                    onPress={() => {
                      tick();
                      if (pin.places.length === 1) setSelectedId(pin.places[0].id);
                      else zoomTo(Math.min(MAX_ZOOM, zoomLevel * 2.2), pin);
                    }}
                  />
                ))}
              </Animated.View>
            ) : null}
          </View>
        </GestureDetector>

        <View pointerEvents="none" className="absolute left-3 top-3 flex-row items-center gap-1 rounded-full bg-foreground px-3 py-1.5">
          <Icon name="location_on" size={14} color={c.primaryContainer} filled />
          <T v="label" className="text-background">
            {selected ? `Co. ${selected.county}` : "Ireland"}
          </T>
        </View>
        <View className="absolute right-3 top-2 gap-2">
          <CircleButton icon="add" label="Zoom in" onPress={() => zoom(0.5)} />
          <CircleButton icon="remove" label="Zoom out" onPress={() => zoom(-0.35)} />
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel="Show county borders"
            accessibilityState={{ checked: borders }}
            onPress={() => setBorders((b) => !b)}
            className={
              borders
                ? "h-[44px] w-[44px] items-center justify-center rounded-full bg-primary"
                : "h-[44px] w-[44px] items-center justify-center rounded-full border border-border bg-card"
            }
          >
            <Icon name="grid_view" size={20} color={borders ? c.primaryForeground : c.foreground} filled />
          </Pressable>
        </View>
        {visible.length === 0 ? (
          <View pointerEvents="none" className="absolute bottom-3 left-0 right-0 items-center">
            <View className="rounded-full border border-border bg-card px-4 py-2">
              <T v="label" className="text-muted-foreground">
                {roam.places.length === 0 ? (roam.loading ? "Loading places…" : "No places yet") : "Nothing on the map matches that yet"}
              </T>
            </View>
          </View>
        ) : null}
      </View>

      {selected ? (
        <View className="px-4 pt-2">
          <Panel className="flex-row items-center gap-2.5 p-3">
            <View className="h-[44px] w-[44px] items-center justify-center rounded-full" style={{ backgroundColor: done ? c.primary : tints[selected.category] }}>
              <Icon name={done ? "check" : selected.icon} size={22} color={c.primaryForeground} filled />
            </View>
            <View className="flex-1 gap-0.5">
              <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
                <T v="titleMd" style={{ fontFamily: "PlusJakartaSans_600SemiBold" }} numberOfLines={2}>
                  {selected.title}
                </T>
                {done ? null : <XpBadge label={`+${selected.xp} XP`} className="px-2 py-0.5" />}
              </View>
              <T className="text-muted-foreground" numberOfLines={1}>
                {done ? "Checked in · In your passport" : away ? `${selected.categoryLabel} · ${away}` : selected.subtitle}
              </T>
            </View>
            <CircleButton icon="directions" label={`Directions to ${selected.title}`} onPress={() => openDirections(selected.lat, selected.lng, selected.title)} />
            <PillButton size="md" label="Explore" className="px-4" onPress={() => router.push(`/place/${selected.id}`)} />
          </Panel>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

/** One pin, or a numbered pin for a group. Pins sit on the zoomed map but keep their size on screen. */
function MapPin({
  pin,
  scale,
  stageW,
  stageH,
  selectedId,
  completed,
  tints,
  onPress,
}: {
  pin: Pin;
  scale: SharedValue<number>;
  stageW: number;
  stageH: number;
  selectedId: string | null;
  completed: string[];
  tints: Record<PlaceCategory, string>;
  onPress: () => void;
}) {
  const c = useThemeColors();
  const counter = useAnimatedStyle(() => ({ transform: [{ scale: 1 / scale.value }] }));
  const group = pin.places.length > 1;
  const p = pin.places[0];
  const on = !group && p.id === selectedId;
  const done = !group && completed.includes(p.id);
  const tint = group ? c.primary : done ? c.primary : tints[p.category];
  const size = group ? 34 : on ? 40 : 30;
  return (
    <Animated.View
      style={[
        { position: "absolute", left: (pin.x / 100) * stageW - 60, top: (pin.y / 100) * stageH - size / 2, width: 120, alignItems: "center", zIndex: on ? 3 : group ? 2 : 1 },
        counter,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={group ? `${pin.places.length} places here. Zoom in` : `${p.title}. ${p.subtitle}`}
        accessibilityState={{ selected: on }}
        hitSlop={6}
        onPress={onPress}
        style={{ alignItems: "center" }}
      >
        <View
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: on ? 3 : 2,
            borderColor: on ? c.gold : tint,
            backgroundColor: group ? c.primaryContainer : on || done ? tint : c.card,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {group ? (
            <T v="mono" style={{ color: c.primarySoft, fontSize: 12 }}>
              {pin.places.length}
            </T>
          ) : (
            <Icon name={done ? "check" : p.icon} size={on ? 18 : 15} color={on || done ? c.primaryForeground : tint} filled />
          )}
        </View>
        {on ? (
          <View className="mt-0.5 rounded-full border bg-background/90 px-2 py-0.5" style={{ borderColor: c.gold, maxWidth: 120 }}>
            <T v="label" numberOfLines={1} style={{ fontSize: 11, color: c.gold }}>
              {p.title}
            </T>
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}
