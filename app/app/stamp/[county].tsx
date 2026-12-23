import { router, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/roam/Icon";
import { InkStamp } from "@/components/roam/motion";
import { T } from "@/components/roam/T";
import { Panel, PillButton, TopBar } from "@/components/roam/ui";
import { county, countyPlaces, friendStamps, PLACES, PROVINCE_ICON, roamer, stampWhere, TOUR_WHERE } from "@/lib/game";
import { readable } from "@/lib/layout";
import { useLang, useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** One county stamp up close: where it was earned and the challenge behind it, for you or (with `who`) another roamer. */
export default function StampScreen() {
  const params = useLocalSearchParams<{ county: string; who?: string }>();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const roam = useRoam();
  const lang = useLang();
  const home = county(params.county ?? "");
  const person = params.who ? roamer(params.who) : undefined;
  const content = [readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, gap: 16 }];

  if (!home) {
    return (
      <ScrollView className="flex-1 bg-background" contentContainerStyle={content}>
        <TopBar title="Stamp" />
        <Panel className="gap-3">
          <T v="titleLg">We couldn't find that county</T>
          <T className="text-muted-foreground">All 32 counties are in your passport.</T>
          <PillButton size="md" label="Open passport" onPress={() => router.replace("/passport")} />
        </Panel>
      </ScrollView>
    );
  }

  const first = person?.name.split(" ")[0];
  const stamped = person ? friendStamps(person.id).some((x) => x.name === home.name) : roam.stamped.includes(home.name);
  const where = person ? undefined : stampWhere(home, roam.stamped, roam.stampedAt);
  const source = where ? PLACES.find((p) => p.title === where) : undefined;
  const challenges = countyPlaces(home.name);
  // A county can hold over a hundred places: the first few are listed, the map has them all.
  const listed = challenges.slice(0, 8);
  const todo = challenges.find((p) => !roam.completed.includes(p.id)) ?? challenges[0];
  const status = stamped ? (first ? `Stamped by ${first}` : "In your passport") : first ? `${first} hasn't stamped this yet` : "Not stamped yet";

  return (
    <ScrollView className="flex-1 bg-background" contentContainerStyle={content}>
      <TopBar title="Stamp" />

      <Panel className="items-center gap-2 py-6">
        <InkStamp
          stamped={stamped}
          slam={stamped}
          replay
          province={home.province}
          icon={home.icon ?? PROVINCE_ICON[home.province]}
          label={`Co. ${home.name} wax seal. Press it again`}
        />
        <T v="headline" className="mt-2 text-center">
          Co. {home.name}
        </T>
        <T v="italic" className="text-center text-muted-foreground">
          {lang.ga(`${home.irish} · `)}
          {home.province}
        </T>
        <View
          className={cn(
            "mt-1 flex-row items-center gap-1 rounded-full border px-3 py-1",
            stamped ? "border-primary/40 bg-primary-container" : "border-border bg-surface-high",
          )}
        >
          <Icon name={stamped ? "check" : "lock"} size={14} color={stamped ? c.primarySoft : c.mutedForeground} />
          <T v="label" className={stamped ? "text-primary-soft" : "text-muted-foreground"}>
            {status}
          </T>
        </View>
        {stamped && !person ? (
          <PillButton
            size="md"
            tone="gold"
            icon="share"
            label="Share this stamp"
            className="mt-2 self-stretch"
            onPress={() => router.push(`/share?kind=stamp&id=${home.name}`)}
          />
        ) : null}
        {!stamped && !person ? (
          <View className="mt-2 gap-2 self-stretch">
            {todo ? (
              <PillButton size="md" label="Start a challenge here" trailingIcon="arrow_forward" onPress={() => router.push(`/place/${todo.id}`)} />
            ) : null}
            <PillButton
              size="md"
              tone={todo ? "quiet" : "primary"}
              icon="map"
              label={todo ? "Show on map" : "Open the map"}
              onPress={() => router.navigate(todo ? `/explore?q=${encodeURIComponent(home.name)}` : "/explore")}
            />
          </View>
        ) : null}
      </Panel>

      <Panel className="gap-2">
        <T v="label" className="text-primary">
          {stamped ? (first ? `How ${first} earned it` : "How you earned it") : "How to earn it"}
        </T>
        <T v="bodyLg">
          {stamped
            ? where === TOUR_WHERE
              ? "Stamped on Bua's welcome tour, by finding your home county on the map."
              : where
              ? `Stamped at ${where} by completing a challenge there.`
              : `Stamped by completing a challenge in Co. ${home.name}.`
            : challenges.length > 0
              ? `Complete a challenge in Co. ${home.name} to add this stamp to your passport.`
              : `There are no challenges on the map in Co. ${home.name} yet. The stamp unlocks with the first one.`}
        </T>
        {stamped && source?.challenge ? (
          <View className="gap-1 border-t border-border pt-2">
            <T v="labelLg">{source.challenge.title}</T>
            <T className="text-muted-foreground">{source.challenge.task}</T>
            <T v="label" className="text-muted-foreground">
              {source.challenge.method}
            </T>
          </View>
        ) : null}
        {stamped && source ? (
          <View className="flex-row items-center justify-between border-t border-border pt-2">
            <T v="label" className="text-muted-foreground">
              Stamp reward
            </T>
            <T v="mono" className="text-gold">
              +{source.xp} XP
            </T>
          </View>
        ) : null}
      </Panel>

      {challenges.length > 0 ? (
        <View className="gap-3">
          <T v="titleLg">Challenges in Co. {home.name}</T>
          <Panel className="p-0">
            {listed.map((p, i) => (
              <Pressable
                key={p.id}
                accessibilityRole="link"
                accessibilityLabel={`${p.title}, ${p.xp} XP. Open this place`}
                onPress={() => router.push(`/place/${p.id}`)}
                className={cn(
                  "min-h-[60px] flex-row items-center gap-3 px-3 py-2.5 active:bg-surface-high",
                  i > 0 && "border-t border-border",
                )}
              >
                <View className="h-[36px] w-[36px] items-center justify-center rounded-full border border-primary/30 bg-primary-container">
                  <Icon name={p.icon} size={18} color={c.primary} filled />
                </View>
                <View className="flex-1">
                  <T v="labelLg">{p.title}</T>
                  <T v="label" className="text-muted-foreground">
                    {p.title === where ? "Where this stamp was earned" : roam.completed.includes(p.id) ? "You've checked in here" : `+${p.xp} XP`}
                  </T>
                </View>
                <Icon name="chevron_right" size={16} color={c.mutedForeground} />
              </Pressable>
            ))}
          </Panel>
          {challenges.length > listed.length ? (
            <PillButton
              size="md"
              tone="quiet"
              icon="map"
              label={`See all ${challenges.length} on the map`}
              onPress={() => router.navigate(`/explore?q=${encodeURIComponent(home.name)}`)}
            />
          ) : null}
        </View>
      ) : null}
    </ScrollView>
  );
}
