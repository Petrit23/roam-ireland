import { Image } from "expo-image";
import { Redirect, router, useFocusEffect } from "expo-router";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";

import { useNow } from "@/components/native/useNow";
import { FeedRow } from "@/components/roam/FeedRow";
import { Icon } from "@/components/roam/Icon";
import { JourneyMap } from "@/components/roam/JourneyMap";
import { T } from "@/components/roam/T";
import { finnCelebrate, Panel, SectionTitle, TopBar, useTabInsets } from "@/components/roam/ui";
import { DAILY_XP, dayKey, finnQuip, firstName, friendFeed, MEMORIES, nextStop, QUIZ_LENGTH, type StreakNote, todayTicks, TOTAL_COUNTIES, WORD_XP, wordOfDay } from "@/lib/game";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useReduceMotion } from "@/lib/motion";
import { useLang, useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** One line of today's list: a ring that fills with a tick once it is done, what it is, and what it gives. */
function Step({
  done,
  icon,
  photo,
  title,
  sub,
  label,
  onPress,
  divided,
  button,
  children,
}: {
  done: boolean;
  icon: string;
  photo?: number;
  title: string;
  sub: string;
  label: string;
  onPress?: () => void;
  divided?: boolean;
  button?: boolean;
  children?: ReactNode;
}) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole={button ? "button" : "link"}
      accessibilityLabel={label}
      accessibilityState={{ checked: done }}
      disabled={!onPress}
      onPress={onPress}
      className={cn("min-h-[68px] flex-row items-center gap-3 px-3 py-3 active:bg-surface-high", divided && "border-t border-border")}
    >
      {done ? (
        <View className="h-[40px] w-[40px] items-center justify-center rounded-full bg-primary">
          <Icon name="check" size={20} color={c.primaryForeground} />
        </View>
      ) : photo ? (
        <View className="h-[40px] w-[40px] overflow-hidden rounded-full border border-primary/30">
          <Image source={photo} style={{ flex: 1 }} contentFit="cover" />
        </View>
      ) : (
        <View className="h-[40px] w-[40px] items-center justify-center rounded-full border border-primary/30 bg-primary-container">
          <Icon name={icon} size={20} color={c.primary} filled />
        </View>
      )}
      <View className="flex-1">
        <T v="labelLg">{title}</T>
        <T v="label" className="text-muted-foreground">
          {sub}
        </T>
      </View>
      {children}
    </Pressable>
  );
}

/**
 * The foot of today's list: what finishing it earns, and once it is finished, Bua with the bonus he added.
 * He nods when the bonus has just been given.
 */
function DailyBonus({ earned, nod, steps }: { earned: boolean; nod: boolean; steps: number }) {
  const c = useThemeColors();
  const lang = useLang();
  const still = useReduceMotion();
  const dip = useSharedValue(0);
  useEffect(() => {
    if (!nod || still) return;
    const beat = (to: number) => withTiming(to, { duration: 170 });
    dip.value = withSequence(beat(1), beat(-0.4), beat(1), beat(-0.4), beat(0.7), beat(0));
  }, [nod, still, dip]);
  const nodding = useAnimatedStyle(() => ({
    transform: [{ translateY: dip.value * 3 }, { rotate: `${dip.value * 12}deg` }, { scale: 1 + Math.abs(dip.value) * 0.08 }],
  }));

  return (
    <View
      accessible
      accessibilityLabel={
        earned ? `Today's list is finished. Bua added ${DAILY_XP} XP` : `Finish all ${steps} for a ${DAILY_XP} XP bonus from Bua`
      }
      className={cn("min-h-[60px] flex-row items-center gap-3 border-t border-border px-3 py-3", earned && "bg-gold-container")}
    >
      {earned ? (
        <Animated.View style={[{ width: 40, height: 40 }, nodding]}>
          <View className="flex-1 overflow-hidden rounded-full border-2 border-gold">
            <Image source={finnCelebrate} style={{ flex: 1 }} contentFit="cover" accessible={false} />
          </View>
        </Animated.View>
      ) : (
        <View className="h-[40px] w-[40px] items-center justify-center rounded-full border border-gold/50">
          <Icon name="redeem" size={20} color={c.gold} />
        </View>
      )}
      <View className="flex-1">
        <T v="labelLg" className={earned ? "text-gold-soft" : undefined}>
          {earned ? lang.ga("Maith thú! Day complete", "Well done! Day complete") : "Bua's daily bonus"}
        </T>
        <T v="label" className={earned ? "text-gold-soft" : "text-muted-foreground"}>
          {earned ? "Bua's bonus for finishing today's list" : `Tick off all ${steps} to earn it`}
        </T>
      </View>
      <T v="mono" className={earned ? "text-gold-soft" : "text-muted-foreground"}>
        +{DAILY_XP} XP
      </T>
    </View>
  );
}

/** The streak news for Home: a freeze spent, a freeze earned, or the streak ended. */
function streakWords(note: StreakNote): { title: string; body: string } {
  if (note.kind === "frozen") {
    return {
      title: note.used > 1 ? `${note.used} streak freezes used` : "Streak freeze used",
      body: `You missed ${note.used > 1 ? `${note.used} days` : "a day"}, and your ${note.streak}-day streak is safe.`,
    };
  }
  if (note.kind === "earned") return { title: "Streak freeze earned", body: `${note.streak} days in a row. It will cover one missed day.` };
  return { title: "Your streak ended", body: `It reached ${note.streak} days. Play today's quiz to start a new one.` };
}

export default function HomeScreen() {
  const c = useThemeColors();
  const pad = useTabInsets();
  const roam = useRoam();
  const lang = useLang();
  const [memory, setMemory] = useState(0);
  const now = useNow("minute");
  const feed = friendFeed(now, 4, lang.english, roam.boardFriends.map((f) => f.id));
  const [nod, setNod] = useState(false);

  const stop = nextStop(roam.completed);
  const today = dayKey(now);
  const word = wordOfDay(now);
  const visitedToday = roam.checkInDay === today;
  // Today's list: the quiz, the next stop on the map and, unless the app is in English only, the word of the day.
  const ticks = todayTicks({ quizPlayed: roam.quizPlayed, hasStop: !!stop, visitedToday, english: lang.english, wordCollected: roam.wordCollected });
  const steps = ticks.length;
  const done = ticks.filter(Boolean).length;
  const bonusEarned = roam.bonusDay === today;
  const due = roam.signedIn && roam.onboarded && done === steps && !bonusEarned;
  const claimDaily = roam.claimDaily;
  // The bonus is given when you are back on Home to see it, so Bua's nod is never played to an empty room.
  useFocusEffect(
    useCallback(() => {
      if (!due) return;
      claimDaily();
      success();
      setNod(true);
    }, [due, claimDaily]),
  );

  // Monday's ceremony opens by itself once, the first time Home is seen after a week has finished.
  const ceremony = roam.signedIn && roam.onboarded && !!roam.recap && !roam.recapSeen;
  useFocusEffect(
    useCallback(() => {
      if (ceremony) router.push("/week");
    }, [ceremony]),
  );

  if (!roam.signedIn) return <Redirect href="/login" />;
  if (!roam.onboarded) return <Redirect href="/onboarding" />;

  const quip = finnQuip(now, { streak: roam.streak, quizPlayed: roam.quizPlayed, stamps: roam.stamped.length, next: stop, freezes: roam.freezes });
  // What happened to the streak is said on the day it happened, and gone the next.
  const note = roam.streakNote?.day === today ? roam.streakNote : null;
  const quipText = lang.plain(quip.text);
  const m = MEMORIES[memory];

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[readable, { padding: 16, paddingTop: pad.top + 8, paddingBottom: pad.bottom + 16, gap: 24 }]}
    >
      <TopBar />

      <View className="gap-3">
        <JourneyMap next={stop} stamped={roam.stamped}>
          <T v="label" className="text-primary">
            {lang.ga("Fáilte ar ais, a chara", "Welcome back, friend")}
          </T>
          <T v="headline">{lang.ga(`Dia duit, ${firstName(roam.name)}!`, `Hello, ${firstName(roam.name)}!`)}</T>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${roam.stamped.length} of ${TOTAL_COUNTIES} counties stamped. Open your passport`}
            onPress={() => router.navigate("/passport")}
            className="min-h-[44px] flex-row items-center gap-1 self-start active:opacity-70"
          >
            <T v="mono" className="text-muted-foreground">
              {roam.stamped.length} of {TOTAL_COUNTIES} counties
            </T>
            <Icon name="chevron_right" size={16} color={c.mutedForeground} />
          </Pressable>
        </JourneyMap>
        {note ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${streakWords(note).title}. ${streakWords(note).body} Open your profile`}
            onPress={() => router.push("/profile")}
            className="min-h-[56px] flex-row items-center gap-3 rounded-card border border-border bg-card px-3 py-2 active:bg-surface-high"
          >
            <View className="h-[36px] w-[36px] items-center justify-center rounded-full bg-surface-high">
              <Icon name={note.kind === "lost" ? "local_fire_department" : "ac_unit"} size={20} color={note.kind === "lost" ? c.mutedForeground : c.sky} />
            </View>
            <View className="flex-1">
              <T v="labelLg">{streakWords(note).title}</T>
              <T v="label" className="text-muted-foreground">
                {streakWords(note).body}
              </T>
            </View>
            <Icon name="chevron_right" size={16} color={c.mutedForeground} />
          </Pressable>
        ) : null}
        {quip.kind === "streak" ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`Bua says: ${quipText} Play today's quiz`}
            onPress={() => router.navigate("/trivia")}
            className="min-h-[44px] justify-center gap-0.5 border-l-2 border-gold/60 pl-3 active:opacity-70"
          >
            <T v="label" className="text-gold">
              Bua says
            </T>
            <T v="italic" className="text-foreground">
              “{quipText}”
            </T>
          </Pressable>
        ) : (
          <View className="gap-0.5 border-l-2 border-gold/60 pl-3">
            <T v="label" className="text-gold">
              Bua says
            </T>
            <T v="italic" className="text-muted-foreground">
              “{quipText}”
            </T>
          </View>
        )}
      </View>

      <View className="gap-3">
        <SectionTitle
          title="Today"
          trailing={
            <T v="mono" className="text-gold">
              {done} of {steps} done
            </T>
          }
        />
        <Panel className="overflow-hidden p-0">
          <Step
            done={roam.quizPlayed}
            icon="quiz"
            title="Daily Irish Trivia"
            sub={roam.quizPlayed ? "Done. A new one arrives tomorrow" : `${QUIZ_LENGTH} quick questions`}
            label={roam.quizPlayed ? "Today's quiz is done. See how you did" : `Play Daily Irish Trivia. ${QUIZ_LENGTH} quick questions`}
            onPress={() => router.navigate("/trivia")}
          >
            {roam.quizPlayed ? (
              <Icon name="chevron_right" size={16} color={c.mutedForeground} />
            ) : (
              <View className="h-[30px] flex-row items-center rounded-full bg-gold pl-2.5 pr-1">
                <T v="mono" className="text-gold-foreground">
                  Play
                </T>
                <Icon name="chevron_right" size={16} color={c.goldForeground} />
              </View>
            )}
          </Step>
          {stop ? (
            <Step
              divided
              done={visitedToday}
              icon={stop.icon}
              title={visitedToday ? "Checked in today" : stop.title}
              sub={visitedToday ? `Next stop: ${stop.title}` : stop.distance ? `Next stop, ${stop.distance.split(" away")[0]}` : `Next stop in Co. ${stop.county}`}
              label={`Next stop: ${stop.title}, ${stop.xp} XP. Open this place`}
              onPress={() => router.push(`/place/${stop.id}`)}
            >
              <T v="mono" className="text-gold">
                +{stop.xp} XP
              </T>
              <Icon name="chevron_right" size={16} color={c.mutedForeground} />
            </Step>
          ) : null}
          {/* The Irish word of the day is left out when the app is set to English only. */}
          {lang.english ? null : (
            <Step
              divided
              button
              done={roam.wordCollected}
              icon="auto_awesome"
              title={word.irish}
              sub={`Word of the day: “${word.meaning}”`}
              label={
                roam.wordCollected
                  ? `Word of the day, ${word.irish}, collected. Open its card`
                  : `Word of the day: ${word.irish}. Open its card to collect ${WORD_XP} XP`
              }
              onPress={() => router.push("/word")}
            >
              {roam.wordCollected ? (
                <T v="mono" className="text-primary-soft">
                  Collected
                </T>
              ) : (
                <View className="h-[30px] items-center justify-center rounded-full bg-gold-container px-2.5">
                  <T v="mono" className="text-gold-soft">
                    +{WORD_XP} XP
                  </T>
                </View>
              )}
              <Icon name="chevron_right" size={16} color={c.mutedForeground} />
            </Step>
          )}
          <DailyBonus earned={bonusEarned} nod={nod} steps={steps} />
        </Panel>
      </View>

      {/* Hidden until the server records what friends do; the design's sample activity never shows. */}
      {feed.length > 0 ? (
      <View className="gap-3">
        <SectionTitle
          title="Friends' activity"
          trailing={
            <Pressable accessibilityRole="link" accessibilityLabel="See all of today's activity" hitSlop={12} onPress={() => router.push("/activity")} className="active:opacity-70">
              <T v="labelLg" className="text-primary">
                See all
              </T>
            </Pressable>
          }
        />
        <Panel className="p-0">
          {feed.map((item, i) => (
            <FeedRow key={item.id} item={item} divided={i > 0} />
          ))}
        </Panel>
      </View>
      ) : null}

      <Panel className="gap-3">
        <View className="flex-row items-center gap-2">
          <View className="h-[32px] w-[32px] items-center justify-center rounded-full bg-primary-container">
            <Icon name="history_edu" size={16} color={c.primary} />
          </View>
          <T v="label" className="flex-1 text-primary">
            {lang.ga("Ar an Lá Seo · On This Day", "On This Day")}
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
