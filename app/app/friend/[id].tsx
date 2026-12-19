import { router, useLocalSearchParams } from "expo-router";
import { Alert, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glyph } from "@/components/roam/Glyph";
import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { Initials, initialsOf, Panel, PillButton, TopBar } from "@/components/roam/ui";
import { supabase } from "@/lib/supabase";
import { formatNumber, TOTAL_COUNTIES } from "@/lib/game";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

/** A friend's profile: their league row (XP, level, stamps, places). */
export default function FriendScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const roam = useRoam();
  const at = roam.board.findIndex((r) => r.user_id === id);
  const person = at >= 0 ? roam.board[at] : undefined;
  const content = [readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, gap: 24 }];

  if (!person) {
    return (
      <ScrollView className="flex-1 bg-background" contentContainerStyle={content}>
        <TopBar title="Profile" />
        <Panel className="gap-3">
          <T v="titleLg">We couldn't find that roamer</T>
          <T className="text-muted-foreground">They may have left the league. Head back to the standings to pick someone else.</T>
          <PillButton size="md" label="Back to friends" onPress={() => router.replace("/friends")} />
        </Panel>
      </ScrollView>
    );
  }

  const first = person.display_name.split(" ")[0];
  const cheered = roam.cheered.includes(person.user_id);
  const stats = [
    { label: "Total XP", value: formatNumber(Number(person.xp)), tint: "text-foreground" },
    { label: "Stamps", value: `${person.counties} / ${TOTAL_COUNTIES}`, tint: "text-primary" },
    { label: "Places", value: String(person.places), tint: "text-gold" },
    { label: "Friends", value: `#${at + 1}`, tint: "text-gold" },
  ];

  const unfriend = () =>
    Alert.alert(`Remove ${first}?`, "You'll drop out of each other's league.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          const { error } = await supabase.rpc("remove_friend", { p_other: person.user_id });
          if (error) {
            Alert.alert("Friends", error.message);
            return;
          }
          await roam.refresh();
          router.replace("/friends");
        },
      },
    ]);

  return (
    <ScrollView className="flex-1 bg-background" contentContainerStyle={content}>
      <View className="gap-4">
        <TopBar title="Profile" />
        <Panel className="gap-4">
          <View className="flex-row items-center gap-3">
            <Initials text={initialsOf(person.display_name)} tone="gold" size={64} />
            <View className="flex-1">
              <View className="flex-row items-center gap-1.5">
                <Glyph name="harp" size={16} color={c.gold} />
                <T v="label" className="text-primary">
                  Próifíl Taistealaí
                </T>
              </View>
              <T v="headline">{person.display_name}</T>
              <T v="label" className="text-muted-foreground">
                {person.places} {person.places === 1 ? "place" : "places"} visited
              </T>
            </View>
            <View className="flex-row items-center gap-1 rounded-full border border-gold/40 bg-gold-container px-2.5 py-1">
              <Icon name="military_tech" size={14} color={c.gold} filled />
              <T v="mono" className="text-gold">
                Lvl {person.level}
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
          <PillButton
            size="md"
            tone={cheered ? "gold" : "quiet"}
            label={cheered ? "Maith thú! Cheered" : `Cheer ${first}`}
            accessibilityState={{ selected: cheered }}
            onPress={() => {
              tick();
              roam.cheer(person.user_id);
            }}
          />
        </Panel>
      </View>
      {person.is_me ? null : <PillButton size="md" tone="quiet" label={`Remove ${first} as a friend`} onPress={unfriend} />}
    </ScrollView>
  );
}
