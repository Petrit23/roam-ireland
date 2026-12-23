import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { Panel, PillButton, TopBar } from "@/components/roam/ui";
import { useToast } from "@/components/ui/Toast";
import { thud, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

/** Deleting your account: what goes, one box to tick so it is never an accident, and a way back out. It cannot be undone. */
export default function DeleteAccountScreen() {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const roam = useRoam();
  const toast = useToast();
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);

  const stamps = roam.stamped.length;
  const friends = roam.boardFriends.length;
  const circles = roam.circles.length;
  const goes = [
    `@${roam.handle} and your profile`,
    `${roam.xp.toLocaleString("en-IE")} XP, your level and your ${roam.streak}-day streak`,
    `${stamps} county ${stamps === 1 ? "stamp" : "stamps"} and ${roam.badges.length} ${roam.badges.length === 1 ? "badge" : "badges"}`,
    `Your quiz results and the places you checked in to`,
    `${friends} ${friends === 1 ? "friend" : "friends"}${circles ? ` and ${circles} ${circles === 1 ? "circle" : "circles"}` : ""}, and your place on every board`,
  ];

  const remove = async () => {
    thud();
    setBusy(true);
    try {
      await roam.deleteAccount();
    } catch (e) {
      setBusy(false);
      Alert.alert("Your account wasn't deleted", (e as Error).message);
      return;
    }
    if (router.canDismiss()) router.dismissAll();
    router.replace("/login");
    toast.show({ message: "Your account has been deleted" });
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={[readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, gap: 24 }]}
    >
      <View className="gap-3">
        <TopBar title="Delete account" />
        <T className="text-muted-foreground">
          This erases your account and everything in it for good. It can't be undone, and nothing can be brought back afterwards.
        </T>
      </View>

      <Panel className="gap-3">
        <T v="titleMd">What will be deleted</T>
        {goes.map((line) => (
          <View key={line} className="flex-row items-start gap-3">
            <View className="pt-0.5">
              <Icon name="delete" size={18} color={c.destructive} />
            </View>
            <T className="flex-1">{line}</T>
          </View>
        ))}
      </Panel>

      <T className="text-muted-foreground">
        Only want a break? Signing out keeps your check-ins safe for when you come back.
      </T>

      <View className="gap-3">
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: sure }}
          accessibilityLabel="I understand this can't be undone"
          onPress={() => {
            tick();
            setSure((v) => !v);
          }}
          className="min-h-[56px] flex-row items-center gap-3 rounded-hero border border-border bg-card px-4 py-3 active:bg-surface-high"
        >
          <View
            className={`h-[24px] w-[24px] items-center justify-center rounded-md border ${sure ? "border-destructive bg-destructive" : "border-muted-foreground"}`}
          >
            {sure ? <Icon name="check" size={16} color={c.destructiveForeground} /> : null}
          </View>
          <T v="labelLg" className="flex-1">
            I understand this can't be undone
          </T>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !sure || busy }}
          disabled={!sure || busy}
          onPress={remove}
          className={`min-h-[52px] flex-row items-center justify-center gap-2 rounded-full bg-destructive px-5 active:opacity-80 ${sure ? "" : "opacity-40"}`}
        >
          <Icon name="delete" size={20} color={c.destructiveForeground} />
          <T v="labelLg" style={{ fontSize: 15, lineHeight: 20 }} className="text-destructive-foreground">
            {busy ? "Deleting…" : "Delete my account forever"}
          </T>
        </Pressable>
        <PillButton tone="quiet" label="Keep my account" onPress={() => router.back()} />
      </View>
    </ScrollView>
  );
}
