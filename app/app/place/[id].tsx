import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Linking, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { CircleButton, Panel, PillButton } from "@/components/roam/ui";
import { useToast } from "@/components/ui/Toast";
import * as api from "@/lib/api";
import { openDirections, useHere } from "@/lib/geo";
import { describeCheckIn } from "@/lib/messages";
import { countyByName, distanceKm, formatKm } from "@/lib/places";
import type { Challenge } from "@/lib/types";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useScreenReady } from "@/lib/ready";
import { useLang, useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

const safety = [
  "Keep to public paths, car parks and signed viewpoints.",
  "Stay behind safety walls and fences, above all in high winds or swell.",
  "Check opening hours and access before you travel.",
];
const REPORT_REASONS: { label: string; value: string }[] = [
  { label: "Wrong location", value: "wrong_location" },
  { label: "Closed or gone", value: "closed" },
  { label: "Unsafe to visit", value: "unsafe" },
  { label: "Private property", value: "private_property" },
];

export default function PlaceScreen() {
  useScreenReady();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const roam = useRoam();
  const lang = useLang();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const p = roam.place(id ?? "");
  const here = useHere();
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    api
      .fetchChallenges(id)
      .then((list) => setChallenge(list[0] ?? null))
      .catch(() => setChallenge(null));
  }, [id]);

  if (!p) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-background p-6">
        <T v="titleLg">{roam.loading ? "Loading places…" : "That place isn't on the map"}</T>
        <PillButton size="md" label="Open the map" onPress={() => router.replace("/explore")} />
      </View>
    );
  }

  const home = countyByName(p.county);
  const done = roam.completed.includes(p.id);
  const xp = challenge?.xp ?? p.xp;
  const newStamp = !roam.stamped.includes(p.county);
  const away = here ? formatKm(distanceKm(here.lat, here.lng, p.lat, p.lng)) : null;
  const notes = [p.accessNotes, p.safetyNotes].filter(Boolean);

  const checkIn = async () => {
    if (!roam.hasAccount) {
      router.push("/login");
      return;
    }
    tick();
    setBusy(true);
    try {
      const result = await roam.checkIn(p);
      if (result.status === "accepted") {
        success();
        router.replace("/completion");
      } else {
        const m = describeCheckIn(result);
        Alert.alert(m.title, m.body);
      }
    } catch (e) {
      Alert.alert("Couldn't check in", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const report = () => {
    if (!roam.session) {
      router.push("/login");
      return;
    }
    const uid = roam.session.user.id;
    Alert.alert("Report this place", "What's wrong with it?", [
      ...REPORT_REASONS.map((r) => ({
        text: r.label,
        onPress: () => {
          api
            .reportPlace(p.id, uid, r.value, "")
            .then(() => toast.show({ message: "Thanks, we'll check it" }))
            .catch((e: Error) => Alert.alert("Report", e.message));
        },
      })),
      { text: "Cancel", style: "cancel" as const },
    ]);
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentContainerStyle={[readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: 24, gap: 16 }]}>
        <View className="flex-row items-center justify-between gap-2">
          <CircleButton icon="arrow_back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
          <T v="labelLg" className="flex-1 text-center">
            {home && !lang.english ? `${home.irish} · ` : ""}Co. {p.county}
          </T>
          <CircleButton
            icon="flag"
            label="Report an inaccurate or unsafe place"
            onPress={report}
          />
        </View>

        <View className="overflow-hidden rounded-hero border border-border bg-surface-high" style={{ aspectRatio: 16 / 10 }}>
          {p.imageUrl ? (
            <Image source={{ uri: p.imageUrl }} style={{ flex: 1 }} contentFit="cover" accessibilityLabel={p.title} />
          ) : (
            <View className="flex-1 items-center justify-center">
              <Icon name={p.icon} size={96} color={c.primary} filled />
            </View>
          )}
          <View className="absolute bottom-3 left-3 rounded-full border border-border bg-background/90 px-3 py-1">
            <T v="mono">{away ?? p.categoryLabel}</T>
          </View>
        </View>

        <View className="gap-1">
          <T v="headline">{p.title}</T>
          <T v="bodyLg" className="text-muted-foreground">
            {p.blurb ?? `${p.categoryLabel} in Co. ${p.county}.`}
          </T>
          <View className="flex-row flex-wrap gap-2 pt-2">
            <PillButton size="md" tone="quiet" icon="directions" label="Directions" onPress={() => openDirections(p.lat, p.lng, p.title)} />
            {p.infoUrl ? (
              <PillButton size="md" tone="quiet" icon="open_in_new" label="Website" onPress={() => Linking.openURL(p.infoUrl ?? "")} />
            ) : null}
          </View>
        </View>

        <Panel className="gap-3">
          <View className="flex-row items-center justify-between">
            <T v="label" className="text-primary">
              {done ? "Earned here" : "Rewards on Check-In"}
            </T>
            <View className="rounded-full bg-gold px-2.5 py-0.5">
              <T v="mono" className="text-gold-foreground">
                +{xp} XP
              </T>
            </View>
          </View>
          <View className="flex-row gap-2">
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Co. ${p.county} stamp. See details`}
              onPress={() => router.push(`/stamp/${p.county}`)}
              className="min-h-[56px] flex-1 flex-row items-center gap-2 rounded-card border border-border bg-surface-high p-2 active:opacity-80"
            >
              <View className="h-[36px] w-[36px] items-center justify-center rounded-full bg-gold-container">
                <Icon name="book_2" size={18} color={c.gold} filled />
              </View>
              <View className="flex-1">
                <T v="labelLg">{newStamp || done ? `${p.county} Stamp` : "Challenge"}</T>
                <T v="mono" className="text-gold">
                  +{xp} XP
                </T>
              </View>
            </Pressable>
          </View>
        </Panel>

        {challenge ? (
          <Panel className="gap-3">
            <View className="flex-row items-center gap-3">
              <View className="h-[40px] w-[40px] items-center justify-center rounded-full bg-primary">
                <Icon name={challenge.evidence === "gps_photo" ? "photo_camera" : "my_location"} size={20} color={c.primaryForeground} />
              </View>
              <View className="flex-1">
                <T v="titleLg">{challenge.title}</T>
                <T v="label" className="text-muted-foreground">
                  {challenge.evidence === "gps_photo" ? "GPS check-in + photo" : `GPS check-in · within ${p.radiusM} m`}
                </T>
              </View>
            </View>
            <T v="bodyLg" className="text-muted-foreground">
              {challenge.task}
            </T>
          </Panel>
        ) : null}

        <Panel className="gap-2 bg-surface-low">
          <View className="flex-row items-center gap-2">
            <Icon name="verified_user" size={20} color={c.primary} />
            <T v="titleLg">Access & safety notes</T>
          </View>
          {(notes.length ? [...notes, safety[0]] : safety).map((line) => (
            <T key={line} v="bodyLg" className="text-muted-foreground">
              • {line}
            </T>
          ))}
        </Panel>
      </ScrollView>

      <View className="border-t border-border bg-background px-4 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
        <View style={readable}>
          <PillButton
            icon={done ? "check" : "my_location"}
            label={done ? "Checked in" : busy ? "Checking your location…" : roam.hasAccount ? "Check in here" : "Sign in to check in"}
            disabled={done || busy}
            onPress={checkIn}
          />
          {p.attribution ? (
            <T v="small" className="pt-2 text-center text-muted-foreground">
              {p.attribution}
            </T>
          ) : null}
        </View>
      </View>
    </View>
  );
}
