import * as Linking from "expo-linking";
import { router, useLocalSearchParams } from "expo-router";
import { FlatList, Pressable, Share, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CountyFlag } from "@/components/roam/CountyFlag";
import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { Initials, Panel, PillButton, TopBar } from "@/components/roam/ui";
import { useToast } from "@/components/ui/Toast";
import { circleBoard, formatNumber, ordinal } from "@/lib/game";
import { readable } from "@/lib/layout";
import { useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** One private circle: its board, and the code and link that bring people in. */
export default function CircleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const roam = useRoam();
  const toast = useToast();
  const circle = roam.circles.find((x) => x.id === id);

  if (!circle) {
    return (
      <View className="flex-1 bg-background" style={{ padding: 16, paddingTop: insets.top + 8, gap: 16 }}>
        <TopBar title="Circle" />
        <Panel className="gap-3">
          <T v="titleLg">You're not in this circle</T>
          <T className="text-muted-foreground">Join it with its code or invite link, or go back to your circles.</T>
          <PillButton size="md" label="Join with a code" onPress={() => router.replace("/circle/join")} />
          <PillButton size="md" tone="quiet" label="Back to Friends" onPress={() => router.navigate("/friends")} />
        </Panel>
      </View>
    );
  }

  const rows = circleBoard(circle, { xp: roam.weekXp, name: roam.name, county: roam.county }, roam.weekly);
  const mine = rows.find((r) => r.you);
  const link = Linking.createURL("/circle/join", { queryParams: { code: circle.code } });

  const invite = async () => {
    try {
      await Share.share({ message: `Join my circle "${circle.name}" on Bua: ${link}\nOr enter the code ${circle.code}.` });
    } catch {
      toast.show({ message: `The code is ${circle.code}` });
    }
  };

  const leave = () => {
    roam.leaveCircle(circle.id);
    router.navigate("/friends");
    toast.show({ message: `Left ${circle.name}`, action: { label: "Undo", onPress: () => roam.rejoinCircle(circle) } });
  };

  return (
    <FlatList
      className="flex-1 bg-background"
      data={rows}
      keyExtractor={(r) => r.id}
      contentContainerStyle={[readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, gap: 8 }]}
      ListHeaderComponent={
        <View className="gap-4 pb-2">
          <TopBar title="Circle" />
          <View className="gap-1">
            <T v="headline">{circle.name}</T>
            <T className="text-muted-foreground">
              {rows.length === 1
                ? "Just you so far. Share the invite to bring people in."
                : `${rows.length} members. You're ${ordinal(mine?.rank ?? 1)} this week.`}
            </T>
          </View>
          <Panel className="gap-3">
            <View className="flex-row items-center justify-between gap-3">
              <T v="label" className="text-muted-foreground">
                Circle code
              </T>
              <T v="figure" selectable className="text-gold" style={{ fontSize: 20, lineHeight: 26, letterSpacing: 1 }}>
                {circle.code}
              </T>
            </View>
            <PillButton size="md" tone="gold" icon="share" label="Share invite link" onPress={invite} />
          </Panel>
          <T v="titleLg">Weekly board</T>
        </View>
      }
      renderItem={({ item: r }) => (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${ordinal(r.rank)}: ${r.name}, ${formatNumber(r.xp)} XP. ${r.you ? "See your profile" : "See their profile"}`}
          onPress={() => router.push(r.you ? "/profile" : `/friend/${r.id}`)}
          className={cn(
            "min-h-[60px] flex-row items-center gap-3 rounded-card border px-3 py-2 active:bg-surface-highest",
            r.you ? "border-primary/50 bg-surface-high" : "border-border bg-card",
          )}
        >
          <T v="mono" className={cn("w-[28px]", r.rank === 1 ? "text-gold" : "text-muted-foreground")}>
            #{r.rank}
          </T>
          <Initials text={r.initials} tone={r.tone} />
          <View className="flex-1">
            <T v="labelLg">{r.name}</T>
            <View className="flex-row items-center gap-1.5">
              <CountyFlag county={r.county} />
              <T v="label" className="flex-1 text-muted-foreground" style={{ fontFamily: "Inter_400Regular" }}>
                Co. {r.county}
              </T>
            </View>
          </View>
          <T v="mono">{formatNumber(r.xp)} XP</T>
          <Icon name="chevron_right" size={16} color={c.mutedForeground} />
        </Pressable>
      )}
      ListFooterComponent={
        <View className="pt-6">
          <PillButton size="md" tone="quiet" label={circle.owner && rows.length === 1 ? "Delete circle" : "Leave circle"} onPress={leave} />
        </View>
      }
    />
  );
}
