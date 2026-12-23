import { Pressable, View } from "react-native";
import Animated, { Easing, type SharedValue, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";

import { success } from "@/lib/haptics";
import { tempo, useReduceMotion } from "@/lib/motion";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { Glyph } from "./Glyph";
import { T } from "./T";

/** How long the sparks fly, in ms. */
const BURST_MS = 700;

// Where each spark goes: its direction in degrees (0 is right, 90 is down), how far in points, and what it is.
const SPARKS: { deg: number; reach: number; size: number; kind: "gold" | "green" | "leaf" }[] = [
  { deg: -90, reach: 30, size: 12, kind: "leaf" },
  { deg: -52, reach: 34, size: 5, kind: "gold" },
  { deg: -18, reach: 40, size: 6, kind: "green" },
  { deg: 22, reach: 38, size: 11, kind: "leaf" },
  { deg: 60, reach: 28, size: 5, kind: "gold" },
  { deg: 100, reach: 24, size: 4, kind: "green" },
  { deg: 140, reach: 30, size: 6, kind: "gold" },
  { deg: 176, reach: 40, size: 11, kind: "leaf" },
  { deg: 212, reach: 36, size: 5, kind: "green" },
  { deg: 244, reach: 32, size: 6, kind: "gold" },
];

function Spark({ p, deg, reach, size, color, leaf }: { p: SharedValue<number>; deg: number; reach: number; size: number; color: string; leaf: boolean }) {
  const dx = Math.cos((deg * Math.PI) / 180) * reach;
  const dy = Math.sin((deg * Math.PI) / 180) * reach;
  const style = useAnimatedStyle(() => {
    const t = p.value;
    // Fast out of the button, then slowing and sinking a little as it fades.
    const out = 1 - Math.pow(1 - t, 3);
    return {
      opacity: t === 0 ? 0 : t < 0.5 ? 1 : (1 - t) / 0.5,
      transform: [
        { translateX: dx * out },
        { translateY: dy * out + 8 * t * t },
        { scale: 0.4 + 0.6 * Math.min(1, t * 5) },
        { rotate: `${deg + t * 90}deg` },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", left: "50%", top: "50%", marginLeft: -size / 2, marginTop: -size / 2, width: size, height: size }, style]}
    >
      {leaf ? <Glyph name="shamrock" size={size} color={color} /> : <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />}
    </Animated.View>
  );
}

/**
 * The Cheer button on a leaderboard row. Cheering someone throws a small burst of gold and green sparks and
 * shamrocks from the button, which bounces (still under Reduce Motion). A person is cheered once
 * a day: the button then rests greyed until tomorrow, and with `spent` (no cheers left today) the others do too.
 */
export function CheerButton({ name, cheered, spent, onPress }: { name: string; cheered: boolean; spent: boolean; onPress: () => void }) {
  const c = useThemeColors();
  const still = useReduceMotion();
  const p = useSharedValue(0);
  const scale = useSharedValue(1);
  const bounce = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const off = cheered || spent;
  const press = () => {
    success();
    if (!still) {
      p.value = 0;
      p.value = withTiming(1, { duration: BURST_MS, easing: Easing.linear });
      scale.value = withSequence(withTiming(0.88, { duration: 70 }), withSpring(1, { dampingRatio: 0.5, duration: tempo.card }));
    }
    onPress();
  };

  return (
    // A resting button's frame still takes the tap, so it does not fall through to the row and open the profile.
    <View onStartShouldSetResponder={() => off}>
      <Animated.View style={bounce}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={cheered ? `Cheered ${name} today` : spent ? `Cheer ${name}. No cheers left today` : `Cheer ${name}`}
          disabled={off}
          hitSlop={{ top: 8, bottom: 8 }}
          onPress={press}
          className={cn(
            "min-h-[32px] min-w-[50px] items-center justify-center rounded-full border px-1.5",
            off ? "border-border bg-surface-high opacity-40" : "border-border bg-surface-high active:bg-surface-highest",
          )}
        >
          <T v="label">Cheer</T>
        </Pressable>
      </Animated.View>
      {SPARKS.map((s) => (
        <Spark key={s.deg} p={p} deg={s.deg} reach={s.reach} size={s.size} leaf={s.kind === "leaf"} color={s.kind === "gold" ? c.gold : c.primary} />
      ))}
    </View>
  );
}
