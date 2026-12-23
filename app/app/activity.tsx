import { router } from "expo-router";
import { FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useNow } from "@/components/native/useNow";
import { FeedRow } from "@/components/roam/FeedRow";
import { T } from "@/components/roam/T";
import { Panel, PillButton, TopBar } from "@/components/roam/ui";
import { friendsToday } from "@/lib/game";
import { readable } from "@/lib/layout";
import { useLang, useRoam } from "@/lib/store";

/** Everything your friends have done today, newest first. */
export default function ActivityScreen() {
  const insets = useSafeAreaInsets();
  const lang = useLang();
  const roam = useRoam();
  const items = friendsToday(useNow("minute"), lang.english, roam.boardFriends.map((f) => f.id));

  return (
    <FlatList
      className="flex-1 bg-background"
      data={items}
      keyExtractor={(item) => item.id}
      contentContainerStyle={[readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 }]}
      ListHeaderComponent={
        <View className="gap-4 pb-4">
          <TopBar title="Activity" />
          <View className="gap-1">
            <T v="headline">Today with your friends</T>
            <T className="text-muted-foreground">
              {items.length === 0 ? "Stamps, badges and trivia scores from today." : `${items.length} ${items.length === 1 ? "thing" : "things"} so far today, newest first.`}
            </T>
          </View>
        </View>
      }
      renderItem={({ item, index }) => (
        <FeedRow
          item={item}
          className={
            // The rows read as one panel: the first and last carry its rounded ends.
            `border-x border-border bg-card ${index === 0 ? "rounded-t-hero border-t" : ""} ${index === items.length - 1 ? "rounded-b-hero border-b" : ""}`
          }
          divided={index > 0}
        />
      )}
      ListEmptyComponent={
        <Panel className="gap-3">
          <T v="titleLg">Nothing yet today</T>
          <T className="text-muted-foreground">When a friend collects a stamp, earns a badge or plays the daily trivia, it shows up here.</T>
          <PillButton size="md" label="See your friends" onPress={() => router.navigate("/friends")} />
        </Panel>
      }
    />
  );
}
