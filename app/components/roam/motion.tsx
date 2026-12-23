import { type ReactNode, useCallback, useEffect, useRef } from "react";
import { Pressable, type PressableProps, type StyleProp, View, type ViewStyle } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { WaxSeal } from "@/components/roam/WaxSeal";
import type { Province } from "@/lib/game";
import { thud } from "@/lib/haptics";
import { tempo, useReduceMotion } from "@/lib/motion";
import { wax } from "@/lib/theme";

/** The seal rests a little crooked, as a hand-pressed stamp does. */
const REST_TILT = -4;
/** How long the seal takes to meet the page; the ripple and the knock start here. */
const CONTACT_MS = 130;

/**
 * A county's wax seal. With `slam` it is pressed onto the page once: it comes down large and tilted, lands with a
 * knock you can feel, and a ripple of its wax colour spreads from under it. `replay` lets a tap press it again.
 */
export function InkStamp({
  size = 128,
  stamped,
  province,
  icon,
  slam = false,
  delay = 0,
  replay = false,
  label,
}: {
  size?: number;
  stamped: boolean;
  province: Province;
  icon: string;
  slam?: boolean;
  delay?: number;
  replay?: boolean;
  label?: string;
}) {
  const still = useReduceMotion();
  const scale = useSharedValue(slam && !still ? 1.7 : 1);
  const tilt = useSharedValue(slam && !still ? -16 : REST_TILT);
  const ink = useSharedValue(slam && !still ? 0 : 1);
  const ring = useSharedValue(0);
  const knock = useRef<ReturnType<typeof setTimeout> | null>(null);

  const press = useCallback(
    (wait: number) => {
      if (knock.current) clearTimeout(knock.current);
      if (still) {
        thud();
        return;
      }
      cancelAnimation(ring);
      scale.value = 1.7;
      tilt.value = -16;
      ink.value = 0;
      ring.value = 0;
      // A slam carries momentum, so it lands slightly past and settles.
      scale.value = withDelay(wait, withSpring(1, { dampingRatio: 0.55, duration: tempo.card }));
      tilt.value = withDelay(wait, withSpring(REST_TILT, { dampingRatio: 0.6, duration: tempo.card }));
      ink.value = withDelay(wait, withTiming(1, { duration: 90, easing: Easing.out(Easing.cubic) }));
      ring.value = withDelay(wait + CONTACT_MS, withTiming(1, { duration: 560, easing: Easing.out(Easing.cubic) }));
      knock.current = setTimeout(thud, wait + CONTACT_MS);
    },
    [still, scale, tilt, ink, ring],
  );

  useEffect(() => {
    if (slam) press(delay);
    return () => {
      if (knock.current) clearTimeout(knock.current);
    };
    // Once per mount: the stamp lands when the screen opens, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sealStyle = useAnimatedStyle(() => ({
    opacity: ink.value,
    transform: [{ scale: scale.value }, { rotate: `${tilt.value}deg` }],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: ring.value === 0 ? 0 : 0.6 * (1 - ring.value),
    transform: [{ scale: 0.9 + ring.value * 0.7 }],
  }));

  const seal = (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      {stamped ? (
        <Animated.View
          pointerEvents="none"
          style={[
            { position: "absolute", width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: wax[province].ring },
            ringStyle,
          ]}
        />
      ) : null}
      <Animated.View style={sealStyle}>
        <WaxSeal size={size} province={province} stamped={stamped} icon={icon} />
      </Animated.View>
    </View>
  );

  if (!replay || !stamped) return seal;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? "Press the seal again"} onPress={() => press(0)}>
      {seal}
    </Pressable>
  );
}

/** A tile that gives under the finger and springs back, for stamps and badges in a grid. */
export function PressSpring({
  children,
  style,
  ...props
}: Omit<PressableProps, "style" | "children"> & { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const still = useReduceMotion();
  const dip = useSharedValue(1);
  const dipStyle = useAnimatedStyle(() => ({ transform: [{ scale: dip.value }] }));
  const to = (v: number) => {
    if (!still) dip.value = withSpring(v, { dampingRatio: v === 1 ? 0.7 : 1, duration: tempo.press });
  };
  return (
    <Pressable {...props} style={style} onPressIn={() => to(0.94)} onPressOut={() => to(1)}>
      <Animated.View style={dipStyle}>{children}</Animated.View>
    </Pressable>
  );
}

/** A soft ring that breathes out from behind the chosen pin on the map (pins are 100 wide). Gone under Reduce Motion. */
export function Pulse({ size, color }: { size: number; color: string }) {
  const still = useReduceMotion();
  const beat = useSharedValue(0);
  useEffect(() => {
    if (still) {
      beat.value = 0;
      return;
    }
    beat.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.cubic) }), -1, false);
    return () => cancelAnimation(beat);
  }, [still, beat]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - beat.value),
    transform: [{ scale: 1 + beat.value * 0.9 }],
  }));
  if (still) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", top: -3, left: (100 - size) / 2, width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: color }, style]}
    />
  );
}
