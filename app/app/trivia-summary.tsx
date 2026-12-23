import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glyph } from "@/components/roam/Glyph";
import { BadgePin } from "@/components/roam/BadgePin";
import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { Avatar, finnCelebrate, Panel, PillButton, SectionTitle, TopBar } from "@/components/roam/ui";
import { badge, badgeProgress, friendRank, QUIZ_LENGTH, runQuestions, summarize } from "@/lib/game";
import { readable } from "@/lib/layout";
import { useLang, useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

export default function TriviaSummaryScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const roam = useRoam();
  const lang = useLang();
  const [review, setReview] = useState(0);

  const run = roam.lastQuiz;
  const s = summarize(run);
  const rank = friendRank(roam.leagueXp, roam.boardFriends);
  const questions = runQuestions(run);
  const q = questions[review];
  const ok = run.results[review];

  const stats = [
    { label: "Accuracy", value: `${s.accuracy}%`, tint: "text-foreground" },
    { label: "Avg Time", value: `${s.avgSeconds}s`, tint: "text-primary" },
    { label: "Best Streak", value: `${s.bestStreak} in a row`, tint: "text-gold" },
  ];
  const tally = { streak: roam.streak, words: roam.words, right: roam.rightAnswers };
  const counted = (id: string, name: string) => {
    const earned = roam.badges.includes(id);
    return { id, name, sub: earned ? "Unlocked!" : (badgeProgress(id, tally) ?? ""), earned };
  };
  const badges: { id: string; name: string; sub: string; earned: boolean }[] = [
    { id: "seanchai", name: "Seanchaí", sub: roam.badges.includes("seanchai") ? "Unlocked!" : "Finish a round", earned: roam.badges.includes("seanchai") },
    { id: "swift-puffin", name: "Swift Puffin", sub: lang.ga("Tapaidh", "Fast"), earned: roam.badges.includes("swift-puffin") },
    counted("scholar", "Scholar"),
    { id: "high-king", name: "High King", sub: roam.badges.includes("high-king") ? "Unlocked!" : `${QUIZ_LENGTH} / ${QUIZ_LENGTH}`, earned: roam.badges.includes("high-king") },
    counted("gaeilgeoir", "Gaeilgeoir"),
    counted("celtic-sage", "Celtic Sage"),
  ];

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={[readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, gap: 24 }]}
    >
      <View className="gap-4">
        <TopBar title="Summary" />
        <Panel className="gap-4">
          <View className="flex-row items-center gap-3">
            <Avatar source={finnCelebrate} size={72} />
            <View className="flex-1">
              <View className="flex-row items-center gap-1.5">
                <Glyph name="harp" size={16} color={c.gold} />
                <T v="label" className="flex-1 text-primary">
                  {roam.quizPlayed
                    ? lang.ga("Comhghairdeas! · Tráth na gCeist", "Congratulations! · Daily Trivia")
                    : lang.ga("Last time · Tráth na gCeist", "Last time · Daily Trivia")}
                </T>
              </View>
              <T v="headline">
                {s.score} / {s.total} Correct
              </T>
              <T v="italic" className="text-muted-foreground" style={{ fontSize: 12, lineHeight: 16 }}>
                {s.score >= 7 ? "Bua says you know your boreens!" : "Bua says the boreens are waiting for another go."}
              </T>
            </View>
            <View className="flex-row items-center gap-1 rounded-full border border-gold/40 bg-gold-container px-2.5 py-1">
              <Icon name="auto_awesome" size={14} color={c.gold} filled />
              <T v="mono" className="text-gold">
                +{run.xp} XP
              </T>
            </View>
          </View>
          <View className="flex-row gap-2">
            {stats.map((st) => (
              <View key={st.label} className="min-h-[60px] flex-1 items-center justify-center rounded-card border border-border bg-surface-high px-1 py-2">
                <T v="label" className="text-muted-foreground">
                  {st.label}
                </T>
                <T v="mono" className={cn("text-center", st.tint)} style={{ fontSize: 14, lineHeight: 20 }}>
                  {st.value}
                </T>
              </View>
            ))}
          </View>
          <View className="gap-2">
            <T v="label" className="text-muted-foreground">
              Tap a question to review lore:
            </T>
            <View className="flex-row gap-1">
              {run.results.map((right, i) => (
                <Pressable
                  key={questions[i].question}
                  accessibilityRole="button"
                  accessibilityLabel={`Question ${i + 1}, ${right ? "correct" : "missed"}`}
                  accessibilityState={{ selected: review === i }}
                  hitSlop={{ top: 8, bottom: 8 }}
                  onPress={() => setReview(i)}
                  className={cn(
                    "h-[32px] flex-1 items-center justify-center rounded-full border",
                    right ? "border-primary/40 bg-primary/20" : "border-destructive/40 bg-danger-container",
                    review === i && "border-2 border-gold",
                  )}
                >
                  <T v="monoSm" className={right ? "text-primary" : "text-danger-soft"}>
                    {i + 1}
                  </T>
                </Pressable>
              ))}
            </View>
            <View className="gap-1 rounded-card border border-border bg-surface-high p-3">
              <T v="label" className={ok ? "text-primary" : "text-destructive"}>
                Q{review + 1} · {q.category}
              </T>
              <T className="text-muted-foreground">{q.fact}</T>
            </View>
          </View>
        </Panel>
      </View>

      <View className="gap-3">
        <SectionTitle
          title={lang.ga("Badges · Suaitheantais", "Badges")}
          trailing={
            <T v="mono" className="text-gold">
              {badges.filter((b) => b.earned).length} / {badges.length} unlocked
            </T>
          }
        />
        <View className="flex-row flex-wrap gap-2">
          {badges.map((b) => (
            <Pressable
              key={b.name}
              accessibilityRole="link"
              accessibilityLabel={`${b.name}, ${b.earned ? "unlocked" : b.sub}. See how it's earned`}
              onPress={() => router.push(`/badge/${b.id}`)}
              style={{ flexBasis: "30%" }}
              className={cn(
                "min-h-[112px] flex-grow items-center justify-center gap-1 rounded-hero border p-2 active:bg-surface-high",
                b.earned ? "border-border bg-card" : "border-dashed border-border bg-surface-low",
              )}
            >
              <BadgePin size={56} badge={badge(b.id) ?? { glyph: "spark" }} earned={b.earned} />
              <T v="labelLg" className={cn("text-center", b.earned ? "" : "text-muted-foreground")}>
                {b.name}
              </T>
              <T v={b.earned ? "label" : "monoSm"} className={cn("text-center", b.earned ? "text-primary" : "text-muted-foreground")}>
                {b.sub}
              </T>
            </Pressable>
          ))}
        </View>
      </View>

      <Panel className="gap-3">
        <View className="flex-row items-center gap-3">
        <View className="h-[44px] w-[44px] items-center justify-center rounded-full border border-gold/40 bg-gold-container">
          <Icon name="trending_up" size={20} color={c.gold} />
        </View>
        <View className="flex-1 gap-1">
          <View className="self-start rounded-full border border-gold/40 bg-gold-container px-2 py-0.5">
            <T v="mono" className="text-gold">
              {roam.boardFriends.length ? `#${rank} among friends` : "Friends league"}
            </T>
          </View>
          <T className="text-muted-foreground">
            Quiz XP counts toward your level. Check in at places to climb the friends board.
          </T>
        </View>
        </View>
        <PillButton
          size="md"
          tone="quiet"
          label="Leaderboard"
          trailingIcon="arrow_forward"
          onPress={() => {
            router.dismissTo("/");
            router.navigate("/friends");
          }}
        />
      </Panel>

      <View className="gap-2">
        <PillButton tone="gold" icon="share" label={`Share score card · ${s.score}/${s.total}`} onPress={() => router.push("/share?kind=quiz")} />
        <PillButton
          tone="quiet"
          icon="book_2"
          label="View Badges in Passport"
          onPress={() => {
            router.dismissTo("/");
            router.navigate("/passport");
          }}
        />
      </View>
    </ScrollView>
  );
}
