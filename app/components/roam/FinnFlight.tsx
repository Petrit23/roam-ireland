import { Image } from "expo-image";
import { usePathname } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { T } from "@/components/roam/T";
import { finnOnTheWing } from "@/lib/game";
import { tempo, useReduceMotion } from "@/lib/motion";
import { arrivedPath, onArrived } from "@/lib/ready";
import { tabs } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";
import { finnWaits, LOADING_AFTER_MS, LOADING_MIN_MS, travel } from "@/lib/travel";

const finnFly = require("../../assets/images/finn-fly.png");

const TAB_PATHS = tabs.map((t) => (t.name === "index" ? "/" : `/${t.name}`));
const SIZE = 168;
const FADE_MS = 220;
/** If a screen never says it has arrived, Bua gives up waiting after this long. */
const GIVE_UP_MS = 6000;

let flights = 0;

/**
 * Bua's loading screen. A change of screen that arrives quickly shows nothing. When opening a screen or changing
 * tab takes longer, the app is covered while Bua flies in the middle with a line of his own underneath, until the
 * screen is ready. A tap sends him on early. Going back shows nothing.
 */
export function FinnFlight() {
  const path = usePathname();
  const still = useReduceMotion();
  const c = useThemeColors();
  const trail = useRef<string[]>([]);
  const waitingFor = useRef<string | null>(null);
  const shownAt = useRef<number | null>(null);
  const showTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [line, setLine] = useState<string | null>(null);
  const cover = useSharedValue(0);
  const glide = useSharedValue(0);
  const beat = useSharedValue(0);

  const stop = (t: { current: ReturnType<typeof setTimeout> | null }) => {
    if (t.current) clearTimeout(t.current);
    t.current = null;
  };

  // Takes the cover away, `after` ms from now.
  const leave = useCallback(
    (after = 0) => {
      stop(showTimer);
      stop(hideTimer);
      waitingFor.current = null;
      if (shownAt.current === null) return;
      hideTimer.current = setTimeout(() => {
        shownAt.current = null;
        cover.value = withTiming(0, { duration: FADE_MS, easing: Easing.out(Easing.cubic) });
        hideTimer.current = setTimeout(() => setLine(null), FADE_MS);
      }, after);
    },
    [cover],
  );

  const show = useCallback(() => {
    stop(hideTimer);
    shownAt.current = Date.now();
    setLine(finnOnTheWing(flights++));
    // The cover is there at once, so the rest of the wait happens behind it.
    cover.value = 1;
    if (!still) {
      // He faces left, so he flies in from the right.
      glide.value = 1;
      glide.value = withSpring(0, { dampingRatio: 0.8, duration: tempo.screen });
      beat.value = 0;
      beat.value = withRepeat(withTiming(1, { duration: 520, easing: Easing.inOut(Easing.sin) }), -1, true);
    }
    hideTimer.current = setTimeout(() => leave(), GIVE_UP_MS);
  }, [still, cover, glide, beat, leave]);

  useEffect(() => {
    const step = travel(trail.current, path, TAB_PATHS);
    trail.current = step.trail;
    if (!finnWaits(step.move, arrivedPath(), path)) return;
    waitingFor.current = path;
    stop(showTimer);
    if (shownAt.current === null) showTimer.current = setTimeout(show, LOADING_AFTER_MS);
    // Only a change of screen starts the wait.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  useEffect(
    () =>
      onArrived((ready) => {
        if (ready !== waitingFor.current) return;
        const up = shownAt.current === null ? 0 : Date.now() - shownAt.current;
        leave(Math.max(0, LOADING_MIN_MS - up));
      }),
    [leave],
  );

  useEffect(() => {
    if (line === null) cancelAnimation(beat);
  }, [line, beat]);

  useEffect(
    () => () => {
      stop(showTimer);
      stop(hideTimer);
    },
    [],
  );

  const coverStyle = useAnimatedStyle(() => ({ opacity: cover.value }));
  const finnStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: glide.value * 220 },
      { translateY: (beat.value - 0.5) * 16 },
      { rotate: `${glide.value * 14 + (beat.value - 0.5) * 5}deg` },
      { scaleY: 1 + (beat.value - 0.5) * 0.06 },
    ],
  }));

  if (line === null) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.background, zIndex: 100 }, coverStyle]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Bua says: ${line} Tap to carry on`}
        onPress={() => leave()}
        className="flex-1 items-center justify-center gap-6 px-8"
      >
        <Animated.View style={[{ width: SIZE, height: SIZE }, finnStyle]}>
          <Image source={finnFly} style={{ flex: 1 }} contentFit="contain" accessible={false} />
        </Animated.View>
        <View className="items-center gap-2">
          <T v="label" className="text-gold">
            Bua says
          </T>
          <T v="titleLg" className="text-center">
            {line}
          </T>
        </View>
      </Pressable>
    </Animated.View>
  );
}
