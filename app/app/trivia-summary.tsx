import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Share, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glyph } from "@/components/roam/Glyph";
import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { Avatar, finnCelebrate, Panel, PillButton, SectionTitle, TopBar } from "@/components/roam/ui";
import { useToast } from "@/components/ui/Toast";
import { QUESTIONS, summarize } from "@/lib/game";
import { readable } from "@/lib/layout";
import { useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

export default function TriviaSummaryScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const roam = useRoam();
  const toast = useToast();
  const [review, setReview] = useState(0);

  const run = roam.lastQuiz ?? { results: [], seconds: [], xp: 0 };
  const s = summarize(run);
  const meAt = roam.board.findIndex((r) => r.is_me);
  const rank = meAt + 1;
  const aheadRow = meAt > 0 ? roam.board[meAt - 1] : undefined;
  const ahead = aheadRow ? { xp: Number(aheadRow.xp), name: aheadRow.display_name } : undefined;
  const q = QUESTIONS[review];
  const ok = run.results[review];

  const stats = [
    { label: "Accuracy", value: `${s.accuracy}%`, tint: "text-foreground" },
    { label: "Avg Time", value: `${s.avgSeconds}s`, tint: "text-primary" },
    { label: "Best Streak", value: `${s.bestStreak} in a row`, tint: "text-gold" },
  ];
  // Trivia milestones, worked out on this phone from your quiz history.
  const perfect = s.total > 0 && s.score === s.total;
  const swift = s.total > 0 && s.avgSeconds <= 6;
  const badges: { name: string; sub: string; icon?: string; earned: boolean; gold?: boolean }[] = [
    { name: "Seanchaí", sub: s.total ? "Unlocked!" : "Play once", earned: s.total > 0 },
    { name: "Swift Puffin", sub: swift ? "Tapaidh" : "Avg ≤ 6s", icon: "bolt", earned: swift, gold: true },
    { name: "Scholar", sub: `${Math.min(roam.streak, 3)} / 3 days`, icon: "menu_book", earned: roam.streak >= 3 },
    { name: "High King", sub: perfect ? "Unlocked!" : `${s.score} / ${s.total || 10}`, icon: "workspace_premium", earned: perfect, gold: true },
    { name: "Gaeilgeoir", sub: roam.wordCollected ? "Word learnt" : "Word of the day", icon: "translate", earned: roam.wordCollected },
    { name: "Celtic Sage", sub: `${Math.min(roam.quizXp, 1000)} / 1000 XP`, icon: "auto_awesome", earned: roam.quizXp >= 1000 },
  ];

  const share = async () => {
    try {
      await Share.share({
        message: `I scored ${s.score}/${s.total} (+${run.xp} XP) on Tráth na gCeist in Irish Roam${rank ? ` and I'm #${rank} in the Emerald League` : ""}!`,
      });
    } catch {
      toast.show({ message: "Sharing isn't available here" });
    }
  };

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
                  {roam.quizPlayed ? "Comhghairdeas! · Tráth na gCeist" : "Last time · Tráth na gCeist"}
                </T>
              </View>
              <T v="headline">
                {s.score} / {s.total} Correct
              </T>
              <T v="italic" className="text-muted-foreground" style={{ fontSize: 12, lineHeight: 16 }}>
                {s.score >= 7 ? "Finn says you know your boreens!" : "Finn says the boreens are waiting for another go."}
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
                  key={QUESTIONS[i].question}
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
          title="Badges · Suaitheantais"
          trailing={
            <T v="mono" className="text-gold">
              {badges.filter((b) => b.earned).length} / {badges.length} unlocked
            </T>
          }
        />
        <View className="flex-row flex-wrap gap-2">
          {badges.map((b) => (
            <View
              key={b.name}
              accessibilityLabel={`${b.name}, ${b.earned ? "unlocked" : b.sub}`}
              style={{ flexBasis: "30%" }}
              className={cn(
                "min-h-[112px] flex-grow items-center justify-center gap-1 rounded-hero border p-2",
                b.earned ? "border-border bg-card" : "border-dashed border-border bg-surface-low",
              )}
            >
              <View
                className={cn(
                  "h-[48px] w-[48px] items-center justify-center rounded-full border",
                  !b.earned ? "border-border bg-card" : b.gold ? "border-gold/50 bg-gold-container" : "border-primary/40 bg-primary-container",
                )}
              >
                {b.icon ? (
                  <Icon name={b.icon} size={22} color={!b.earned ? c.outline : b.gold ? c.gold : c.primary} filled={b.earned} />
                ) : (
                  <Glyph name="seanchai" size={24} color={c.primary} />
                )}
              </View>
              <T v="labelLg" className={cn("text-center", b.earned ? "" : "text-muted-foreground")}>
                {b.name}
              </T>
              <T v={b.earned ? "label" : "monoSm"} className={cn("text-center", b.earned ? "text-primary" : "text-muted-foreground")}>
                {b.sub}
              </T>
            </View>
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
              #{rank || "–"} Emerald League
            </T>
          </View>
          <T className="text-muted-foreground">
            {ahead ? `${ahead.xp - roam.xp + 1} XP more puts you ahead of ${ahead.name.split(" ")[0]}.` : "You're top of the league. Hold on to it!"}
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
        <PillButton tone="gold" icon="share" label={`Share Score · ${s.score}/${s.total} on Tráth na gCeist!`} onPress={share} />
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
