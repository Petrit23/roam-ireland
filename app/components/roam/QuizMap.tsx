import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from "react-native-gesture-handler";
import Animated, { type SharedValue, cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { T } from "@/components/roam/T";
import { CircleButton } from "@/components/roam/ui";
import { type NameSpot, QUIZ_NAMES } from "@/lib/countyNames";
import { MAP_RATIO, QUIZ_START, type QuizStop } from "@/lib/game";
import { impact } from "@/lib/haptics";
import { useReduceMotion } from "@/lib/motion";
import { flap, wingbeats } from "@/lib/sound";
import { palette, useAppColorScheme, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

// The Explore map without its own county lines or its roads: both are decoration that does not follow how a tap
// is judged, and would be mistaken for the borders drawn over it.
const art = {
  dark: require("../../assets/images/ireland-map-quiz.jpg"),
  light: require("../../assets/images/ireland-map-quiz-light.jpg"),
};
// County lines drawn from how a tap is judged, so the county a tap lands in is the county it counts for.
const borders = require("../../assets/images/county-borders.png");
const standing = require("../../assets/images/bua-trail.png");
// Asleep on his rock, for the evening after the quiz.
const asleep = require("../../assets/images/bua-rest.png");
// Drawn flying to the left; mirrored when he heads east.
const flying = require("../../assets/images/finn-fly.png");

/** How many screen widths wide the artwork is laid out, so it stays sharp when zoomed in. */
const ART_SCALE = 1.9;
/** The widest the artwork is laid out, so a tablet does not blow it up past its detail. */
const MAX_ART_WIDTH = 1300;
const STAND = { width: 62, height: 60 };
const REST = { width: 70, height: 84 };
const WING = 72;
const LABEL_WIDTH = 140;
const EDGE = 40;
/** The island within the artwork, with a little sea around it, in percent: what the whole-island view fits in. */
const ISLAND = { x: 51, y: 49, w: 88, h: 84 };
/** How far in the map zooms, as a multiple of the whole-island view, and the step of the zoom buttons. */
export const QUIZ_MAX_ZOOM = 4;
const ZOOM_STEP = 1.6;
/** How large Bua, the pins and the dots are drawn, whatever the zoom. */
const MARK = 0.72;
const NAME_WIDTH = 96;
/** The size a county name is laid out at, before it is scaled to the zoom. */
const NAME_SIZE = 10;
/** Each county's name, where it fits inside the county's own border. */
const COUNTIES = Object.entries(QUIZ_NAMES).map(([name, spot]) => ({ name, spot }));
const SETTLE = { dampingRatio: 1, duration: 380 };
/** How strong the evening is at the top, the middle and the bottom of the screen, as hex alpha. */
const DUSK = { dark: ["B3", "66", "40"], light: ["73", "40", "4D"] };

/** A pin the player dropped, in percent of the artwork. */
export type MapPin = { x: number; y: number; hit: boolean };

/**
 * The quiz's map, filling whatever it is laid over: the whole island between `region.top` and `region.bottom`,
 * with every county's border and name, the answered ones in green or red, and Bua on the stop `at`, or out at sea when `at` is -1. When `at` changes he
 * takes off with a flurry of wingbeats, glides and flies an arc to the new county.
 *
 * The map can be pinched, dragged and zoomed with its two buttons, and goes back to the whole island whenever
 * `round`, `at` or the pin changes, so a flight is always seen. With `onPin` a tap reports where it fell, in
 * percent of the artwork; `pin` draws that pin and, for a miss, a dotted line to the county Bua has flown to.
 * With `resting` the day is over: evening falls over the map and Bua sleeps on his rock out at sea (give `at` -1).
 * Under Reduce Motion everything is simply there.
 */
export function QuizMap({
  stops,
  at,
  region,
  round = 0,
  pin,
  onPin,
  resting = false,
}: {
  stops: QuizStop[];
  at: number;
  region: { top: number; bottom: number };
  round?: number;
  pin?: MapPin | null;
  onPin?: (x: number, y: number) => void;
  resting?: boolean;
}) {
  const scheme = useAppColorScheme();
  const c = useThemeColors();
  const still = useReduceMotion();
  const [box, setBox] = useState({ w: 0, h: 0 });

  const artW = Math.min(box.w * ART_SCALE, MAX_ART_WIDTH);
  const artH = artW / MAP_RATIO;
  const stop = at >= 0 ? stops[Math.min(stops.length - 1, at)] : null;
  const here = stop ?? QUIZ_START;

  // The whole-island view: the island's middle in the middle of the region, as large as fits.
  const regionH = Math.max(120, region.bottom - region.top);
  const midX = box.w / 2;
  const midY = (region.top + region.bottom) / 2;
  const islandW = (artW * ISLAND.w) / 100;
  const islandH = (artH * ISLAND.h) / 100;
  const base = box.w > 0 ? Math.min(1, (box.w - 12) / islandW, regionH / islandH) : 1;
  const cx = (ISLAND.x / 100) * artW;
  const cy = (ISLAND.y / 100) * artH;
  const viewW = box.w;

  // The player's own view: how far in, and how far the island's middle is moved from the region's middle.
  const z = useSharedValue(1);
  const ox = useSharedValue(0);
  const oy = useSharedValue(0);
  // Where that view is heading while it settles, so two quick presses of a zoom button add up.
  const goal = useSharedValue({ z: 1, x: 0, y: 0 });
  // One flight: from (fx, fy) to (tx, ty), in percent of the artwork, as `t` runs 0 to 1.
  const fx = useSharedValue(here.x);
  const fy = useSharedValue(here.y);
  const tx = useSharedValue(here.x);
  const ty = useSharedValue(here.y);
  const t = useSharedValue(1);
  const ring = useSharedValue(0);
  // How long this flight lasts, and when each wingbeat falls in it (start and length, in ms), as the sound has them.
  const span = useSharedValue(0);
  const beats = useSharedValue<number[]>([]);
  const drop = useSharedValue(1);
  const first = useRef(true);
  const breath = useSharedValue(0);

  const pinKey = pin ? `${pin.x},${pin.y}` : "";

  // A new question, an answer or a flight brings the whole island back, so nothing happens out of sight.
  useEffect(() => {
    goal.value = { z: 1, x: 0, y: 0 };
    if (still) {
      z.value = 1;
      ox.value = 0;
      oy.value = 0;
      return;
    }
    z.value = withSpring(1, SETTLE);
    ox.value = withSpring(0, SETTLE);
    oy.value = withSpring(0, SETTLE);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, at, pinKey, still]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // A new flight starts from wherever he is now, even in mid-air.
    const p = t.value;
    const from = { x: fx.value + (tx.value - fx.value) * p, y: fy.value + (ty.value - fy.value) * p };
    fx.value = from.x;
    fy.value = from.y;
    tx.value = here.x;
    ty.value = here.y;
    const distance = Math.hypot(((here.x - from.x) / 100) * MAP_RATIO, (here.y - from.y) / 100);
    // Going home to sleep is not watched: the results are on screen by then.
    if (still || distance === 0 || resting) {
      t.value = 1;
      return;
    }
    // Longer hops take longer, within reason.
    const duration = Math.round(Math.max(900, Math.min(1700, 750 + distance * 1700)));
    span.value = duration;
    beats.value = wingbeats(duration / 1000).flatMap((b) => [b.at * 1000, b.length * 1000]);
    t.value = 0;
    ring.value = 0;
    t.value = withTiming(1, { duration, easing: Easing.inOut(Easing.cubic) }, (finished) => {
      if (finished) scheduleOnRN(impact);
    });
    ring.value = withDelay(duration, withTiming(1, { duration: 560, easing: Easing.out(Easing.cubic) }));
    flap(duration);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, here.x, here.y, still, resting]);

  // Asleep, he breathes slowly.
  useEffect(() => {
    if (!resting || still) {
      cancelAnimation(breath);
      breath.value = 0;
      return;
    }
    breath.value = withRepeat(withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(breath);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resting, still]);

  // A new pin comes down onto the map.
  useEffect(() => {
    if (!pinKey || still) {
      drop.value = 1;
      return;
    }
    drop.value = 0;
    drop.value = withSpring(1, { dampingRatio: 0.6, duration: 380 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinKey, still]);

  const pan = usePanGesture({
    activeOffsetX: [-8, 8],
    activeOffsetY: [-8, 8],
    onUpdate: (e) => {
      "worklet";
      // The island can be dragged until its far edge reaches the view's, and a little beyond.
      const slack = z.value > 1.02 ? 40 : 0;
      const rx = Math.max(0, (islandW * base * z.value - viewW) / 2) + slack;
      const ry = Math.max(0, (islandH * base * z.value - regionH) / 2) + slack;
      ox.value = Math.max(-rx, Math.min(rx, ox.value + e.changeX));
      oy.value = Math.max(-ry, Math.min(ry, oy.value + e.changeY));
      goal.value = { z: z.value, x: ox.value, y: oy.value };
    },
  });
  const pinch = usePinchGesture({
    onUpdate: (e) => {
      "worklet";
      const next = Math.max(1, Math.min(QUIZ_MAX_ZOOM, z.value * e.scaleChange));
      const k = next / z.value;
      // The land under the fingers stays under them.
      const dx = e.focalX - midX;
      const dy = e.focalY - midY;
      const slack = next > 1.02 ? 40 : 0;
      const rx = Math.max(0, (islandW * base * next - viewW) / 2) + slack;
      const ry = Math.max(0, (islandH * base * next - regionH) / 2) + slack;
      ox.value = Math.max(-rx, Math.min(rx, dx - (dx - ox.value) * k));
      oy.value = Math.max(-ry, Math.min(ry, dy - (dy - oy.value) * k));
      z.value = next;
      goal.value = { z: next, x: ox.value, y: oy.value };
    },
  });
  const dropAt = (x: number, y: number) => onPin?.(x, y);
  const tap = useTapGesture({
    maxDistance: 10,
    onActivate: (e) => {
      "worklet";
      if (artW === 0) return;
      const s = base * z.value;
      const x = ((cx + (e.x - midX - ox.value) / s) / artW) * 100;
      const y = ((cy + (e.y - midY - oy.value) / s) / artH) * 100;
      scheduleOnRN(dropAt, Math.max(0, Math.min(100, x)), Math.max(0, Math.min(100, y)));
    },
  });
  const gesture = useSimultaneousGestures(pan, pinch, tap);

  // The buttons zoom about the middle of the view.
  const zoom = (factor: number) => {
    const now = goal.value;
    const next = Math.max(1, Math.min(QUIZ_MAX_ZOOM, now.z * factor));
    const k = next / now.z;
    const slack = next > 1.02 ? 40 : 0;
    const rx = Math.max(0, (islandW * base * next - viewW) / 2) + slack;
    const ry = Math.max(0, (islandH * base * next - regionH) / 2) + slack;
    const x = Math.max(-rx, Math.min(rx, now.x * k));
    const y = Math.max(-ry, Math.min(ry, now.y * k));
    goal.value = { z: next, x, y };
    if (still) {
      z.value = next;
      ox.value = x;
      oy.value = y;
      return;
    }
    z.value = withSpring(next, SETTLE);
    ox.value = withSpring(x, SETTLE);
    oy.value = withSpring(y, SETTLE);
  };

  // Scaled about the artwork's middle, then moved so the island's middle sits where the player has put it.
  const cameraStyle = useAnimatedStyle(() => {
    const s = base * z.value;
    return {
      transform: [{ translateX: midX + ox.value - artW / 2 - (cx - artW / 2) * s }, { translateY: midY + oy.value - artH / 2 - (cy - artH / 2) * s }, { scale: s }],
    };
  });
  // Marks keep their size on screen while the land grows and shrinks under them.
  const markStyle = useAnimatedStyle(() => ({ transform: [{ scale: MARK / (base * z.value) }] }));
  const buaStyle = useAnimatedStyle(() => {
    const p = t.value;
    const far = Math.hypot(((tx.value - fx.value) / 100) * artW, ((ty.value - fy.value) / 100) * artH);
    const lift = Math.min(70, 16 + far * 0.2);
    return {
      transform: [
        { translateX: ((fx.value + (tx.value - fx.value) * p) / 100) * artW },
        { translateY: ((fy.value + (ty.value - fy.value) * p) / 100) * artH - Math.sin(Math.PI * p) * lift },
        { scale: MARK / (base * z.value) },
      ],
    };
  });
  // In the air for the middle of the flight, on his feet at both ends.
  const standStyle = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, t.value * 8, (1 - t.value) * 8) }));
  const flyStyle = useAnimatedStyle(() => {
    // His wings beat in time with the sound, and are held still through the glide. The flight eases in and out, so
    // the clock is read back from how far along he is.
    const p = t.value;
    const clock = (p < 0.5 ? Math.cbrt(p / 4) : 1 - Math.cbrt(2 * (1 - p)) / 2) * span.value;
    let beat = 0;
    for (let i = 0; i < beats.value.length; i += 2) {
      const into = (clock - beats.value[i]) / beats.value[i + 1];
      if (into >= 0 && into <= 1) beat = Math.sin(Math.PI * into);
    }
    return {
      opacity: Math.min(1, t.value * 8, (1 - t.value) * 8),
      transform: [{ scaleX: tx.value > fx.value ? -1 : 1 }, { scale: 0.95 + 0.2 * Math.sin(Math.PI * t.value) }, { scaleY: 1 - 0.14 * beat }],
    };
  });
  const breathStyle = useAnimatedStyle(() => ({ transform: [{ translateY: REST.height / 2 }, { scaleY: 1 + breath.value * 0.035 }, { translateY: -REST.height / 2 }] }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: ring.value === 0 ? 0 : 0.7 * (1 - ring.value),
    transform: [{ scale: 0.6 + ring.value * 1.6 }],
  }));
  // The county's name is put away while he is in the air.
  const labelStyle = useAnimatedStyle(() => ({ opacity: Math.max(0, (t.value - 0.9) * 10), transform: [{ scale: MARK / (base * z.value) }] }));
  const pinStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, drop.value * 2), transform: [{ translateY: (1 - drop.value) * -36 }] }));
  // Zoomed in, the land runs under the top bar, which gets a shade to stay readable.
  const shadeStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, (z.value - 1) * 2) }));

  const clear0 = `${c.background}00`;
  const px = (s: { x: number; y: number }) => ({ x: (s.x / 100) * artW, y: (s.y / 100) * artH });
  const target = px(here);
  const pinAt = pin ? px(pin) : null;
  // A miss is joined to the right county by a dotted line.
  const trail: { x: number; y: number }[] = [];
  if (pin && pinAt && !pin.hit && stop) {
    const steps = Math.floor((Math.hypot(target.x - pinAt.x, target.y - pinAt.y) * base) / 9);
    for (let i = 1; i < steps; i++) trail.push({ x: pinAt.x + ((target.x - pinAt.x) * i) / steps, y: pinAt.y + ((target.y - pinAt.y) * i) / steps });
  }

  return (
    <View
      onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, overflow: "hidden", backgroundColor: c.background }}
    >
      <GestureDetector gesture={gesture}>
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={
            onPin ? "Map of Ireland. Tap a county to drop your pin." : resting ? "Map of Ireland at dusk. Bua is asleep on his rock out at sea." : stop ? `Map of Ireland. Bua is in Co. ${stop.county}.` : "Map of Ireland. Bua is waiting out at sea."
          }
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
        >
          {box.w > 0 ? (
            <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: artW, height: artH }, cameraStyle]}>
              <Image source={art[scheme]} style={{ position: "absolute", top: 0, left: 0, width: artW, height: artH }} contentFit="fill" accessible={false} />
              {/* The artwork's sea melts into the page on every side. */}
              <LinearGradient colors={[c.background, clear0]} style={{ position: "absolute", top: 0, left: 0, right: 0, height: EDGE }} />
              <LinearGradient colors={[clear0, c.background]} style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: EDGE }} />
              <LinearGradient colors={[c.background, clear0]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: EDGE }} />
              <LinearGradient colors={[clear0, c.background]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: "absolute", top: 0, bottom: 0, right: 0, width: EDGE }} />
              <Image source={borders} style={{ position: "absolute", top: 0, left: 0, width: artW, height: artH }} contentFit="fill" accessible={false} />
              {COUNTIES.map((county) => {
                // An answered county's name takes the colour of its answer; the land is the same green in both looks.
                const state = stops.find((s) => s.county === county.name)?.state;
                const answered = state === "right" || state === "wrong";
                // Bua's own label names the county he is standing on.
                if (stop && county.name === stop.county) return null;
                return <CountyName key={county.name} name={county.name} spot={county.spot} state={answered ? state : undefined} artW={artW} artH={artH} base={base} z={z} />;
              })}
              {trail.map((p, i) => (
                <Animated.View key={i} style={[{ position: "absolute", left: p.x - 2.5, top: p.y - 2.5, width: 5, height: 5 }, markStyle]}>
                  <View style={{ width: 5, height: 5 }} className="rounded-full bg-gold" />
                </Animated.View>
              ))}
              {pin && pinAt ? (
                <Animated.View style={[{ position: "absolute", left: pinAt.x - 11, top: pinAt.y - 11, width: 22, height: 22 }, markStyle]}>
                  <Animated.View style={[{ width: 22, height: 22 }, pinStyle]}>
                    <View style={{ width: 22, height: 22 }} className={cn("items-center justify-center rounded-full border-2 border-background", pin.hit ? "bg-primary" : "bg-destructive")}>
                      <View style={{ width: 6, height: 6 }} className="rounded-full bg-background" />
                    </View>
                  </Animated.View>
                </Animated.View>
              ) : null}
              {stop ? (
                <Animated.View style={[{ position: "absolute", left: target.x, top: target.y, width: 0, height: 0 }, labelStyle]}>
                  <View style={{ position: "absolute", left: -LABEL_WIDTH / 2, top: 12, width: LABEL_WIDTH, alignItems: "center" }}>
                    <View className={cn("rounded-full border bg-card/95 px-3 py-1", stop.state === "wrong" ? "border-destructive/60" : stop.state === "right" ? "border-primary/60" : "border-gold/50")}>
                      <T v="label" numberOfLines={1}>
                        Co. {stop.county}
                      </T>
                    </View>
                  </View>
                </Animated.View>
              ) : null}
              <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: 0, height: 0 }, buaStyle]}>
                <Animated.View style={[{ position: "absolute", left: -22, top: -22, width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: c.gold }, ringStyle]} />
                {resting ? (
                  <Animated.View style={[{ position: "absolute", left: -REST.width / 2, top: -REST.height + 14, width: REST.width, height: REST.height }, standStyle]}>
                    <Animated.View style={[REST, breathStyle]}>
                      <Image source={asleep} style={REST} contentFit="contain" accessible={false} />
                    </Animated.View>
                  </Animated.View>
                ) : (
                  <Animated.View style={[{ position: "absolute", left: -STAND.width / 2, top: -STAND.height + 6, width: STAND.width, height: STAND.height }, standStyle]}>
                    <View style={{ position: "absolute", left: STAND.width / 2 - 18, bottom: 0, width: 36, height: 11 }} className="rounded-full bg-gold/45" />
                    <Image source={standing} style={STAND} contentFit="contain" accessible={false} />
                  </Animated.View>
                )}
                <Animated.View style={[{ position: "absolute", left: -WING / 2, top: -WING + 12, width: WING, height: WING }, flyStyle]}>
                  <Image source={flying} style={{ width: WING, height: WING }} contentFit="contain" accessible={false} />
                </Animated.View>
              </Animated.View>
            </Animated.View>
          ) : null}
        </View>
      </GestureDetector>
      {resting ? (
        // Evening: the sky deepens from the top and the last light glows low down.
        <LinearGradient
          pointerEvents="none"
          colors={[`${c.dusk}${DUSK[scheme][0]}`, `${c.dusk}${DUSK[scheme][1]}`, `${c.duskGlow}${DUSK[scheme][2]}`]}
          locations={[0, 0.55, 1]}
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
        />
      ) : null}
      <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0, right: 0, height: region.top + 24 }, shadeStyle]}>
        <LinearGradient colors={[c.background, `${c.background}B3`, clear0]} style={{ flex: 1 }} />
      </Animated.View>
      <View style={{ position: "absolute", right: 12, top: region.bottom - 100, gap: 8 }}>
        <CircleButton icon="add" label="Zoom in" onPress={() => zoom(ZOOM_STEP)} />
        <CircleButton icon="remove" label="Zoom out" onPress={() => zoom(1 / ZOOM_STEP)} />
      </View>
    </View>
  );
}

/**
 * One county's name on the quiz map: small on the whole island, growing to a comfortable size as the map is zoomed
 * in, and never wider than its county's border allows. An answered county's name is a green or red tag.
 */
function CountyName({ name, spot, state, artW, artH, base, z }: { name: string; spot: NameSpot; state?: "right" | "wrong"; artW: number; artH: number; base: number; z: SharedValue<number> }) {
  const room = (spot.size / 100) * artW;
  const style = useAnimatedStyle(() => {
    const view = base * z.value;
    // The size it is seen at, in pixels, over the size it is laid out at.
    return { transform: [{ scale: Math.min(NAME_SIZE * Math.min(1.3, 0.8 + (z.value - 1) * 0.3), room * view) / NAME_SIZE / view }] };
  });
  return (
    <Animated.View style={[{ position: "absolute", left: (spot.x / 100) * artW, top: (spot.y / 100) * artH, width: 0, height: 0 }, style]}>
      <View style={{ position: "absolute", left: -NAME_WIDTH / 2, top: -7, width: NAME_WIDTH, alignItems: "center" }}>
        {state ? (
          <View style={{ borderRadius: 7, paddingHorizontal: 3, backgroundColor: state === "right" ? palette.dark.primary : palette.dark.dangerSoft }}>
            <T v="label" numberOfLines={1} allowFontScaling={false} style={{ fontSize: NAME_SIZE, lineHeight: 14, color: palette.dark.background }}>
              {name}
            </T>
          </View>
        ) : (
          <T v="label" numberOfLines={1} allowFontScaling={false} style={{ fontSize: NAME_SIZE, lineHeight: 14, color: palette.dark.foreground, textShadowColor: palette.dark.background, textShadowRadius: 3 }}>
            {name}
          </T>
        )}
      </View>
    </Animated.View>
  );
}
