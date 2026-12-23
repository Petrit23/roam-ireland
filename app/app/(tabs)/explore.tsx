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
import { Pulse } from "@/components/roam/motion";
import { T, type } from "@/components/roam/T";
import { Chip, CircleButton, Panel, PillButton, XpBadge } from "@/components/roam/ui";
import { COUNTY_LABELS, MAP_RATIO, type PlaceCategory, REGION_ZOOM } from "@/lib/game";
import { openDirections } from "@/lib/geo";
import { tick } from "@/lib/haptics";
import { READABLE_WIDTH } from "@/lib/layout";
import { tempo, useReduceMotion } from "@/lib/motion";
import type { RoamPlace } from "@/lib/places";
import { useScreenReady } from "@/lib/ready";
import { useRoam } from "@/lib/store";
import { palette, useAppColorScheme, useThemeColors } from "@/lib/theme";

const mapWithCounties = require("../../assets/images/ireland-map.jpg");
const mapPlain = require("../../assets/images/ireland-map-plain.jpg");
// The same artwork with a daylight sea, for Light mode.
const mapWithCountiesLight = require("../../assets/images/ireland-map-light.jpg");
const mapPlainLight = require("../../assets/images/ireland-map-plain-light.jpg");

const MIN_ZOOM = 0.85;
// The real places sit close together, so the map zooms in much further than the artwork alone would need.
const MAX_ZOOM = 9;
/** Pins closer than this on screen (pt) merge into one numbered pin. */
const CLUSTER_PT = 34;
const SETTLE = { dampingRatio: 1, duration: tempo.card };
// Arriving from Home's close-up: the map starts as close in as Home showed it and eases in to this zoom, where pins stand apart.
const ARRIVE_ZOOM = 5;
/** How close the map goes for a county searched from its stamp. */
const COUNTY_ZOOM = 3.5;
const ARRIVE = { dampingRatio: 1, duration: tempo.screen };

const filters: { key: "all" | PlaceCategory; label: string; icon?: string }[] = [
  { key: "all", label: "All" },
  { key: "city", label: "Cities & Towns", icon: "location_city" },
  { key: "beach", label: "Beaches", icon: "waves" },
  { key: "mountain", label: "Nature", icon: "forest" },
  { key: "lore", label: "Heritage & Culture", icon: "castle" },
];

type Pin = { id: string; x: number; y: number; places: RoamPlace[] };

export default function ExploreScreen() {
  useScreenReady();
  const c = useThemeColors();
  const light = useAppColorScheme() === "light";
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const roam = useRoam();
  const [filter, setFilter] = useState<"all" | PlaceCategory>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [borders, setBorders] = useState(true);
  const [hideDone, setHideDone] = useState(false);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [zoomLevel, setZoomLevel] = useState(1);

  const { q, place, at } = useLocalSearchParams<{ q?: string; place?: string; at?: string }>();

  const tints: Record<PlaceCategory, string> = { city: c.gold, beach: c.sky, mountain: c.primary, animal: c.mint, lore: c.gold };
  // The list comes nearest first, so with nothing picked the card shows the closest place still to visit.
  const selected = roam.place(selectedId ?? "") ?? roam.places.find((p) => !roam.completed.includes(p.id)) ?? roam.places[0];
  const needle = query.trim().toLowerCase();
  const doneCount = roam.places.filter((p) => roam.completed.includes(p.id)).length;
  const visible = useMemo(
    () =>
      roam.places.filter(
        (p) =>
          !(hideDone && roam.completed.includes(p.id)) &&
          (filter === "all" || p.category === filter) &&
          (!needle || `${p.title} ${p.subtitle} ${p.county}`.toLowerCase().includes(needle)),
      ),
    [roam.places, roam.completed, hideDone, filter, needle],
  );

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
      // Far enough to bring any corner of the island to the middle.
      const reachX = Math.max(120, stageW / 2) * scale.value;
      const reachY = Math.max(120, stageH / 2) * scale.value;
      tx.value = Math.max(-reachX, Math.min(reachX, tx.value + e.changeX));
      ty.value = Math.max(-reachY, Math.min(reachY, ty.value + e.changeY));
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

  // Home's map opens this one on the same spot: it starts as close in as Home showed it, centred on the place,
  // then eases back so the country around it comes into view. `at` changes with every tap, so a second tap on
  // the same place runs it again.
  const still = useReduceMotion();
  const laidOut = stageW > 0 && roam.places.length > 0;
  useEffect(() => {
    const hit = roam.place(place ?? "");
    if (!hit || !laidOut) return;
    setQuery("");
    setFilter("all");
    setHideDone(false);
    setSelectedId(hit.id);
    setZoomLevel(ARRIVE_ZOOM);
    const dx = (hit.x / 100 - 0.5) * stageW;
    const dy = (hit.y / 100 - 0.5) * stageH;
    const from = Math.min(MAX_ZOOM, (REGION_ZOOM * box.w) / stageW);
    if (still) {
      scale.value = ARRIVE_ZOOM;
      tx.value = -ARRIVE_ZOOM * dx;
      ty.value = -ARRIVE_ZOOM * dy;
      return;
    }
    scale.value = from;
    tx.value = -from * dx;
    ty.value = -from * dy;
    scale.value = withSpring(ARRIVE_ZOOM, ARRIVE);
    tx.value = withSpring(-ARRIVE_ZOOM * dx, ARRIVE);
    ty.value = withSpring(-ARRIVE_ZOOM * dy, ARRIVE);
    // Only a new arrival or the first layout moves the map; a later resize (the keyboard) must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place, at, laidOut]);

  /** Zoom to `next`, bringing the spot (in percent of the map) to the middle when one is given. */
  const zoomTo = (next: number, spot?: { x: number; y: number }) => {
    const z = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(next * 100) / 100));
    // Staying on the same middle point means the offsets grow with the zoom.
    const grow = z / scale.value;
    const x = spot ? -z * (spot.x / 100 - 0.5) * stageW : z <= 1 ? 0 : tx.value * grow;
    const y = spot ? -z * (spot.y / 100 - 0.5) * stageH : z <= 1 ? 0 : ty.value * grow;
    setZoomLevel(z);
    scale.value = withSpring(z, SETTLE);
    tx.value = withSpring(x, SETTLE);
    ty.value = withSpring(y, SETTLE);
  };
  const zoom = (step: number) => zoomTo(scale.value + step * Math.max(1, scale.value));
  const fit = () => zoomTo(1);

  // A locked stamp's "Show on map" arrives with its county: search for it and go to its places.
  useEffect(() => {
    if (!q || !laidOut) return;
    setQuery(q);
    setFilter("all");
    setHideDone(false);
    const there = roam.places.filter((p) => p.county === q);
    if (!there.length) return;
    setSelectedId(there[0].id);
    const middle = (pick: (p: RoamPlace) => number) => there.reduce((sum, p) => sum + pick(p), 0) / there.length;
    zoomTo(COUNTY_ZOOM, { x: middle((p) => p.x), y: middle((p) => p.y) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, laidOut]);

  // Pins that would overlap at this zoom share one numbered pin.
  const pins = useMemo<Pin[]>(() => {
    if (stageW <= 0) return [];
    const cell = (CLUSTER_PT / (stageW * zoomLevel)) * 100;
    const groups = new Map<string, RoamPlace[]>();
    for (const p of visible) {
      const k = `${Math.floor(p.x / cell)}:${Math.floor(p.y / (cell * MAP_RATIO))}`;
      const group = groups.get(k);
      if (group) group.push(p);
      else groups.set(k, [p]);
    }
    return [...groups.entries()].map(([k, places]) => ({
      id: places.length === 1 ? places[0].id : k,
      x: places.reduce((sum, p) => sum + p.x, 0) / places.length,
      y: places.reduce((sum, p) => sum + p.y, 0) / places.length,
      places,
    }));
  }, [visible, zoomLevel, stageW]);

  const selectedDone = !!selected && roam.completed.includes(selected.id);
  const bottom = Platform.OS === "web" ? clearance : Platform.OS === "ios" ? insets.bottom + 64 : 8;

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
          <Chip
            label={hideDone ? `Completed hidden (${doneCount})` : "Hide completed"}
            selected={hideDone}
            onPress={() => {
              tick();
              const next = !hideDone;
              setHideDone(next);
              // The card below follows the map: if its place is about to go, fall back to the nearest one that stays.
              if (next && selectedDone) setSelectedId(null);
            }}
            icon={<Icon name="check" size={16} color={hideDone ? c.primaryForeground : c.gold} />}
          />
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
                  source={light ? (borders ? mapWithCountiesLight : mapPlainLight) : borders ? mapWithCounties : mapPlain}
                  style={{ width: stageW, height: stageH, opacity: light ? 1 : 0.86 }}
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
                          // The land is the same deep green in both looks, so county names keep their light ink on it.
                          textShadowColor: palette.dark.background,
                          textShadowRadius: 3,
                          color: roam.stamped.includes(l.name) ? palette.dark.primarySoft : palette.dark.foreground,
                          opacity: roam.stamped.includes(l.name) ? 1 : 0.8,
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
                      // Places on the very same spot never come apart, so at full zoom a tap picks the first.
                      else if (zoomLevel >= MAX_ZOOM) setSelectedId(pin.places[0].id);
                      else zoomTo(zoomLevel * 2.2, pin);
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
                {roam.places.length === 0
                  ? roam.loading
                    ? "Loading places…"
                    : roam.error
                      ? "Couldn't load places. Check your connection"
                      : "No places yet"
                  : hideDone && !needle && filter === "all"
                    ? "You've completed every place on the map"
                    : "Nothing on the map matches that yet"}
              </T>
            </View>
          </View>
        ) : null}
      </View>

      {selected ? (
        <View className="px-4 pt-2">
          <Panel className="flex-row items-center gap-2.5 p-3">
            <View className="h-[44px] w-[44px] items-center justify-center rounded-full bg-primary">
              <Icon name={selectedDone ? "check" : selected.icon} size={22} color={c.primaryForeground} filled />
            </View>
            <View className="flex-1 gap-0.5">
              <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
                <T v="titleMd" numberOfLines={2} style={{ fontFamily: "PlusJakartaSans_600SemiBold" }}>{selected.title}</T>
                {selectedDone ? null : <XpBadge label={`+${selected.xp} XP`} className="px-2 py-0.5" />}
              </View>
              <T numberOfLines={1} className="text-muted-foreground">
                {selectedDone ? "Checked in · In your passport" : selected.distance ? `${selected.categoryLabel} · ${selected.distance}` : selected.subtitle}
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
        {on ? <Pulse size={size} color={c.gold} /> : null}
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
