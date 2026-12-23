import { router } from "expo-router";
import { Image } from "expo-image";
import { type ReactNode, useState } from "react";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { Platform, Pressable, type PressableProps, View, type ViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { finnRemark, formatNumber, initialsOf, preview, type Tone as PersonTone } from "@/lib/game";
import { useToast } from "@/components/ui/Toast";
import { tick } from "@/lib/haptics";
import { useReduceMotion } from "@/lib/motion";
import { useScreenReady } from "@/lib/ready";
import { useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { Icon } from "./Icon";
import { T } from "./T";

export const finnWelcome = require("../../assets/images/finn-welcome.jpg");
export const finnCelebrate = require("../../assets/images/finn-celebrate.jpg");
export const finnMark = require("../../assets/images/finn-mark.jpg");

/** Fill and ink for a person's initials circle. */
export const toneClasses: Record<PersonTone, [string, string]> = {
  gold: ["bg-gold", "text-gold-foreground"],
  primary: ["bg-primary", "text-primary-foreground"],
  info: ["bg-info", "text-white"],
  mint: ["bg-mint", "text-primary-foreground"],
  goldSoft: ["bg-gold-container", "text-gold"],
  pine: ["bg-primary-container", "text-primary-soft"],
};

/** A person shown as their initials in a circle. */
export function Initials({ text, tone = "primary", size = 36, label }: { text: string; tone?: PersonTone; size?: number; label?: string }) {
  return (
    <View
      accessibilityLabel={label}
      className={cn("items-center justify-center rounded-full", toneClasses[tone][0])}
      style={{ width: size, height: size }}
    >
      <T v={size >= 56 ? "headlineMd" : size >= 44 ? "titleMd" : "label"} className={toneClasses[tone][1]}>
        {text}
      </T>
    </View>
  );
}

/** A panel of the design: one tonal step off the ground, 24 pt corners, a one-point pine line. */
export function Panel({ className, ...props }: ViewProps) {
  return <View className={cn("rounded-hero border border-border bg-card p-4", className)} {...props} />;
}

/** Top and bottom room a tab screen's scroll content needs on each platform (the iPhone tab bar insets it itself). */
export function useTabInsets() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  if (Platform.OS === "ios") return { top: 0, bottom: 0 };
  if (Platform.OS === "android") return { top: insets.top, bottom: 0 };
  return { top: insets.top, bottom: clearance };
}

export function Avatar({ source = finnWelcome, size = 40, label }: { source?: number; size?: number; label?: string }) {
  return (
    <View
      accessibilityLabel={label}
      className="overflow-hidden rounded-full border-2 border-gold bg-foreground"
      style={{ width: size, height: size }}
    >
      <Image source={source} style={{ flex: 1 }} contentFit="cover" />
    </View>
  );
}

export function CircleButton({
  icon,
  label,
  onPress,
  className,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  className?: string;
}) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={cn(
        "h-[44px] w-[44px] items-center justify-center rounded-full border border-border bg-card active:bg-surface-high",
        className,
      )}
    >
      <Icon name={icon} size={20} color={c.foreground} />
    </Pressable>
  );
}

/** The streak and XP that ride along the top of every screen; the county count lives on Home and the passport. */
export function StatPills() {
  const c = useThemeColors();
  const { streak, xp } = useRoam();
  const pill = "h-[28px] flex-row items-center gap-1 rounded-full border px-2";
  return (
    <View className="flex-row items-center gap-1.5">
      <View className={cn(pill, "border-gold/40 bg-gold-container")} accessibilityLabel={`${streak} day streak`}>
        <Icon name="local_fire_department" size={14} color={c.gold} filled />
        <T v="mono" className="text-gold">
          {streak}
        </T>
      </View>
      <View className={cn(pill, "border-border bg-card")} accessibilityLabel={`${formatNumber(xp)} XP`}>
        <Icon name="bolt" size={14} color={c.gold} filled />
        <T v="mono">{formatNumber(xp)}</T>
      </View>
    </View>
  );
}

/** The bar at the top of a screen: the Bua mark on a tab, or a back button and title on a pushed screen. */
// Bua works through his remarks in turn, whichever screen he is tapped on.
let finnTaps = 0;

/** Bua in the top bar: tap him and he rocks on his feet and says something. */
function FinnButton() {
  const toast = useToast();
  const still = useReduceMotion();
  const tilt = useSharedValue(0);
  const rock = useAnimatedStyle(() => ({ transform: [{ rotate: `${tilt.value}deg` }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Bua the puffin. Tap to hear from him"
      hitSlop={4}
      onPress={() => {
        tick();
        if (!still) tilt.value = withSequence(withTiming(-16, { duration: 90 }), withSpring(0, { dampingRatio: 0.35, duration: 700 }));
        toast.show({ message: `Bua: ${finnRemark(finnTaps++)}`, duration: 5000 });
      }}
      className="active:opacity-80"
    >
      <Animated.View style={rock}>
        <View className="h-[40px] w-[40px] overflow-hidden rounded-full border border-primary/30 bg-primary-container">
          <Image source={finnMark} style={{ flex: 1 }} contentFit="cover" />
        </View>
      </Animated.View>
    </Pressable>
  );
}

export function TopBar({ title }: { title?: string }) {
  // Every screen with this bar tells Bua's loading screen when it has arrived.
  useScreenReady();
  const { name } = useRoam();
  return (
    <View className="min-h-[44px] flex-row items-center justify-between gap-2">
      <View className="flex-row items-center gap-2">
        {title ? (
          <CircleButton icon="arrow_back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
        ) : (
          <FinnButton />
        )}
        <T v="titleLg">{title ?? "Bua"}</T>
      </View>
      <View className="flex-row items-center gap-1.5">
        <StatPills />
        {title ? null : (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Open your profile"
            hitSlop={6}
            onPress={() => router.push("/profile")}
            className="active:opacity-80"
          >
            <Initials text={initialsOf(name)} size={36} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

type Tone = "primary" | "gold" | "quiet";

const fills: Record<Tone, string> = {
  primary: "bg-primary active:bg-mint",
  gold: "bg-gold active:bg-gold-soft",
  quiet: "border border-border bg-card active:bg-surface-high",
};
const inks: Record<Tone, string> = {
  primary: "text-primary-foreground",
  gold: "text-gold-foreground",
  quiet: "text-foreground",
};

/** The design's pill button: emerald for the main action, gorse gold for sharing, a quiet outline for the rest. */
export function PillButton({
  label,
  icon,
  trailingIcon,
  tone = "primary",
  size = "lg",
  className,
  ...props
}: PressableProps & {
  label: string;
  icon?: string;
  trailingIcon?: string;
  tone?: Tone;
  size?: "lg" | "md";
  className?: string;
}) {
  const c = useThemeColors();
  const ink = tone === "primary" ? c.primaryForeground : tone === "gold" ? c.goldForeground : c.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      className={cn(
        "flex-row items-center justify-center gap-2 rounded-full px-5",
        size === "lg" ? "min-h-[52px]" : "min-h-[44px]",
        fills[tone],
        props.disabled && "opacity-60",
        className,
      )}
      {...props}
    >
      {icon ? <Icon name={icon} size={20} color={ink} /> : null}
      <T v="labelLg" style={size === "lg" ? { fontSize: 15, lineHeight: 20 } : undefined} className={cn("shrink text-center", inks[tone])}>
        {label}
      </T>
      {trailingIcon ? <Icon name={trailingIcon} size={18} color={ink} /> : null}
    </Pressable>
  );
}

/** A filter chip: emerald when chosen. */
export function Chip({
  label,
  selected,
  icon,
  onPress,
}: {
  label: string;
  selected: boolean;
  icon?: ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      className={cn(
        "min-h-[44px] flex-row items-center gap-1.5 rounded-full border px-4",
        selected ? "border-primary bg-primary" : "border-border bg-card active:bg-surface-high",
      )}
    >
      {icon}
      <T v="labelLg" className={selected ? "text-primary-foreground" : "text-foreground"}>
        {label}
      </T>
    </Pressable>
  );
}

export function XpBadge({ label, className }: { label: string; className?: string }) {
  return (
    <View className={cn("rounded-full border border-gold/30 bg-gold-container px-2.5 py-1", className)}>
      <T v="mono" className="text-gold-soft">
        {label}
      </T>
    </View>
  );
}

export function SectionTitle({ title, trailing }: { title: string; trailing?: ReactNode }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <T v="titleLg" className="flex-1">
        {title}
      </T>
      {trailing}
    </View>
  );
}

/**
 * A long list that starts with its first few items: `children` draws what is shown, and one "Show all" button
 * under it opens the rest in a single press (and "Show less" folds it back).
 */
export function ShowAll<Item>({
  items,
  size,
  label,
  keep,
  children,
}: {
  items: readonly Item[];
  size: number;
  /** An item that stays in view even past the first few, such as your own row on a board. */
  keep?: (item: Item) => boolean;
  /** What the list holds, for the button: "stamps", "places". */
  label: string;
  children: (items: Item[]) => ReactNode;
}) {
  const [all, setAll] = useState(false);
  const { items: shown, hidden } = preview(items, size, all, keep);
  return (
    <>
      {children(shown)}
      {all || hidden > 0 ? (
        <PillButton
          size="md"
          tone="quiet"
          label={all ? "Show less" : `Show all ${items.length} ${label}`}
          accessibilityState={{ expanded: all }}
          onPress={() => setAll(!all)}
        />
      ) : null}
    </>
  );
}
