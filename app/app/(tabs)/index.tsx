import { Image } from "expo-image";
import { Redirect, router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { Glyph } from "@/components/roam/Glyph";
import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { Avatar, Panel, PillButton, SectionTitle, TopBar, useTabInsets, XpBadge } from "@/components/roam/ui";
import { dayKey, formatNumber, MEMORIES, PROVERBS, TOTAL_COUNTIES } from "@/lib/game";
import { useHere } from "@/lib/geo";
import { countyByName, distanceKm, formatKm } from "@/lib/places";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";


export default function HomeScreen() {
  const c = useThemeColors();
  const pad = useTabInsets();
  const roam = useRoam();
  const [memory, setMemory] = useState(0);
  const here = useHere();

  // Next stop: the nearest place not checked in yet (by GPS if allowed), else the first one in your county.
  const stop = useMemo(() => {
    const open = roam.places.filter((p) => !roam.completed.includes(p.id));
    if (here) {
      let best: (typeof open)[number] | undefined;
      let bestKm = Infinity;
      for (const p of open) {
        const km = distanceKm(here.lat, here.lng, p.lat, p.lng);
        if (km < bestKm) [best, bestKm] = [p, km];
      }
      return best ? { ...best, distance: formatKm(bestKm) } : undefined;
    }
    return open.find((p) => p.county === roam.homeCounty) ?? open[0];
  }, [roam.places, roam.completed, roam.homeCounty, here]);

  if (!roam.onboarded) return <Redirect href="/onboarding" />;

  const stopCounty = stop ? countyByName(stop.county) : undefined;
  const m = MEMORIES[memory];
  const days = Math.floor(Date.parse(dayKey(new Date())) / 86400000);
  const proverb = PROVERBS[days % PROVERBS.length];
  const rank = roam.board.findIndex((r) => r.is_me) + 1;
  const stats = roam.signedIn
    ? [
        { value: formatNumber(roam.xp), label: "Total XP", tint: "text-gold", href: "/profile" as const },
        { value: `${roam.stamped.length} / ${TOTAL_COUNTIES}`, label: "Counties", tint: "text-primary", href: "/passport" as const },
        { value: rank > 0 ? `#${rank}` : "–", label: "Friends", tint: "text-foreground", href: "/friends" as const },
      ]
    : [
        { value: formatNumber(roam.places.length), label: "Places", tint: "text-gold", href: "/explore" as const },
        { value: `0 / ${TOTAL_COUNTIES}`, label: "Counties", tint: "text-primary", href: "/passport" as const },
        { value: "Join", label: "Sign in", tint: "text-foreground", href: "/sign-in" as const },
      ];

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[readable, { padding: 16, paddingTop: pad.top + 8, paddingBottom: pad.bottom + 16, gap: 24 }]}
    >
      <TopBar />

      <Panel className="gap-4">
        <View className="flex-row items-start gap-3">
          <Pressable accessibilityRole="link" accessibilityLabel="Open your profile" onPress={() => router.push(roam.signedIn ? "/profile" : "/sign-in")}>
            <Avatar size={60} />
          </Pressable>
          <View className="flex-1">
            <T v="label" className="text-primary">
              Fáilte ar ais, a chara
            </T>
            <T v="headline">{roam.signedIn ? `Dia duit, ${roam.firstName}!` : "Dia duit, a chara!"}</T>
            <T v="label" className="text-muted-foreground">
              {roam.signedIn
                ? `${roam.homeCounty ? `Co. ${roam.homeCounty} · ` : ""}Explorer · Lvl ${roam.level}`
                : "Browsing as a guest · Sign in to earn XP"}
            </T>
          </View>
          <View className="h-[36px] w-[36px] items-center justify-center rounded-full border border-primary/30 bg-primary-container">
            <Glyph name="shamrock" size={18} color={c.primary} />
          </View>
        </View>
        <View className="border-l-2 border-gold/60 pl-3">
          <T v="italic" className="text-muted-foreground">
            {proverb.ga} {proverb.en}
          </T>
        </View>
        <View className="flex-row gap-2">
          {stats.map((s) => (
            <Pressable
              key={s.label}
              accessibilityRole="link"
              accessibilityLabel={`${s.label}: ${s.value}`}
              onPress={() => router.navigate(s.href)}
              className="min-h-[56px] flex-1 items-center justify-center rounded-card border border-border bg-surface-low active:bg-surface-high"
            >
              <T v="figure" className={s.tint}>
                {s.value}
              </T>
              <T v="label" className="text-muted-foreground">
                {s.label}
              </T>
            </Pressable>
          ))}
        </View>
      </Panel>

      {stop ? (
        <View className="gap-3">
          <SectionTitle
            title={stop.distance ? `Next stop · ${stop.distance.split(" away")[0]}` : "Next stop"}
            trailing={
              <Pressable
                accessibilityRole="link"
                hitSlop={12}
                onPress={() => router.navigate("/explore")}
                className="active:opacity-70"
              >
                <T v="labelLg" className="text-primary">
                  Open map
                </T>
              </Pressable>
            }
          />
          <View className="overflow-hidden rounded-hero border border-border bg-card">
            <View style={{ aspectRatio: 16 / 9 }} className="items-center justify-center bg-surface-high">
              {stop.imageUrl ? (
                <Image
                  source={{ uri: stop.imageUrl }}
                  style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
                  contentFit="cover"
                  accessibilityLabel={stop.title}
                />
              ) : (
                <Icon name={stop.icon} size={72} color={c.primary} filled />
              )}
              <View className="absolute left-3 top-3 rounded-full border border-border bg-background/90 px-3 py-1">
                <T v="label">{stopCounty ? `${stopCounty.irish} · Co. ${stopCounty.name}` : `Co. ${stop.county}`}</T>
              </View>
            </View>
            <View className="gap-4 p-4">
              <View className="flex-row items-start justify-between gap-3">
                <View className="flex-1 gap-1">
                  <T v="headlineMd">{stop.title}</T>
                  <T className="text-muted-foreground">
                    {roam.stamped.includes(stop.county)
                      ? `Get to ${stop.title} and check in on site.`
                      : `Get to ${stop.title} and check in on site to stamp Co. ${stop.county}.`}
                  </T>
                </View>
                <XpBadge label={`+${stop.xp} XP`} />
              </View>
              <PillButton label="Start challenge" onPress={() => router.push(`/place/${stop.id}`)} />
            </View>
          </View>
        </View>
      ) : null}

      <View className="gap-3">
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Play Daily Irish Trivia. 10 timed questions"
          onPress={() => router.navigate("/trivia")}
          className="flex-row items-center gap-2.5 rounded-hero border border-border bg-card p-3 active:bg-surface-high"
        >
          <View className="h-[40px] w-[40px] items-center justify-center rounded-full border border-primary/30 bg-primary-container">
            <Icon name="quiz" size={20} color={c.primary} />
          </View>
          <View className="flex-1">
            <T v="label">
              Daily Irish Trivia <T v="label" className="text-primary">· Tráth na gCeist</T>
            </T>
            <T v="label" className="text-muted-foreground">
              10 timed questions · Earn XP
            </T>
          </View>
          <View className="h-[30px] flex-row items-center rounded-full bg-gold pl-2.5 pr-1">
            <T v="mono" className="text-gold-foreground">
              Play
            </T>
            <Icon name="chevron_right" size={16} color={c.goldForeground} />
          </View>
        </Pressable>

        <View className="flex-row items-center gap-2.5 rounded-hero border border-border bg-card p-3">
          <View className="h-[40px] w-[40px] items-center justify-center rounded-full bg-gold-container">
            <Icon name="auto_awesome" size={20} color={c.gold} filled />
          </View>
          <View className="flex-1">
            <T v="label">
              Bóithrín <T v="label" className="text-muted-foreground">· “Little country road”</T>
            </T>
            <T v="label" className="text-muted-foreground">
              Focal an Lae · Irish Word of the Day
            </T>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={roam.wordCollected ? "Word of the day learnt" : "Mark the word of the day as learnt"}
            disabled={roam.wordCollected}
            onPress={() => {
              tick();
              roam.collectWord();
            }}
            className={
              roam.wordCollected
                ? "min-h-[44px] flex-row items-center gap-1 rounded-full bg-primary-container px-2.5"
                : "min-h-[44px] items-center justify-center rounded-full bg-gold-container px-2.5 active:bg-gold/40"
            }
          >
            {roam.wordCollected ? <Icon name="check" size={14} color={c.primarySoft} /> : null}
            <T v="mono" className={roam.wordCollected ? "text-primary-soft" : "text-gold-soft"}>
              {roam.wordCollected ? "Learnt" : "Learn it"}
            </T>
          </Pressable>
        </View>
      </View>

      <Panel className="gap-3">
        <View className="flex-row items-center gap-2">
          <View className="h-[32px] w-[32px] items-center justify-center rounded-full bg-primary-container">
            <Icon name="history_edu" size={16} color={c.primary} />
          </View>
          <T v="label" className="flex-1 text-primary">
            Ar an Lá Seo · On This Day
          </T>
          <View className="rounded-full border border-gold/30 px-2 py-0.5">
            <T v="monoSm" className="text-gold">
              {m.era}
            </T>
          </View>
        </View>
        <T v="titleLg">{m.title}</T>
        <T className="text-muted-foreground">{m.body}</T>
        <View className="flex-row items-center justify-between border-t border-border pt-2">
          <T v="monoSm" className="text-muted-foreground">
            {memory + 1} of {MEMORIES.length} · {m.county}
          </T>
          <Pressable
            accessibilityRole="button"
            onPress={() => setMemory((i) => (i + 1) % MEMORIES.length)}
            className="min-h-[44px] flex-row items-center gap-1 active:opacity-70"
          >
            <T v="labelLg" className="text-primary">
              Next memory
            </T>
            <Icon name="arrow_forward" size={16} color={c.primary} />
          </Pressable>
        </View>
      </Panel>
    </ScrollView>
  );
}
