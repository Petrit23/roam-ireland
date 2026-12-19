import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Redirect, router } from "expo-router";
import { ScrollView, Share, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { CircleButton, finnCelebrate, Panel, PillButton, XpBadge } from "@/components/roam/ui";
import { useToast } from "@/components/ui/Toast";
import { passportPercent, TOTAL_COUNTIES } from "@/lib/game";
import { countyByName } from "@/lib/places";
import { readable } from "@/lib/layout";
import { useReduceMotion } from "@/lib/motion";
import { useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

export default function CompletionScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const roam = useRoam();
  const toast = useToast();
  const still = useReduceMotion();
  const reward = roam.lastCheckIn;
  const p = reward ? roam.place(reward.placeId) : undefined;

  if (!reward || !p) return <Redirect href="/" />;

  const home = countyByName(p.county);
  const newBadges = roam.badgeList.filter((b) => reward.newBadges.includes(b.code));
  const count = roam.stamped.length;
  const percent = passportPercent(count);
  const title = reward.newStamp ? `${p.county} stamp unlocked!` : "Challenge complete!";

  const share = async () => {
    try {
      await Share.share({
        message: reward.newStamp
          ? `I just stamped Co. ${p.county} at ${p.title} on Irish Roam. ${count}/${TOTAL_COUNTIES} counties so far!`
          : `I just checked in at ${p.title} on Irish Roam for +${reward.total} XP.`,
      });
    } catch {
      toast.show({ message: "Sharing isn't available here" });
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={[readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16, gap: 20, flexGrow: 1 }]}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-1.5 rounded-full border border-primary/40 bg-primary-container px-3 py-1.5">
          <Icon name="verified" size={16} color={c.primary} />
          <T v="label" className="text-primary">
            Maith thú! · Checked in
          </T>
        </View>
        <CircleButton icon="close" label="Close and go Home" onPress={() => router.dismissTo("/")} />
      </View>

      <View className="items-center gap-2 pt-4">
        <Animated.View entering={still ? undefined : ZoomIn.springify().damping(14)} style={{ alignItems: "center" }}>
          <LinearGradient
            colors={[c.primary, c.gold]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ width: 144, height: 144, borderRadius: 72, padding: 4 }}
          >
            <View className="flex-1 overflow-hidden rounded-full border-2 border-background bg-foreground">
              <Image source={finnCelebrate} style={{ flex: 1 }} contentFit="cover" accessibilityLabel="Finn the puffin celebrating" />
            </View>
          </LinearGradient>
          <View className="-mt-4 rounded-full bg-gold px-3 py-1">
            <T v="mono" className="text-gold-foreground">
              +{reward.total} XP
            </T>
          </View>
        </Animated.View>
        <T v="label" className="pt-1 text-gold">
          Comhghairdeas! · Grand Job!
        </T>
        <T v="display" className="text-center">
          {title}
        </T>
        <T v="bodyLg" className="text-center text-muted-foreground">
          {reward.newStamp
            ? `Your check-in at ${p.title} is stamped in your Irish Passport.`
            : `Your check-in at ${p.title} is in the book.`}
        </T>
      </View>

      <Panel className="gap-3">
        <View className="flex-row items-center gap-3">
          <View className="h-[64px] w-[64px] items-center justify-center rounded-control border border-gold/50 bg-gold-container" style={{ transform: [{ rotate: "-4deg" }] }}>
            <Icon name={home?.icon ?? p.icon} size={22} color={c.gold} filled />
            <T v="monoSm" className="text-gold">
              {home?.code ?? p.county.slice(0, 2).toUpperCase()}
            </T>
          </View>
          <View className="flex-1">
            <T v="label" className="text-primary">
              {reward.newStamp ? "New Passport Stamp" : "Challenge"}
            </T>
            <T v="titleLg">
              Co. {p.county}
              {home && roam.prefs.gaeilge ? ` · ${home.irish}` : ""}
            </T>
            <T v="label" className="text-muted-foreground">
              {p.title}
            </T>
          </View>
          <XpBadge label={`+${reward.stampXp} XP`} />
        </View>
        {newBadges.map((b) => (
          <View key={b.code} className="flex-row items-center gap-3 border-t border-border pt-3">
            <View className="h-[40px] w-[40px] items-center justify-center rounded-full border border-primary/30 bg-primary-container">
              <Icon name="emoji_events" size={20} color={c.primary} />
            </View>
            <View className="flex-1">
              <T v="labelLg">{b.name} Badge</T>
              <T v="label" className="text-muted-foreground">
                {b.description}
              </T>
            </View>
            <T v="monoSm" className="text-gold">
              New
            </T>
          </View>
        ))}
        <View className="gap-2 border-t border-border pt-3">
          <View className="flex-row items-center justify-between">
            <T v="labelLg">32-County Passport</T>
            <T v="mono" className="text-primary">
              {count} / {TOTAL_COUNTIES} · {percent}%
            </T>
          </View>
          <View className="h-[8px] overflow-hidden rounded-full bg-surface-highest">
            <View className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
          </View>
        </View>
      </Panel>

      <View className="flex-1 justify-end gap-2">
        <PillButton tone="gold" icon="share" label="Share stamp card" onPress={share} />
        <View className="flex-row gap-2">
          <PillButton
            className="flex-1"
            label="View Passport"
            onPress={() => {
              router.dismissTo("/");
              router.navigate("/passport");
            }}
          />
          <PillButton className="flex-1" tone="quiet" label="Back to Home" onPress={() => router.dismissTo("/")} />
        </View>
      </View>
    </ScrollView>
  );
}
