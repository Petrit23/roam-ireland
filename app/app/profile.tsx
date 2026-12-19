import { Redirect, router } from "expo-router";
import { useState } from "react";
import { Alert, Linking, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glyph, type GlyphName } from "@/components/roam/Glyph";
import { Icon } from "@/components/roam/Icon";
import { T, type as typeScale } from "@/components/roam/T";
import { Initials, initialsOf, Panel, PillButton, SectionTitle, TopBar } from "@/components/roam/ui";
import * as api from "@/lib/api";
import { formatNumber, TOTAL_COUNTIES } from "@/lib/game";
import { countyByName } from "@/lib/places";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { type Roam, useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const prefs: { key: keyof Roam["prefs"]; title: string; detail: string }[] = [
  { key: "location", title: "Foreground Location Only", detail: "Only check GPS when stamping a landmark" },
  { key: "reminder", title: "Daily Trivia Reminder", detail: "Tráth na gCeist nudge at 18:00" },
  { key: "gaeilge", title: "Gaeilge Place Names", detail: "Show Irish county & landmark subtitles" },
];

export default function ProfileScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const roam = useRoam();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(roam.name);

  if (!roam.signedIn) return <Redirect href="/sign-in" />;

  const rank = roam.board.findIndex((r) => r.is_me) + 1;
  const home = roam.homeCounty ? countyByName(roam.homeCounty) : undefined;
  const stats = [
    { label: "Total XP", value: formatNumber(roam.xp), tint: "text-foreground" },
    { label: "Stamps", value: `${roam.stamped.length} / ${TOTAL_COUNTIES}`, tint: "text-primary" },
    { label: "Friends", value: rank ? `#${rank}` : "–", tint: "text-gold" },
  ];
  const glyphs: Record<string, GlyphName> = {
    first_steps: "spark", explorer_10: "shamrock", explorer_25: "crown", beach_hunter: "boat", castle_collector: "lighthouse",
    nature_lover: "shamrock", culture_vulture: "harp", five_counties: "allIreland", half_the_map: "allIreland", county_master: "crown",
  };
  // Earned badges first, then the next ones to aim for; three across like the design.
  const badges = roam.badgeList
    .map((b) => ({
      name: b.name,
      sub: b.description,
      glyph: glyphs[b.code] ?? ("seanchai" as GlyphName),
      ring: "border-gold/50 bg-gold-container",
      ink: c.gold,
      earned: roam.badges.includes(b.code),
    }))
    .sort((a, b) => Number(b.earned) - Number(a.earned))
    .slice(0, 3);

  const saveName = async () => {
    const next = name.trim();
    if (!next || next === roam.name) {
      setEditing(false);
      return;
    }
    try {
      await roam.setName(next);
      setEditing(false);
    } catch (e) {
      Alert.alert("Name", (e as Error).message);
    }
  };

  const signOut = () =>
    Alert.alert("Sign out?", "Your progress is saved to your account.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", onPress: () => roam.signOut().then(() => router.replace("/")) },
    ]);

  const remove = () =>
    Alert.alert("Delete your account?", "This permanently deletes your account, check-ins and photos. It can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          const uid = roam.session?.user.id;
          if (!uid) return;
          api
            .deleteAccount(uid)
            .then(() => roam.signOut())
            .then(() => router.replace("/"))
            .catch((e: Error) => Alert.alert("Delete account", e.message));
        },
      },
    ]);

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={[readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, gap: 24 }]}
    >
      <View className="gap-4">
        <TopBar title="Profile" />
        <Panel className="gap-4">
          <View className="flex-row items-center gap-3">
            <Initials text={initialsOf(roam.name)} size={64} label="Your initials" />
            <View className="flex-1">
              <View className="flex-row items-center gap-1.5">
                <Glyph name="harp" size={16} color={c.gold} />
                <T v="label" className="text-primary">
                  Próifíl Taistealaí
                </T>
              </View>
              {editing ? (
                <TextInput
                  value={name}
                  onChangeText={setName}
                  autoFocus
                  maxLength={30}
                  returnKeyType="done"
                  onSubmitEditing={saveName}
                  onBlur={saveName}
                  accessibilityLabel="Display name"
                  style={[typeScale.headline, { color: c.foreground, padding: 0, lineHeight: undefined }]}
                />
              ) : (
                <Pressable accessibilityRole="button" accessibilityLabel="Edit your name" onPress={() => setEditing(true)} className="flex-row items-center gap-1.5">
                  <T v="headline">{roam.name}</T>
                  <Icon name="edit" size={16} color={c.mutedForeground} />
                </Pressable>
              )}
              <T v="label" className="text-muted-foreground">
                {home ? `Co. ${home.name}${roam.prefs.gaeilge ? ` · ${home.irish}` : ""}` : "No county stamped yet"}
              </T>
            </View>
            <View className="flex-row items-center gap-1 rounded-full border border-gold/40 bg-gold-container px-2.5 py-1">
              <Icon name="military_tech" size={14} color={c.gold} filled />
              <T v="mono" className="text-gold">
                Lvl {roam.level}
              </T>
            </View>
          </View>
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
        <SectionTitle
          title="Top Badges · Suaitheantais"
          trailing={
            <Pressable accessibilityRole="link" hitSlop={12} onPress={() => router.navigate("/passport")} className="active:opacity-70">
              <T v="labelLg" className="text-gold">
                View all
              </T>
            </Pressable>
          }
        />
        <Panel className="flex-row gap-2 px-2">
          {badges.map((b) => (
            <View key={b.name} className="flex-1 items-center gap-1" accessibilityLabel={`${b.name}, ${b.earned ? "earned" : "not earned yet"}`}>
              <View>
                <View className={cn("h-[52px] w-[52px] items-center justify-center rounded-full border", b.earned ? b.ring : "border-dashed border-border bg-surface-low")}>
                  <Glyph name={b.glyph} size={26} color={b.earned ? b.ink : c.outline} />
                </View>
                {b.earned ? (
                  <View className="absolute -right-1 -top-1">
                    <Glyph name="spark" size={10} color={c.gold} />
                  </View>
                ) : null}
              </View>
              <T v="labelLg" className={cn("text-center", b.earned ? "" : "text-muted-foreground")}>
                {b.name}
              </T>
              <T v="small" className="text-center text-muted-foreground">
                {b.sub}
              </T>
            </View>
          ))}
        </Panel>
      </View>

      <View className="gap-3">
        <SectionTitle title="Preferences · Socruithe" />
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
                  <T className="text-muted-foreground">{p.detail}</T>
                </View>
                <View className={cn("h-[28px] w-[48px] justify-center rounded-full p-1", on ? "items-end bg-primary" : "items-start bg-surface-highest")}>
                  <View className={cn("h-[20px] w-[20px] rounded-full", on ? "bg-primary-foreground" : "bg-muted-foreground")} />
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View className="gap-3">
        <SectionTitle title="Account · Cuntas" />
        <View className="overflow-hidden rounded-hero border border-border bg-card">
          <View className="min-h-[64px] flex-row items-center gap-3 px-4 py-3">
            <View className="flex-1">
              <T v="titleMd">Friend code</T>
              <T className="text-muted-foreground">Share it so friends can add you</T>
            </View>
            <T v="mono" className="text-gold" selectable>
              {roam.friendCode}
            </T>
          </View>
          <Pressable accessibilityRole="button" onPress={signOut} className="min-h-[56px] flex-row items-center gap-3 border-t border-border px-4 active:bg-surface-high">
            <Icon name="logout" size={20} color={c.foreground} />
            <T v="titleMd" className="flex-1">Sign out</T>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={remove} className="min-h-[56px] flex-row items-center gap-3 border-t border-border px-4 active:bg-surface-high">
            <Icon name="delete" size={20} color={c.destructive} />
            <T v="titleMd" className="flex-1 text-destructive">Delete account</T>
          </Pressable>
        </View>
        <T v="small" className="px-2 text-center text-muted-foreground">
          Place data: Fáilte Ireland, licensed under{" "}
          <T v="small" className="text-primary" onPress={() => Linking.openURL("https://creativecommons.org/licenses/by/4.0/")}>
            CC BY 4.0
          </T>
          . Always check access and opening hours before you travel.
        </T>
        <PillButton size="md" tone="quiet" label="Back to Home" onPress={() => router.dismissTo("/")} />
      </View>
    </ScrollView>
  );
}
