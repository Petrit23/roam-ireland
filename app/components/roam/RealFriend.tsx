import { router } from "expo-router";
import { useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glyph } from "@/components/roam/Glyph";
import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { Initials, Panel, PillButton, TopBar } from "@/components/roam/ui";
import { type Friend, formatNumber, friendRank, TOTAL_COUNTIES } from "@/lib/game";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useLang, useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

/** A real friend's profile: only what the server shares about them, which is their check-in XP, stamps and places. */
export function RealFriend({ person }: { person: Friend }) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const roam = useRoam();
  const lang = useLang();
  const [busy, setBusy] = useState(false);
  const row = roam.boardFriends.some((f) => f.id === person.id);
  const first = person.name.split(" ")[0];
  const cheered = roam.cheered.includes(person.id);
  const spent = roam.cheersLeft === 0;
  const rank = friendRank(person.xp, [...roam.boardFriends.filter((f) => f.id !== person.id && f.xp > person.xp)]);
  const place = rank + (roam.leagueXp > person.xp ? 1 : 0);

  const run = async (work: () => Promise<void>, leave: boolean) => {
    setBusy(true);
    try {
      await work();
      if (leave) router.replace("/friends");
    } catch (e) {
      Alert.alert("Friends", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = () =>
    Alert.alert(`Remove ${first}?`, "You'll drop out of each other's league.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => run(() => roam.removeFriend(person.id), true) },
    ]);

  const stats = [
    { label: "Check-in XP", value: formatNumber(person.xp), tint: "text-foreground" },
    { label: "Stamps", value: `${person.stamps} / ${TOTAL_COUNTIES}`, tint: "text-primary" },
    { label: "Friends", value: `#${place}`, tint: "text-gold" },
  ];

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={[readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, gap: 24 }]}
    >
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
          </View>
          {row ? <Icon name="check" size={20} color={c.primary} /> : null}
        </View>
        {row ? (
          <>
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
              tone="quiet"
              label={cheered ? `Cheered ${first} today` : spent ? "No cheers left today" : `Cheer ${first}`}
              disabled={cheered || spent}
              onPress={() => {
                if (roam.cheer(person.id)) success();
              }}
            />
          </>
        ) : (
          <>
            <T v="label" className="text-muted-foreground">
              {first} wants to be friends.
            </T>
            <View className="flex-row gap-2">
              <PillButton size="md" className="flex-1 px-3" label="Accept" disabled={busy} onPress={() => run(() => roam.answerRequest(person.id, true), false)} />
              <PillButton size="md" tone="quiet" className="flex-1 px-3" label="Decline" disabled={busy} onPress={() => run(() => roam.answerRequest(person.id, false), true)} />
            </View>
          </>
        )}
      </Panel>
      {row ? <PillButton size="md" tone="quiet" icon="person_remove" label={`Remove ${first} as a friend`} disabled={busy} onPress={remove} /> : null}
    </ScrollView>
  );
}
