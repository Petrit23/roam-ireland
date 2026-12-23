import { router } from "expo-router";
import { useState } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BadgePin } from "@/components/roam/BadgePin";
import { CountyFlag } from "@/components/roam/CountyFlag";
import { Icon } from "@/components/roam/Icon";
import { InkStamp } from "@/components/roam/motion";
import { QuizMap, type MapPin } from "@/components/roam/QuizMap";
import { T, type } from "@/components/roam/T";
import { Avatar, Chip, CircleButton, finnCelebrate, finnWelcome, PillButton, XpBadge } from "@/components/roam/ui";
import {
  badge,
  COUNTIES,
  county,
  COUNTY_SPOTS,
  HANDLE_MAX,
  handleFrom,
  handleProblem,
  MY_HANDLE,
  MY_NAME,
  NAME_MAX,
  nameProblem,
  pinResult,
  PROVINCE_ICON,
  PROVINCES,
  type Province,
  type QuizStop,
  tidyHandle,
  TOUR_BADGE,
  type TourReward,
} from "@/lib/game";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useScreenReady } from "@/lib/ready";
import { useLang, useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const STEPS = 3;
const BAR = 44;
/** The room kept for the practice card under the whole island. */
const CARD = 220;

/** The tour's top row: back, how far along you are, and the way out. */
function TourBar({ step, onBack, onLeave, leave }: { step: number; onBack: () => void; onLeave: () => void; leave: string }) {
  return (
    <View className="min-h-[44px] flex-row items-center gap-3">
      {step > 0 ? <CircleButton icon="arrow_back" label="Back" onPress={onBack} /> : <Avatar source={finnWelcome} size={44} label="Bua the puffin" />}
      <View className="flex-1 flex-row gap-1.5" accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${step + 1} of ${STEPS}`}>
        {Array.from({ length: STEPS }, (_, i) => (
          <View key={i} className={cn("h-[6px] flex-1 rounded-full", i <= step ? "bg-primary" : "bg-surface-highest")} />
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${leave} the tour`}
        onPress={onLeave}
        className="min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-border bg-card px-4 active:bg-surface-high"
      >
        <T v="label" className="text-muted-foreground">
          {leave}
        </T>
      </Pressable>
    </View>
  );
}

/**
 * Bua's welcome tour, for a new roamer: pick the county you play for, choose your handle, then find your county on
 * the map as a practice go at the quiz. Finishing it stamps that county and gives the First Steps badge.
 * It can be left at any step, and taken again later from the badge.
 */
export default function OnboardingScreen() {
  useScreenReady();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const roam = useRoam();
  const lang = useLang();

  // Whether this is a second visit, from the badge: then leaving goes back rather than into the app.
  const [again] = useState(roam.onboarded);
  const [step, setStep] = useState(0);
  const [home, setHome] = useState(roam.county);
  const [province, setProvince] = useState<Province>(county(roam.county)?.province ?? "Leinster");
  // A first visit starts with an empty name, and suggests a handle from it until the roamer types their own.
  const [name, setName] = useState(roam.name === MY_NAME ? "" : roam.name);
  const [ownHandle, setOwnHandle] = useState(roam.handle !== MY_HANDLE);
  const [text, setText] = useState(roam.handle !== MY_HANDLE || roam.name !== MY_NAME ? roam.handle : "");
  const [pin, setPin] = useState<(MapPin & { guess: string }) | null>(null);
  const [reward, setReward] = useState<TourReward | null>(null);

  const typed = tidyHandle(text);
  const problem = typed === roam.handle ? null : handleProblem(text);
  const nameWrong = nameProblem(name);
  const blocked = !!problem || !!nameWrong;
  const found = !!pin?.hit;
  const homeCounty = county(home);

  const leave = () => {
    if (!again) {
      roam.finishOnboarding();
      router.replace("/");
    } else if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  const keepHandle = () => {
    if (blocked) return;
    roam.setName(name);
    if (typed !== roam.handle) roam.setHandle(text);
    Keyboard.dismiss();
    tick();
    setStep(2);
  };

  const dropPin = (x: number, y: number) => {
    const result = pinResult(home, x, y);
    if (result.hit) success();
    else tick();
    setPin({ x, y, hit: result.hit, guess: result.guess });
  };

  const collect = () => {
    success();
    setReward(roam.finishTour(home));
    setStep(3);
  };

  const top = insets.top + 8;
  const bottom = insets.bottom + 16;

  // The ending: what the tour earned, and the way into the app.
  if (step === 3 && reward && homeCounty) {
    const pinned = badge(TOUR_BADGE);
    return (
      <ScrollView
        className="flex-1 bg-background"
        contentContainerStyle={[readable, { padding: 16, paddingTop: top + 24, paddingBottom: bottom, gap: 32, flexGrow: 1 }]}
      >
        <View className="flex-1 items-center justify-center gap-3">
          {reward.newStamp ? (
            <InkStamp size={144} stamped slam delay={250} province={homeCounty.province} icon={homeCounty.icon ?? PROVINCE_ICON[homeCounty.province]} label={`Co. ${home} wax seal`} />
          ) : (
            <Avatar source={finnCelebrate} size={128} label="Bua the puffin celebrating" />
          )}
          <T v="label" className="mt-3 text-primary">
            {lang.ga("Fáilte romhat", "Welcome aboard")}
          </T>
          <T v="display" className="text-center">
            You're on the map, @{roam.handle}
          </T>
          <T v="bodyLg" className="text-center text-muted-foreground">
            {reward.newStamp
              ? `Co. ${home} is the newest stamp in your passport.`
              : `Co. ${home} was already in your passport, and now it's the county you play for.`}
          </T>
        </View>

        <View className="gap-4">
          {pinned ? (
            <View className="flex-row items-center gap-3 rounded-hero border border-border bg-card p-4" accessible>
              <BadgePin size={56} badge={pinned} earned />
              <View className="flex-1">
                <T v="titleMd">{pinned.name} badge</T>
                <T className="text-muted-foreground">{reward.newBadge ? "Your reward for finishing the tour." : "Already pinned to your passport."}</T>
              </View>
              {reward.xp > 0 ? <XpBadge label={`+${reward.xp} XP`} /> : null}
            </View>
          ) : null}
          <PillButton label={again ? "Done" : "Start roaming"} trailingIcon="arrow_forward" onPress={leave} />
        </View>
      </ScrollView>
    );
  }

  // The practice go: the quiz's own map, with no clock and as many tries as it takes.
  if (step === 2) {
    const spot = COUNTY_SPOTS[home];
    const stops: QuizStop[] = spot ? [{ county: home, x: spot.x, y: spot.y, state: found ? "right" : "ahead" }] : [];
    const cardMax = Math.round(Math.min(CARD, windowHeight * 0.5));
    const region = { top: top + BAR + 4, bottom: windowHeight - bottom - cardMax - 8 };
    return (
      <View className="flex-1 bg-background">
        <QuizMap stops={stops} at={found ? 0 : -1} region={region} pin={pin} onPin={found ? undefined : dropPin} />
        <View pointerEvents="box-none" style={[readable, { paddingTop: top, paddingHorizontal: 16 }]}>
          <TourBar step={2} onBack={() => setStep(1)} onLeave={leave} leave={again ? "Close" : "Skip"} />
        </View>
        <View style={[readable, { position: "absolute", left: 0, right: 0, bottom, paddingHorizontal: 12 }]}>
          <View className="overflow-hidden rounded-hero border border-border bg-card/90" style={{ maxHeight: cardMax }}>
            <ScrollView alwaysBounceVertical={false} contentContainerStyle={{ padding: 16, gap: 12 }}>
              {found ? (
                <>
                  <View className="gap-1" accessibilityLiveRegion="polite">
                    <T v="titleLg" className="text-primary">
                      Bullseye! That's home
                    </T>
                    <T className="text-muted-foreground">That's the daily quiz: six questions, and a tap on the right county for each.</T>
                  </View>
                  <PillButton size="md" label="Collect your stamp" trailingIcon="arrow_forward" onPress={collect} />
                </>
              ) : (
                <>
                  <View className="gap-1">
                    <T v="label" className="text-primary">
                      Practice go
                    </T>
                    <T v="titleLg">Find Co. {home} on the map</T>
                  </View>
                  {pin ? (
                    <T v="labelLg" className="text-destructive" accessibilityLiveRegion="polite">
                      That's Co. {pin.guess}. No clock here, so have another go.
                    </T>
                  ) : (
                    <View className="flex-row items-center gap-2">
                      <Icon name="location_on" size={18} color={c.gold} filled />
                      <T v="labelLg" className="flex-1 text-gold">
                        Tap your county to drop a pin. Pinch or use + and − to zoom.
                      </T>
                    </View>
                  )}
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View className="flex-1 bg-background">
        <ScrollView
          className="flex-1"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[readable, { padding: 16, paddingTop: top, paddingBottom: 24, gap: 32 }]}
        >
          <TourBar step={step} onBack={() => setStep(0)} onLeave={leave} leave={again ? "Close" : "Skip"} />

          {step === 0 ? (
            <>
              <View className="gap-2">
                <T v="label" className="text-primary">
                  {lang.ga("Céad míle fáilte", "Welcome, traveller")}
                </T>
                <T v="display">Where's home?</T>
                <T v="bodyLg" className="text-muted-foreground">
                  Pick the county you'll play for. It gets the first stamp in your passport.
                </T>
              </View>

              <View className="gap-4">
                <View accessibilityRole="tablist" className="flex-row rounded-full border border-border bg-card p-1">
                  {PROVINCES.map((p) => {
                    const on = p.name === province;
                    return (
                      <Pressable
                        key={p.name}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: on }}
                        onPress={() => {
                          tick();
                          setProvince(p.name);
                        }}
                        className={cn("min-h-[44px] flex-1 items-center justify-center rounded-full px-1", on ? "bg-surface-highest" : "active:bg-surface-high")}
                      >
                        <T v="label" numberOfLines={1} className={on ? "text-foreground" : "text-muted-foreground"}>
                          {p.name}
                        </T>
                      </Pressable>
                    );
                  })}
                </View>
                <View className="flex-row flex-wrap gap-2">
                  {COUNTIES.filter((k) => k.province === province)
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((k) => (
                      <Chip
                        key={k.name}
                        label={k.name}
                        selected={k.name === home}
                        icon={<CountyFlag county={k.name} width={22} />}
                        onPress={() => {
                          tick();
                          setHome(k.name);
                        }}
                      />
                    ))}
                </View>
              </View>
            </>
          ) : (
            <>
              <View className="gap-2">
                <T v="display">Who's roaming?</T>
                <T v="bodyLg" className="text-muted-foreground">
                  Your name is how you read on the leaderboards. Your handle shows on your own profile.
                </T>
              </View>

              <View className="gap-3">
                <T v="label" className="text-muted-foreground">
                  Your name
                </T>
                <View className={cn("min-h-[52px] flex-row items-center gap-2 rounded-full border bg-surface-high px-4", name && nameWrong ? "border-destructive" : "border-border")}>
                  <Icon name="person" size={20} color={c.primary} />
                  <TextInput
                    value={name}
                    onChangeText={(t) => {
                      setName(t);
                      if (!ownHandle) setText(handleFrom(t));
                    }}
                    placeholder="Your name"
                    placeholderTextColor={c.mutedForeground}
                    accessibilityLabel="Your name"
                    autoCapitalize="words"
                    autoCorrect={false}
                    autoComplete="name"
                    textContentType="name"
                    maxLength={NAME_MAX + 8}
                    returnKeyType="next"
                    style={[type.body, { flex: 1, minWidth: 0, fontSize: 16, color: c.foreground, paddingVertical: 12, lineHeight: undefined }]}
                  />
                </View>
                {name && nameWrong ? (
                  <T v="label" accessibilityLiveRegion="polite" className="text-destructive">
                    {nameWrong}
                  </T>
                ) : null}
                <T v="label" className="mt-2 text-muted-foreground">
                  Your handle
                </T>
                <View className={cn("min-h-[52px] flex-row items-center gap-1 rounded-full border bg-surface-high px-4", text && problem ? "border-destructive" : "border-border")}>
                  <Icon name="alternate_email" size={20} color={c.primary} />
                  <TextInput
                    value={text}
                    onChangeText={(t) => {
                      setOwnHandle(true);
                      setText(t);
                    }}
                    placeholder="yourname"
                    placeholderTextColor={c.mutedForeground}
                    accessibilityLabel="Your handle"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="username"
                    textContentType="username"
                    maxLength={HANDLE_MAX + 8}
                    returnKeyType="next"
                    onSubmitEditing={keepHandle}
                    style={[type.mono, { flex: 1, minWidth: 0, fontSize: 16, color: c.foreground, paddingVertical: 12, lineHeight: undefined }]}
                  />
                </View>
                <T v="label" accessibilityLiveRegion="polite" className={text && problem ? "text-destructive" : "text-muted-foreground"}>
                  {text && problem ? problem : `Letters, numbers and underscores, 3 to ${HANDLE_MAX} characters.`}
                </T>
              </View>
            </>
          )}
        </ScrollView>

        <View style={[readable, { paddingHorizontal: 16, paddingTop: 8, paddingBottom: bottom }]}>
          {step === 0 ? (
            <PillButton
              label={`Play for Co. ${home}`}
              trailingIcon="arrow_forward"
              onPress={() => {
                roam.setCounty(home);
                tick();
                setStep(1);
              }}
            />
          ) : (
            <PillButton label={blocked ? "Continue" : `Continue as @${typed}`} trailingIcon="arrow_forward" disabled={blocked} onPress={keepHandle} />
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
