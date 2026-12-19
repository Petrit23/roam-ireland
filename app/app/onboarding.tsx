import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import { router } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glyph } from "@/components/roam/Glyph";
import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { finnWelcome, Panel, PillButton } from "@/components/roam/ui";
import { OUTDOOR_INTERESTS } from "@/lib/game";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

export default function OnboardingScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const roam = useRoam();

  const browse = () => {
    roam.finishOnboarding();
    router.replace("/");
  };

  // Ask for location here (foreground only), then go straight to making an account.
  const start = async () => {
    await Location.requestForegroundPermissionsAsync().catch(() => null);
    roam.finishOnboarding();
    router.replace("/");
    if (!roam.signedIn) router.push("/sign-in");
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={[
        readable,
        { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16, gap: 20, flexGrow: 1 },
      ]}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <View className="h-[40px] w-[40px] items-center justify-center rounded-full border border-primary/30 bg-primary-container">
            <Icon name="explore" size={20} color={c.primary} />
          </View>
          <T v="titleLg">Irish Roam</T>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={browse}
          className="min-h-[44px] items-center justify-center rounded-full border border-border bg-card px-4 active:bg-surface-high"
        >
          <T v="label" className="text-muted-foreground">
            Browse as guest
          </T>
        </Pressable>
      </View>

      <Panel className="items-center gap-2 px-5 py-6">
        <View className="items-center">
          <LinearGradient
            colors={[c.primary, c.gold]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ width: 128, height: 128, borderRadius: 64, padding: 4 }}
          >
            <View className="flex-1 overflow-hidden rounded-full border-2 border-background bg-foreground">
              <Image
                source={finnWelcome}
                style={{ flex: 1 }}
                contentFit="cover"
                accessibilityLabel="Finn, the puffin mascot, wearing an explorer backpack and holding a map"
              />
            </View>
          </LinearGradient>
          <View className="-mt-3 ml-20 flex-row items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1">
            <Glyph name="shamrock" size={12} color={c.gold} />
            <T v="label" className="text-gold">
              Finn
            </T>
          </View>
        </View>
        <T v="label" className="text-center text-primary">
          Céad Míle Fáilte · Welcome, Traveller
        </T>
        <T v="display" className="text-center">
          Turn every day out into a roam
        </T>
        <T className="text-center text-muted-foreground">
          Complete bite-sized challenges at real Irish landmarks, earn XP, and stamp all 32 counties in your passport.
        </T>
      </Panel>

      <View className="gap-3">
        <View className="flex-row items-center justify-between">
          <T v="titleLg" className="flex-1">
            Pick what draws you outdoors
          </T>
          <T v="label" className="text-muted-foreground">
            Optional
          </T>
        </View>
        <View className="flex-row flex-wrap gap-2">
          {OUTDOOR_INTERESTS.map((name) => {
            const on = roam.interests.includes(name);
            return (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => {
                  tick();
                  roam.toggleInterest(name);
                }}
                className={
                  on
                    ? "min-h-[44px] flex-row items-center gap-1.5 rounded-full border border-primary bg-primary px-4"
                    : "min-h-[44px] flex-row items-center rounded-full border border-border bg-card px-4 active:bg-surface-high"
                }
              >
                {on ? <Icon name="check" size={16} color={c.primaryForeground} /> : null}
                <T v="labelLg" className={on ? "text-primary-foreground" : "text-foreground"}>
                  {name}
                </T>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Panel className="flex-row gap-3">
        <View className="h-[40px] w-[40px] items-center justify-center rounded-full border border-primary/30 bg-primary-container">
          <Icon name="my_location" size={20} color={c.primary} />
        </View>
        <View className="flex-1 gap-1">
          <T v="titleMd">Location only while exploring</T>
          <T className="text-muted-foreground">
            We use foreground GPS only to surface nearby challenges and verify check-ins. Your live location is never
            shared with other players.
          </T>
        </View>
      </Panel>

      <View className="flex-1 justify-end">
        <PillButton label="Allow location & start roaming" onPress={start} />
      </View>
    </ScrollView>
  );
}
