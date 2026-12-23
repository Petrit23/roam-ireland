import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { type ReactNode, useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { WaxSeal } from "@/components/roam/WaxSeal";
import { COUNTY_LABELS, MAP_RATIO, mapRegion, mapSeals, type Place } from "@/lib/game";
import { useReduceMotion } from "@/lib/motion";
import { palette, useAppColorScheme, useThemeColors } from "@/lib/theme";

// The same artwork as the Explore map, so every seal and stop sits where it does there.
const art = {
  dark: require("../../assets/images/ireland-map.jpg"),
  light: require("../../assets/images/ireland-map-light.jpg"),
};
const walker = require("../../assets/images/bua-trail.png");

type Point = { x: number; y: number };

const SEAL = 34;
const BUA = { width: 84, height: 80 };
const NOTE_WIDTH = 156;
const LABEL_WIDTH = 90;

/** Evenly spaced dots along a gently bowed line between two spots on the artwork, clear of what sits at each end. */
function dots(from: Point, to: Point, zoom: number): Point[] {
  // Work in units of the artwork's height so the spacing is the same in both directions.
  const a = { x: from.x * MAP_RATIO, y: from.y };
  const b = { x: to.x * MAP_RATIO, y: to.y };
  const unit = MAP_RATIO / zoom; // one percent of the square's side
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length < 14 * unit) return [];
  const bow = 3 * unit;
  const mid = { x: (a.x + b.x) / 2 - (dy / length) * bow, y: (a.y + b.y) / 2 + (dx / length) * bow };
  const count = Math.round(length / (3.4 * unit));
  const out: Point[] = [];
  for (let i = 1; i < count; i++) {
    const t = i / count;
    const p = {
      x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * mid.x + t * t * b.x,
      y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * mid.y + t * t * b.y,
    };
    if (Math.hypot(p.x - a.x, p.y - a.y) > 6 * unit && Math.hypot(p.x - b.x, p.y - b.y) > 6 * unit) out.push({ x: p.x / MAP_RATIO, y: p.y });
  }
  return out;
}

/** A zero-sized spot on the artwork; what it holds is placed around it. */
function At({ point, children }: { point: Point; children: ReactNode }) {
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: `${point.x}%`, top: `${point.y}%`, width: 0, height: 0 }}>
      {children}
    </View>
  );
}

/** Bua shifting his weight while he waits on the next stop. Still under Reduce Motion. */
function Waiting({ children }: { children: ReactNode }) {
  const still = useReduceMotion();
  const lift = useSharedValue(0);
  useEffect(() => {
    if (still) {
      lift.value = 0;
      return;
    }
    lift.value = withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(lift);
  }, [still, lift]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -4 * lift.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/**
 * Home's journey map: a close-up of the Explore map around your next stop. Bua stands on the stop itself, the
 * counties you have stamped carry their wax seals where they lie, and a dotted trail runs from your latest stamp.
 * Tapping the map opens Explore on the same spot. `children` is the greeting, set over the top left.
 */
export function JourneyMap({ next, stamped, children }: { next?: Place; stamped: string[]; children?: ReactNode }) {
  const scheme = useAppColorScheme();
  const c = useThemeColors();
  const spot: Point = next ? { x: next.x, y: next.y } : { x: 52, y: 52 };
  const region = mapRegion(spot.x, spot.y);
  // Where a spot on the artwork lands in the square, in sides of the square.
  const seen = (p: Point) => ({ x: (p.x / 100) * region.width - region.left, y: (p.y / 100) * region.height - region.top });
  const bua = seen(spot);
  // Bua and his note cover what lies right behind them; a seal or a county name there is left out.
  const clear = (p: Point) => {
    const v = seen(p);
    return Math.abs(v.x - bua.x) > 0.2 || v.y < bua.y - 0.3 || v.y > bua.y + 0.2;
  };
  const all = mapSeals(stamped);
  const seals = all.filter(clear);
  const names = COUNTY_LABELS.filter((l) => !stamped.includes(l.name) && clear(l));
  // The trail runs from the county you stamped last.
  const latest = all[all.length - 1];
  const trail = next && latest ? dots(latest, spot, region.zoom) : [];
  const clear0 = `${c.background}00`;

  return (
    <View className="-mx-4 overflow-hidden" style={{ aspectRatio: 1 }}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={next ? `Map around your next stop, ${next.title} in Co. ${next.county}. Bua is waiting there. Open the map here` : "Every stop visited. Open the map"}
        onPress={() => router.navigate(next ? { pathname: "/explore", params: { place: next.id, at: String(Date.now()) } } : "/explore")}
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        className="active:opacity-90"
      >
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: `${-region.left * 100}%`,
            top: `${-region.top * 100}%`,
            width: `${region.width * 100}%`,
            height: `${region.height * 100}%`,
          }}
        >
          <Image
            source={art[scheme]}
            style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", opacity: scheme === "light" ? 1 : 0.86 }}
            contentFit="fill"
            accessible={false}
          />
          {/* The artwork's sea melts into the ground where the close-up reaches past the island. */}
          <LinearGradient colors={[c.background, clear0]} style={{ position: "absolute", top: 0, left: 0, right: 0, height: 60 }} />
          <LinearGradient colors={[clear0, c.background]} style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 60 }} />
          <LinearGradient colors={[c.background, clear0]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: 48 }} />
          <LinearGradient colors={[clear0, c.background]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: "absolute", top: 0, bottom: 0, right: 0, width: 48 }} />
          {names.map((l) => (
            <At key={l.name} point={l}>
              <T
                v="label"
                numberOfLines={1}
                style={{
                  position: "absolute",
                  left: -LABEL_WIDTH / 2,
                  top: -8,
                  width: LABEL_WIDTH,
                  textAlign: "center",
                  fontSize: 11,
                  // The land is the same deep green in both looks, so county names keep their light ink on it.
                  color: palette.dark.foreground,
                  textShadowColor: palette.dark.background,
                  textShadowRadius: 3,
                  opacity: 0.75,
                }}
              >
                {l.name}
              </T>
            </At>
          ))}
          {trail.map((p, i) => (
            <At key={i} point={p}>
              <View style={{ position: "absolute", left: -2.5, top: -2.5 }} className="h-[5px] w-[5px] rounded-full bg-gold" />
            </At>
          ))}
          {seals.map((s) => (
            <At key={s.name} point={s}>
              <View style={{ position: "absolute", left: -LABEL_WIDTH / 2, top: -SEAL / 2, width: LABEL_WIDTH }} className="items-center gap-0.5">
                <WaxSeal size={SEAL} province={s.province} stamped icon={s.icon} />
                <View className="rounded-full border border-border bg-card/90 px-2 py-0.5">
                  <T v="label" numberOfLines={1} style={{ fontSize: 11 }}>
                    {s.name}
                  </T>
                </View>
              </View>
            </At>
          ))}
          <At point={spot}>
            <View style={{ position: "absolute", left: -24, top: -7 }} className="h-[14px] w-[48px] rounded-full bg-gold/40" />
            <View style={{ position: "absolute", left: -BUA.width / 2, bottom: -4 }}>
              <Waiting>
                <Image source={walker} style={BUA} contentFit="contain" accessible={false} />
              </Waiting>
            </View>
            <View style={{ position: "absolute", left: -NOTE_WIDTH / 2, top: 12, width: NOTE_WIDTH }} className="items-center">
              <View className="items-center rounded-card border border-gold/40 bg-card/95 px-3 py-1.5">
                <T v="label" className="text-gold">
                  {next ? "Next stop" : "All done"}
                </T>
                <T v="labelLg" numberOfLines={2} className="text-center">
                  {next ? next.title : "Every stop visited"}
                </T>
              </View>
            </View>
          </At>
        </View>
        {/* A wash behind the greeting, and the map's foot fading into the page. */}
        <LinearGradient pointerEvents="none" colors={[c.background, `${c.background}cc`, clear0]} style={{ position: "absolute", top: 0, left: 0, right: 0, height: "42%" }} />
        <LinearGradient pointerEvents="none" colors={[clear0, c.background]} style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 28 }} />
        <View pointerEvents="none" className="absolute bottom-3 right-4 h-[30px] flex-row items-center gap-1 rounded-full border border-border bg-card/95 pl-3 pr-1.5">
          <T v="label" className="text-foreground">
            Open map
          </T>
          <Icon name="chevron_right" size={16} color={c.mutedForeground} />
        </View>
      </Pressable>
      {children ? (
        <View pointerEvents="box-none" style={{ position: "absolute", top: 0, left: 16, maxWidth: "58%" }}>
          {children}
        </View>
      ) : null}
    </View>
  );
}
