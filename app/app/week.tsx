import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BadgePin } from "@/components/roam/BadgePin";
import { CountyFlag } from "@/components/roam/CountyFlag";
import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { CircleButton, finnCelebrate, Panel, PillButton } from "@/components/roam/ui";
import { badge, formatNumber, IRELAND_BADGES, ordinal, WEEKLY_BADGES, weekSpan } from "@/lib/game";
import { success, thud } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useReduceMotion } from "@/lib/motion";
import { useScreenReady } from "@/lib/ready";
import { useLang, useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

/** How long after the screen opens the first medal lands, and the step to the next one. */
const MEDAL_WAIT = 500;
const MEDAL_STEP = 350;

/**
 * Monday's ceremony: how last week finished on each board, the medals it earned, and the way into the new week.
 * It opens by itself once after a week closes, and again from "Last week" on Friends.
 */
export default function WeekScreen() {
  useScreenReady();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const roam = useRoam();
  const lang = useLang();
  const still = useReduceMotion();
  const recap = roam.recap;
  // Opened by itself on Monday it is a ceremony; opened again from Friends it is a look back.
  const [fresh] = useState(() => !roam.recapSeen);
  const seeRecap = roam.seeRecap;
  const medals = recap?.badges.length ?? 0;

  useEffect(() => {
    seeRecap();
    if (!fresh) return;
    success();
    if (still) return;
    // Each medal lands with a knock you can feel.
    const knocks = Array.from({ length: medals }, (_, i) => setTimeout(thud, MEDAL_WAIT + i * MEDAL_STEP + 120));
    return () => knocks.forEach(clearTimeout);
  }, [seeRecap, fresh, still, medals]);

  const leave = () => (fresh ? router.dismissTo("/") : router.back());
  const pad = { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16, gap: 20, flexGrow: 1 };

  if (!recap) {
    return (
      <ScrollView className="flex-1 bg-background" contentContainerStyle={[readable, pad]}>
        <View className="flex-row justify-end">
          <CircleButton icon="close" label="Close" onPress={() => router.back()} />
        </View>
        <Panel className="gap-3">
          <T v="titleLg">No week has finished yet</T>
          <T className="text-muted-foreground">Your first week ends on Sunday night. Come back on Monday to see how it went.</T>
          <PillButton size="md" label="Back" onPress={() => router.back()} />
        </Panel>
      </ScrollView>
    );
  }

  const friendsMedal = WEEKLY_BADGES.find((w) => w.place === recap.place)?.medal;
  const story = friendsMedal
    ? `on your friends board. The ${friendsMedal} medal is yours.`
    : recap.toThird > 0
      ? `on your friends board, ${formatNumber(recap.toThird)} XP off bronze. A fresh week starts today.`
      : "on your friends board. A fresh week starts today.";
  const medalNote = (id: string) => {
    const friends = WEEKLY_BADGES.find((w) => w.id === id);
    const ireland = IRELAND_BADGES.find((w) => w.id === id);
    return friends ? `${ordinal(friends.place)} among friends` : ireland ? `${ordinal(ireland.place)} in All-Ireland` : "";
  };
  const standings: { label: string; value: string; flag?: boolean }[] = [
    { label: "Friends", value: `${ordinal(recap.place)} of ${recap.of}` },
    { label: "All-Ireland", value: ordinal(recap.ireland) },
    {
      label: `Co. ${recap.county}`,
      value: recap.countyPlace ? `${ordinal(recap.countyPlace)} of ${recap.counties} counties` : "Not ranked",
      flag: true,
    },
  ];

  return (
    <ScrollView className="flex-1 bg-background" contentContainerStyle={[readable, pad]}>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-1.5 rounded-full border border-gold/30 bg-gold-container px-3 py-1.5">
          <Icon name="military_tech" size={16} color={c.gold} filled />
          <T v="label" className="text-gold">
            Last week · {weekSpan(recap.week)}
          </T>
        </View>
        <CircleButton icon="close" label="Close" onPress={leave} />
      </View>

      <View className="items-center gap-2 pt-2">
        <Animated.View entering={fresh && !still ? ZoomIn.springify().damping(14) : undefined}>
          <LinearGradient
            colors={[c.primary, c.gold]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ width: 120, height: 120, borderRadius: 60, padding: 4 }}
          >
            <View className="flex-1 overflow-hidden rounded-full border-2 border-background bg-foreground">
              <Image source={finnCelebrate} style={{ flex: 1 }} contentFit="cover" accessibilityLabel="Bua the puffin celebrating" />
            </View>
          </LinearGradient>
        </Animated.View>
        <T v="label" className="pt-1 text-gold">
          {lang.ga("Seachtain iontach! · That's a wrap", "That's a wrap")}
        </T>
        <T v="display" className="text-center">
          You finished {ordinal(recap.place)}
        </T>
        <T v="bodyLg" className="text-center text-muted-foreground">
          {story}
        </T>
      </View>

      {medals > 0 ? (
        <Panel className="gap-3">
          {recap.badges.map((id, i) => {
            const b = badge(id);
            if (!b) return null;
            return (
              <Pressable
                key={id}
                accessibilityRole="link"
                accessibilityLabel={`${b.name} badge, ${medalNote(id)}. See the badge`}
                onPress={() => router.push(`/badge/${id}`)}
                className={`min-h-[64px] flex-row items-center gap-3 active:opacity-70 ${i > 0 ? "border-t border-border pt-3" : ""}`}
              >
                <Animated.View
                  entering={fresh && !still ? ZoomIn.delay(MEDAL_WAIT + i * MEDAL_STEP).springify().damping(11) : undefined}
                >
                  <BadgePin size={64} badge={b} earned />
                </Animated.View>
                <View className="flex-1">
                  <T v="label" className="text-gold">
                    {fresh ? "New medal" : "Medal"}
                  </T>
                  <T v="titleLg">{b.name}</T>
                  <T v="label" className="text-muted-foreground">
                    {medalNote(id)}
                  </T>
                </View>
                <Icon name="chevron_right" size={18} color={c.mutedForeground} />
              </Pressable>
            );
          })}
        </Panel>
      ) : null}

      <Panel className="gap-3">
        <T v="labelLg">Where you finished</T>
        {standings.map((row) => (
          <View key={row.label} className="flex-row items-center gap-2 border-t border-border pt-3">
            {row.flag ? <CountyFlag county={recap.county} /> : null}
            <T className="flex-1 text-muted-foreground">{row.label}</T>
            <T v="mono" className="text-foreground">
              {row.value}
            </T>
          </View>
        ))}
        {typeof recap.earned === "number" ? (
          <View className="flex-row items-center gap-2 border-t border-border pt-3">
            <T className="flex-1 text-muted-foreground">XP earned</T>
            <T v="mono" className="text-gold">
              +{formatNumber(recap.earned)} XP
            </T>
          </View>
        ) : null}
        {typeof recap.quizzes === "number" ? (
          <View className="flex-row items-center gap-2 border-t border-border pt-3">
            <T className="flex-1 text-muted-foreground">Daily quizzes played</T>
            <T v="mono" className="text-foreground">
              {recap.quizzes} of 7
            </T>
          </View>
        ) : null}
      </Panel>

      <View className="flex-1 justify-end gap-2">
        {recap.badges[0] ? (
          <PillButton tone="gold" icon="share" label="Share your medal" onPress={() => router.push(`/share?kind=badge&id=${recap.badges[0]}`)} />
        ) : null}
        <PillButton tone={recap.badges[0] ? "quiet" : "primary"} label={fresh ? "Start this week's roam" : "Back"} onPress={leave} />
      </View>
    </ScrollView>
  );
}
