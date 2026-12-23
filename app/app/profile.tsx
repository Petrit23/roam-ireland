import { router } from "expo-router";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CountyFlag } from "@/components/roam/CountyFlag";
import { Glyph } from "@/components/roam/Glyph";
import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { Initials, Panel, PillButton, SectionTitle, TopBar } from "@/components/roam/ui";
import { useToast } from "@/components/ui/Toast";
import { canBuyFreeze, county, formatNumber, initialsOf, FREEZE_COST, FREEZE_LIMIT, friendRank, levelProgress, nextFreezeIn, TOTAL_COUNTIES } from "@/lib/game";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { type RoamState, useLang, useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const prefs: { key: keyof RoamState["prefs"]; title: string; detail: string }[] = [
  { key: "location", title: "Foreground Location Only", detail: "Only check GPS when stamping a landmark" },
  { key: "reminder", title: "Daily Trivia Reminder", detail: "Tráth na gCeist nudge at 18:00" },
  { key: "light", title: "Light mode", detail: "A bright look for daytime, instead of the dark one" },
  { key: "english", title: "English only", detail: "Hide Irish words and place names across the app" },
];

export default function ProfileScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const roam = useRoam();
  const lang = useLang();

  const level = levelProgress(roam.xp);
  const toast = useToast();
  const full = roam.freezes >= FREEZE_LIMIT;
  const wait = nextFreezeIn(roam.streak);
  const stats = [
    { label: "Total XP", value: formatNumber(roam.xp), tint: "text-foreground" },
    { label: "Stamps", value: `${roam.stamped.length} / ${TOTAL_COUNTIES}`, tint: "text-primary" },
    { label: "Friends", value: roam.boardFriends.length ? `#${friendRank(roam.leagueXp, roam.boardFriends)}` : "–", tint: "text-gold" },
  ];

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={[readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, gap: 24 }]}
    >
      <View className="gap-4">
        <TopBar title="Profile" />
        <Panel className="gap-4">
          <View className="flex-row items-center gap-3">
            <Initials text={initialsOf(roam.name)} size={64} label="Your profile picture" />
            <View className="flex-1">
              <View className="flex-row items-center gap-1.5">
                <Glyph name="harp" size={16} color={c.gold} />
                <T v="label" className="text-primary">
                  {lang.ga("Próifíl Taistealaí", "Traveller Profile")}
                </T>
              </View>
              <T v="headline">{roam.name}</T>
              <T v="mono" className="text-primary">
                @{roam.handle}
              </T>
              <T v="label" className="text-muted-foreground">
                {lang.ga(`Co. ${roam.county} · ${county(roam.county)?.irish ?? ""}`, `Co. ${roam.county}`)}
              </T>
            </View>
            <View className="flex-row items-center gap-1 rounded-full border border-gold/40 bg-gold-container px-2.5 py-1">
              <Icon name="military_tech" size={14} color={c.gold} filled />
              <T v="mono" className="text-gold">
                Lvl {level.level}
              </T>
            </View>
          </View>
          <View className="gap-1.5">
            <View className="flex-row items-center justify-between">
              <T v="label" className="text-muted-foreground">
                Level {level.level}
              </T>
              <T v="label" className="text-muted-foreground">
                Level {level.next}
              </T>
            </View>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={`Level ${level.level}. ${formatNumber(level.left)} XP to level ${level.next}`}
              accessibilityValue={{ min: 0, max: level.span, now: level.into }}
              className="h-[10px] overflow-hidden rounded-full bg-surface-highest"
            >
              <View className="h-full rounded-full bg-gold" style={{ width: `${level.percent}%` }} />
            </View>
            <T v="label" className="text-muted-foreground">
              {formatNumber(level.into)} / {formatNumber(level.span)} XP · {formatNumber(level.left)} XP to level {level.next}
            </T>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Your name is ${roam.name}. Change it`}
            onPress={() => router.push("/name")}
            className="min-h-[52px] flex-row items-center gap-3 rounded-card border border-border bg-surface-high px-3 py-2 active:bg-surface-highest"
          >
            <Icon name="person" size={20} color={c.primary} />
            <View className="flex-1">
              <T v="labelLg">Your name</T>
              <T v="label" className="text-muted-foreground" style={{ fontFamily: "Inter_400Regular" }}>
                Shown on your profile and the leaderboards
              </T>
            </View>
            <Icon name="chevron_right" size={16} color={c.mutedForeground} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Your handle is @${roam.handle}. Change it`}
            onPress={() => router.push("/handle")}
            className="min-h-[52px] flex-row items-center gap-3 rounded-card border border-border bg-surface-high px-3 py-2 active:bg-surface-highest"
          >
            <Icon name="alternate_email" size={20} color={c.primary} />
            <View className="flex-1">
              <T v="labelLg">Your handle</T>
              <T v="label" className="text-muted-foreground" style={{ fontFamily: "Inter_400Regular" }}>
                Shown on your profile, on this phone only for now
              </T>
            </View>
            <Icon name="chevron_right" size={16} color={c.mutedForeground} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={roam.hasAccount ? `Your friend code is ${roam.friendCode}. Share it or add a friend` : "Sign in or create an account"}
            onPress={() => router.push(roam.hasAccount ? "/add-friend" : "/login")}
            className="min-h-[52px] flex-row items-center gap-3 rounded-card border border-border bg-surface-high px-3 py-2 active:bg-surface-highest"
          >
            <Icon name="person_add" size={20} color={c.primary} />
            <View className="flex-1">
              <T v="labelLg">{roam.hasAccount ? "Friend code" : "Sign in or create account"}</T>
              <T v="label" className="text-muted-foreground" style={{ fontFamily: "Inter_400Regular" }}>
                {roam.hasAccount ? "Share it so friends can add you" : "Needed for check-ins and friends"}
              </T>
            </View>
            {roam.friendCode ? (
              <T v="mono" className="text-gold">
                {roam.friendCode}
              </T>
            ) : null}
            <Icon name="chevron_right" size={16} color={c.mutedForeground} />
          </Pressable>
          <View className="flex-row gap-2">
            {stats.map((s) => (
              <View key={s.label} className="min-h-[56px] flex-1 items-center justify-center rounded-card border border-border bg-surface-high">
                <T v="label" className="text-muted-foreground">
                  {s.label}
                </T>
                <T v="figure" className={s.tint}>
                  {s.value}
                </T>
              </View>
            ))}
          </View>
        </Panel>
      </View>

      <View className="gap-3">
        <SectionTitle title="Streak" />
        <Panel className="gap-4">
          <View className="flex-row items-center gap-3">
            <View className="h-[44px] w-[44px] items-center justify-center rounded-full bg-gold-container">
              <Icon name="local_fire_department" size={24} color={c.gold} filled />
            </View>
            <View className="flex-1">
              <T v="titleMd">{roam.streak} day streak</T>
              <T className="text-muted-foreground">Play the daily quiz to keep it going</T>
            </View>
          </View>
          <View className="gap-3 border-t border-border pt-4">
            <View className="flex-row items-center gap-3" accessible accessibilityLabel={`${roam.freezes} of ${FREEZE_LIMIT} streak freezes held`}>
              <View className="flex-row gap-2">
                {Array.from({ length: FREEZE_LIMIT }, (_, i) => (
                  <View
                    key={i}
                    className={cn(
                      "h-[44px] w-[44px] items-center justify-center rounded-full border",
                      i < roam.freezes ? "border-sky/60 bg-surface-high" : "border-border bg-surface-low opacity-50",
                    )}
                  >
                    <Icon name="ac_unit" size={22} color={i < roam.freezes ? c.sky : c.mutedForeground} />
                  </View>
                ))}
              </View>
              <View className="flex-1">
                <T v="titleMd">
                  {roam.freezes} of {FREEZE_LIMIT} streak freezes
                </T>
                <T className="text-muted-foreground">
                  {full ? "You're holding the most you can" : `A free one in ${wait} ${wait === 1 ? "day" : "days"} of your streak`}
                </T>
              </View>
            </View>
            <T className="text-muted-foreground">
              Miss a day and a freeze is used for you, so your streak stays. You get one free for every 7 days in a row.
            </T>
            <PillButton
              tone="quiet"
              disabled={!canBuyFreeze(roam.xp, roam.freezes)}
              label={full ? "No room for another freeze" : roam.xp < FREEZE_COST ? `Needs ${FREEZE_COST} XP to buy one` : `Buy a freeze for ${FREEZE_COST} XP`}
              onPress={() => {
                if (!roam.buyFreeze()) return;
                tick();
                toast.show({ message: `Streak freeze bought for ${FREEZE_COST} XP` });
              }}
            />
          </View>
        </Panel>
      </View>

      <View className="gap-3">
        <SectionTitle title="Home county" />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Home county: ${roam.county}. Change`}
          onPress={() => router.push("/county")}
          className="min-h-[64px] flex-row items-center gap-3 rounded-hero border border-border bg-card px-4 py-3 active:bg-surface-high"
        >
          <CountyFlag county={roam.county} width={36} />
          <View className="flex-1">
            <T v="titleMd">Co. {roam.county}</T>
            <T className="text-muted-foreground">The county you play for once the county board goes live</T>
          </View>
          <Icon name="chevron_right" size={16} color={c.mutedForeground} />
        </Pressable>
      </View>

      <View className="gap-3">
        <SectionTitle title={lang.ga("Preferences · Socruithe", "Preferences")} />
        <View className="overflow-hidden rounded-hero border border-border bg-card">
          {prefs.map((p, i) => {
            const on = roam.prefs[p.key];
            return (
              <Pressable
                key={p.key}
                accessibilityRole="switch"
                accessibilityLabel={p.title}
                accessibilityState={{ checked: on }}
                onPress={() => {
                  tick();
                  roam.setPref(p.key, !on);
                }}
                className={cn("min-h-[64px] flex-row items-center gap-3 px-4 py-3 active:bg-surface-high", i > 0 && "border-t border-border")}
              >
                <View className="flex-1">
                  <T v="titleMd">{p.title}</T>
                  <T className="text-muted-foreground">{lang.plain(p.detail)}</T>
                </View>
                <View className={cn("h-[28px] w-[48px] justify-center rounded-full p-1", on ? "items-end bg-primary" : "items-start bg-surface-highest")}>
                  <View className={cn("h-[20px] w-[20px] rounded-full", on ? "bg-primary-foreground" : "bg-muted-foreground")} />
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Privacy policy"
        onPress={() => router.push("/privacy")}
        className="min-h-[64px] flex-row items-center gap-3 rounded-hero border border-border bg-card px-4 py-3 active:bg-surface-high"
      >
        <Icon name="verified_user" size={22} color={c.primary} />
        <View className="flex-1">
          <T v="titleMd">Privacy policy</T>
          <T className="text-muted-foreground">What Bua saves, and where</T>
        </View>
        <Icon name="chevron_right" size={16} color={c.mutedForeground} />
      </Pressable>

      <View className="gap-2">
        <PillButton
          tone="quiet"
          label={roam.hasAccount ? "Sign out" : "Leave guest mode"}
          onPress={async () => {
            tick();
            await roam.signOut();
            if (router.canDismiss()) router.dismissAll();
            router.replace("/login");
          }}
        />
        <T v="label" className="text-center text-muted-foreground">
          {roam.hasAccount ? "Your check-ins are saved to your account. Quiz progress stays on this phone." : "Your progress stays saved on this phone."}
        </T>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/delete-account")}
          className="mt-2 min-h-[44px] items-center justify-center self-center rounded-full px-5 active:bg-surface-high"
        >
          <T v="labelLg" className="text-destructive">
            {roam.hasAccount ? "Delete account" : "Delete my data"}
          </T>
        </Pressable>
        <T v="small" className="px-2 text-center text-muted-foreground">
          Place data: Fáilte Ireland, licensed under{" "}
          <T v="small" className="text-primary" onPress={() => Linking.openURL("https://creativecommons.org/licenses/by/4.0/")}>
            CC BY 4.0
          </T>
          . Always check access and opening hours before you travel.
        </T>
      </View>
    </ScrollView>
  );
}
