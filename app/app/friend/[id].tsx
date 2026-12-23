import { router, useLocalSearchParams } from "expo-router";
import { useRef } from "react";
import { Pressable, ScrollView, type ScrollViewInstance, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glyph } from "@/components/roam/Glyph";
import { Icon } from "@/components/roam/Icon";
import { WaxSeal } from "@/components/roam/WaxSeal";
import { T } from "@/components/roam/T";
import { BadgePin } from "@/components/roam/BadgePin";
import { RealFriend } from "@/components/roam/RealFriend";
import { Initials, Panel, PillButton, SectionTitle, ShowAll, TopBar } from "@/components/roam/ui";
import {
  ALL_IRELAND,
  canSeeAnswers,
  county,
  formatNumber,
  dayKey,
  friendAnswers,
  questionsFor,
  friendBadges,
  friendQuiz,
  friendStamps,
  levelFor,
  PREVIEW_SIZE,
  PROVINCE_ICON,
  roamer,
  TOTAL_COUNTIES,
} from "@/lib/game";
import { readable } from "@/lib/layout";
import { useLang, useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

export default function FriendScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const roam = useRoam();
  const real = [...roam.boardFriends, ...roam.incomingList].find((f) => f.id === id);
  return real ? <RealFriend person={real} /> : <SampleRoamer />;
}

/** One of the design's sample players, from the preview boards. */
function SampleRoamer() {
  const { id, show } = useLocalSearchParams<{ id: string; show?: string }>();
  const scroller = useRef<ScrollViewInstance>(null);
  const jumped = useRef(false);
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const roam = useRoam();
  const lang = useLang();
  const person = roamer(id);
  const content = [readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, gap: 24 }];

  if (!person) {
    return (
      <ScrollView className="flex-1 bg-background" contentContainerStyle={content}>
        <TopBar title="Profile" />
        <Panel className="gap-3">
          <T v="titleLg">We couldn't find that roamer</T>
          <T className="text-muted-foreground">They may have left the leaderboard. Head back to the standings to pick someone else.</T>
          <PillButton size="md" label="Back to friends" onPress={() => router.replace("/friends")} />
        </Panel>
      </ScrollView>
    );
  }

  const first = person.name.split(" ")[0];
  const rank = ALL_IRELAND.findIndex((f) => f.id === person.id) + 1;
  const quiz = friendQuiz(person);
  const badges = friendBadges(person.id);
  const answers = friendAnswers(person.id, questionsFor(dayKey(new Date())));
  const stamps = friendStamps(person.id);
  const unlocked = canSeeAnswers(roam.quizPlayed);

  const stats = [
    { label: "Total XP", value: formatNumber(person.xp), tint: "text-foreground" },
    { label: "Stamps", value: `${person.stamps} / ${TOTAL_COUNTIES}`, tint: "text-primary" },
    ...(rank > 0 ? [{ label: "Ireland", value: `#${rank}`, tint: "text-gold" }] : []),
    { label: "Streak", value: `${quiz.streak}d`, tint: "text-gold" },
  ];

  return (
    <ScrollView ref={scroller} className="flex-1 bg-background" contentContainerStyle={content}>
      <View className="gap-4">
        <TopBar title="Profile" />
        <Panel className="gap-4">
          <View className="flex-row items-center gap-3">
            <Initials text={person.initials} tone={person.tone} size={64} />
            <View className="flex-1">
              <View className="flex-row items-center gap-1.5">
                <Glyph name="harp" size={16} color={c.gold} />
                <T v="label" className="text-primary">
                  {lang.ga("Próifíl Taistealaí", "Traveller Profile")}
                </T>
              </View>
              <T v="headline">{person.name}</T>
              <T v="mono" selectable className="text-primary">
                @{person.handle}
              </T>
              <T v="label" className="text-muted-foreground">
                Co. {person.county}
                {county(person.county) && !lang.english ? ` · ${county(person.county)?.irish}` : ""}
              </T>
            </View>
            <View className="flex-row items-center gap-1 rounded-full border border-gold/40 bg-gold-container px-2.5 py-1">
              <Icon name="military_tech" size={14} color={c.gold} filled />
              <T v="mono" className="text-gold">
                Lvl {levelFor(person.xp)}
              </T>
            </View>
          </View>
          <View className="flex-row gap-2">
            {stats.map((s) => (
              <View key={s.label} className="min-h-[56px] flex-1 items-center justify-center rounded-card border border-border bg-surface-high">
                <T v="label" className="text-muted-foreground">
                  {s.label}
                </T>
                <T v="figure" className={s.tint} style={{ fontSize: 15 }}>
                  {s.value}
                </T>
              </View>
            ))}
          </View>
          <T v="label" className="text-muted-foreground">
            {first} is a sample player, here to show how the All-Ireland board will look.
          </T>
        </Panel>
      </View>

      <View className="gap-3">
        <SectionTitle title={lang.ga("Badges · Suaitheantais", "Badges")} />
        <ShowAll items={badges} size={PREVIEW_SIZE.badges} label="badges">
          {(shown) => (
        <Panel className="flex-row flex-wrap gap-y-4 px-2">
          {shown.map((b) => (
            <Pressable
              key={b.id}
              accessibilityRole="link"
              accessibilityLabel={`${b.name}, earned. See how ${first} earned it`}
              onPress={() => router.push(`/badge/${b.id}?who=${person.id}`)}
              className="min-h-[44px] w-1/3 items-center gap-1 rounded-card px-1 py-1 active:bg-surface-high"
            >
              <BadgePin size={60} badge={b} earned />
              <T v="labelLg" className="text-center">
                {b.name}
              </T>
              <T v="small" className="text-center text-muted-foreground">
                {lang.plain(b.sub)}
              </T>
            </Pressable>
          ))}
        </Panel>
          )}
        </ShowAll>
      </View>

      <View className="gap-3">
        <SectionTitle
          title={lang.ga("Stamps · Stampaí", "Stamps")}
          trailing={
            <View className="rounded-full border border-primary/30 bg-primary-container px-2.5 py-1">
              <T v="mono" className="text-primary-soft">
                {stamps.length}/{TOTAL_COUNTIES}
              </T>
            </View>
          }
        />
        <ShowAll items={stamps} size={PREVIEW_SIZE.stamps} label="stamps">
          {(shown) => (
        <Panel className="flex-row flex-wrap gap-y-2 p-2">
          {shown.map((s) => {
            const mine = roam.stamped.includes(s.name);
            return (
              <View key={s.name} className="w-1/3 p-1">
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={`Co. ${s.name}, stamped${mine ? ", you have it too" : ""}. See how ${first} earned it`}
                  onPress={() => router.push(`/stamp/${s.name}?who=${person.id}`)}
                  className="min-h-[84px] items-center justify-center gap-1 rounded-card border border-border bg-surface-high px-1 py-2 active:opacity-80"
                >
                  <WaxSeal size={52} province={s.province} stamped icon={s.icon ?? PROVINCE_ICON[s.province]} />
                  <T v="labelLg" className="text-center">
                    {s.name}
                  </T>
                  {lang.english ? null : (
                    <T v="small" className="text-center text-muted-foreground">
                      {s.irish}
                    </T>
                  )}
                </Pressable>
              </View>
            );
          })}
        </Panel>
          )}
        </ShowAll>
      </View>

      {/* Opened from a trivia item in the friends feed, the screen starts at the answers. */}
      <View
        className="gap-3"
        onLayout={(e) => {
          // Once only: opening a list higher up moves this section, and the screen must not jump back to it.
          if (show !== "trivia" || jumped.current) return;
          jumped.current = true;
          scroller.current?.scrollTo({ y: Math.max(0, e.nativeEvent.layout.y - insets.top - 8), animated: false });
        }}
      >
        <SectionTitle
          title="Today's Trivia"
          trailing={
            <View className="rounded-full border border-gold/30 bg-gold-container px-2.5 py-1">
              <T v="mono" className="text-gold">
                {quiz.score}/{quiz.total}
              </T>
            </View>
          }
        />
        {unlocked ? (
          <ShowAll items={answers} size={PREVIEW_SIZE.answers} label="answers">
            {(shown) => (
          <Panel className="gap-2 p-3">
            {shown.map((a, n) => {
              const i = n;
              return (
              <View
                key={a.question.question}
                accessibilityLabel={`Question ${i + 1}: ${a.question.question} ${first} answered ${a.question.options[a.choice]}, ${a.correct ? "correct" : `wrong. The answer is ${a.question.options[a.question.answer]}`}`}
                className="flex-row items-start gap-3 rounded-card border border-border bg-surface-low p-3"
              >
                <View
                  className={cn(
                    "h-[28px] w-[28px] items-center justify-center rounded-full border",
                    a.correct ? "border-primary/40 bg-primary-container" : "border-destructive/40 bg-danger-container",
                  )}
                >
                  <Icon name={a.correct ? "check" : "close"} size={14} color={a.correct ? c.primary : c.dangerSoft} />
                </View>
                <View className="flex-1 gap-1">
                  <T v="label" className="text-muted-foreground">
                    Q{i + 1} · {a.question.category}
                  </T>
                  <T v="labelLg">{a.question.question}</T>
                  <T className={a.correct ? "text-primary" : "text-destructive"}>{a.question.options[a.choice]}</T>
                  {a.correct ? null : (
                    <T className="text-muted-foreground">Answer: {a.question.options[a.question.answer]}</T>
                  )}
                </View>
              </View>
            );
            })}
          </Panel>
            )}
          </ShowAll>
        ) : (
          <Panel className="gap-3">
            <View className="flex-row items-center gap-3">
              <View className="h-[44px] w-[44px] items-center justify-center rounded-full border border-border bg-surface-high">
                <Icon name="lock" size={20} color={c.mutedForeground} />
              </View>
              <View className="flex-1">
                <T v="titleMd">Play today's trivia first</T>
                <T className="text-muted-foreground">
                  {first}'s answers show once you've had your own go, so nothing is given away.
                </T>
              </View>
            </View>
            <PillButton size="md" label={lang.ga("Play Tráth na gCeist", "Play the daily trivia")} onPress={() => router.navigate("/trivia")} />
          </Panel>
        )}
      </View>
    </ScrollView>
  );
}
