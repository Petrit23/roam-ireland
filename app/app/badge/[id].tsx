import { router, useLocalSearchParams } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BadgePin } from "@/components/roam/BadgePin";
import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { Panel, PillButton, TopBar } from "@/components/roam/ui";
import { badge, badgeProgress, badgeStep, friendBadges, hasBadge, place, roamer, TOTAL_COUNTIES } from "@/lib/game";
import { readable } from "@/lib/layout";
import { useLang, useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** One badge up close: what it is and how it was earned, for you or (with `who`) for another roamer. */
export default function BadgeScreen() {
  const { id, who } = useLocalSearchParams<{ id: string; who?: string }>();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const roam = useRoam();
  const lang = useLang();
  const b = badge(id ?? "");
  const person = who ? roamer(who) : undefined;
  const content = [readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, gap: 16 }];

  if (!b) {
    return (
      <ScrollView className="flex-1 bg-background" contentContainerStyle={content}>
        <TopBar title="Badge" />
        <Panel className="gap-3">
          <T v="titleLg">We couldn't find that badge</T>
          <T className="text-muted-foreground">Your badges are all in your passport.</T>
          <PillButton size="md" label="Open passport" onPress={() => router.replace("/passport")} />
        </Panel>
      </ScrollView>
    );
  }

  const first = person?.name.split(" ")[0];
  const earned = person ? friendBadges(person.id).some((x) => x.id === b.id) : hasBadge(b.id, roam.badges, roam.stamped.length);
  const progress = b.id === "all-ireland" ? `${roam.stamped.length} / ${TOTAL_COUNTIES} counties`
      : (badgeProgress(b.id, { streak: roam.streak, words: roam.words, right: roam.rightAnswers }) ?? b.progress);
  const spot = b.placeId ? place(b.placeId) : undefined;
  const step = !earned && !person ? badgeStep(b) : undefined;
  const status = earned ? (first ? `Earned by ${first}` : "You've earned this") : first ? `${first} hasn't earned this yet` : "Not earned yet";

  return (
    <ScrollView className="flex-1 bg-background" contentContainerStyle={content}>
      <TopBar title="Badge" />

      <Panel className="items-center gap-2 py-6">
        <BadgePin size={136} badge={b} earned={earned} />
        <T v="headline" className="mt-2 text-center">
          {b.name}
        </T>
        <T v="italic" className="text-center text-muted-foreground">
          {lang.plain(b.sub)}
        </T>
        <View
          className={cn(
            "mt-1 flex-row items-center gap-1 rounded-full border px-3 py-1",
            earned ? "border-primary/40 bg-primary-container" : "border-border bg-surface-high",
          )}
        >
          <Icon name={earned ? "check" : "lock"} size={14} color={earned ? c.primarySoft : c.mutedForeground} />
          <T v="label" className={earned ? "text-primary-soft" : "text-muted-foreground"}>
            {status}
          </T>
        </View>
        {earned && !person ? (
          <PillButton
            size="md"
            tone="gold"
            icon="share"
            label="Share this badge"
            className="mt-2 self-stretch"
            onPress={() => router.push(`/share?kind=badge&id=${b.id}`)}
          />
        ) : null}
      </Panel>

      <Panel className="gap-2">
        <T v="label" className="text-primary">
          {earned ? (first ? `How ${first} earned it` : "How you earned it") : "How to earn it"}
        </T>
        <T v="bodyLg">{lang.plain(earned ? b.earned : b.how)}</T>
        {!earned && !person && progress ? (
          <View className="flex-row items-center justify-between border-t border-border pt-2">
            <T v="label" className="text-muted-foreground">
              Your progress
            </T>
            <T v="mono" className="text-gold">
              {progress}
            </T>
          </View>
        ) : null}
        {b.xp ? (
          <View className="flex-row items-center justify-between border-t border-border pt-2">
            <T v="label" className="text-muted-foreground">
              Bonus
            </T>
            <T v="mono" className="text-gold">
              +{b.xp} XP
            </T>
          </View>
        ) : null}
      </Panel>

      <Panel className="gap-2">
        <T v="label" className="text-primary">
          About this badge
        </T>
        <T className="text-muted-foreground">{lang.plain(b.about)}</T>
      </Panel>

      {spot ? (
        <PillButton
          size="md"
          tone={earned && !person ? "quiet" : "primary"}
          label={`Open ${spot.title}`}
          trailingIcon="arrow_forward"
          onPress={() => router.push(`/place/${spot.id}`)}
        />
      ) : null}
      {step === "quiz" ? (
        roam.quizPlayed ? (
          <T v="label" className="text-center text-muted-foreground">
            You've played today's quiz. Your next go is tomorrow.
          </T>
        ) : (
          <PillButton size="md" label="Play today's quiz" trailingIcon="arrow_forward" onPress={() => router.navigate("/trivia")} />
        )
      ) : null}
      {step === "word" ? (
        lang.english ? (
          <T v="label" className="text-center text-muted-foreground">
            Irish words are hidden while English only is on. Switch it off on your profile to collect them.
          </T>
        ) : roam.wordCollected ? (
          <T v="label" className="text-center text-muted-foreground">
            You've collected today's word. The next one is tomorrow.
          </T>
        ) : (
          <PillButton size="md" label="Open today's word" trailingIcon="arrow_forward" onPress={() => router.push("/word")} />
        )
      ) : null}
      {step === "tour" ? <PillButton size="md" label="Take the welcome tour" trailingIcon="arrow_forward" onPress={() => router.push("/onboarding")} /> : null}
      {step === "leaderboard" ? (
        <PillButton size="md" icon="emoji_events" label="Open the leaderboard" onPress={() => router.navigate("/friends")} />
      ) : null}
      {step === "map" ? <PillButton size="md" icon="map" label="Open the map" onPress={() => router.navigate("/explore")} /> : null}
    </ScrollView>
  );
}
