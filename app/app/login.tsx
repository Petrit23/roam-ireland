import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { type ReactNode, useEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { T, type as typeScale } from "@/components/roam/T";
import { Chip, finnWelcome, PillButton } from "@/components/roam/ui";
import { WaxSeal } from "@/components/roam/WaxSeal";
import { MAP_RATIO, NAME_MAX, nameProblem, tidyName } from "@/lib/game";
import { readable } from "@/lib/layout";
import { useReduceMotion } from "@/lib/motion";
import { useScreenReady } from "@/lib/ready";
import { useLang, useRoam } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";

// The road-free map of the quiz and Passport, so the first thing you see is the island you are about to roam.
const art = {
  dark: require("../assets/images/ireland-map-quiz.jpg"),
  light: require("../assets/images/ireland-map-quiz-light.jpg"),
};
const MAP_MAX = 560;

/** A seal drifting gently up and down beside Bua. Still under Reduce Motion. */
function Drift({ left, top, turn, after, children }: { left: number; top: number; turn: number; after: number; children: ReactNode }) {
  const still = useReduceMotion();
  const lift = useSharedValue(0);
  useEffect(() => {
    if (still) {
      lift.value = 0;
      return;
    }
    lift.value = withDelay(after, withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.quad) }), -1, true));
    return () => cancelAnimation(lift);
  }, [still, after, lift]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -6 * lift.value }, { rotate: `${turn}deg` }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left, top }, style]}>
      {children}
    </Animated.View>
  );
}

/**
 * The way in: an email account (Supabase Auth), or a look around as a guest.
 * The design's Apple and Google buttons come back once those sign-ins are set up on the server.
 */
export default function LoginScreen() {
  useScreenReady();
  const insets = useSafeAreaInsets();
  const roam = useRoam();
  const lang = useLang();
  const c = useThemeColors();
  const scheme = useAppColorScheme();
  const clear = `${c.background}00`;

  const [mode, setMode] = useState<"in" | "up">("up");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const valid = /\S+@\S+\.\S+/.test(email) && password.length >= 8 && (mode === "in" || !nameProblem(name));

  const guest = () => {
    roam.continueAsGuest();
    router.replace("/");
  };
  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { display_name: tidyName(name) } } });
        if (error) throw error;
        if (!data.session) {
          Alert.alert("Check your email", "Confirm your address, then sign in.");
          setMode("in");
          return;
        }
      }
      if (router.canDismiss()) router.dismissAll();
      router.replace("/");
    } catch (e) {
      Alert.alert(mode === "in" ? "Sign in" : "Create account", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const field = [typeScale.body, { flex: 1, minWidth: 0, fontSize: 16, color: c.foreground, paddingVertical: 12, lineHeight: undefined }];
  const box = "min-h-[52px] flex-row items-center rounded-full border border-border bg-card px-4";

  return (
    <View className="flex-1 bg-background">
      {/* The island behind everything, dimmed and melting into the ground before the buttons. */}
      <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0 }} className="items-center">
        <View style={{ width: "100%", maxWidth: MAP_MAX, aspectRatio: MAP_RATIO }}>
          <Image
            source={art[scheme]}
            style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", opacity: scheme === "light" ? 0.7 : 0.55 }}
            contentFit="fill"
            accessible={false}
          />
          <LinearGradient colors={[c.background, clear]} style={{ position: "absolute", top: 0, left: 0, right: 0, height: "22%" }} />
          <LinearGradient colors={[clear, `${c.background}D9`, c.background]} locations={[0, 0.4, 0.8]} style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "62%" }} />
          <LinearGradient colors={[c.background, clear]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: 40 }} />
          <LinearGradient colors={[clear, c.background]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: "absolute", top: 0, bottom: 0, right: 0, width: 40 }} />
        </View>
      </View>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
    <ScrollView
      className="flex-1"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        readable,
        { padding: 16, paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24, gap: 24, flexGrow: 1 },
      ]}
    >
      <View className="flex-1 items-center justify-center gap-3">
        {/* Bua with three county seals drifting around him: Connacht green, Leinster gold and Munster blue. */}
        <View style={{ width: 272, height: 196 }}>
          <View style={{ position: "absolute", left: 64, top: 26 }} className="h-[144px] w-[144px] overflow-hidden rounded-full border-2 border-gold bg-foreground">
            <Image source={finnWelcome} style={{ flex: 1 }} contentFit="cover" accessibilityLabel="Bua the puffin" />
          </View>
          <Drift left={4} top={18} turn={-10} after={0}>
            <WaxSeal size={60} province="Connacht" stamped icon="waves" />
          </Drift>
          <Drift left={212} top={0} turn={8} after={700}>
            <WaxSeal size={52} province="Leinster" stamped icon="castle" />
          </Drift>
          <Drift left={196} top={128} turn={-6} after={1400}>
            <WaxSeal size={66} province="Munster" stamped icon="landscape" />
          </Drift>
        </View>
        <T v="label" className="text-primary">
          {mode === "in" ? lang.ga("Fáilte ar ais", "Welcome back") : lang.ga("Céad míle fáilte", "Welcome, traveller")}
        </T>
        <T v="display" className="text-center">
          Your Irish journey awaits
        </T>
        <T className="text-center text-muted-foreground">
          {mode === "in" ? "Sign in to carry on with your passport, badges and friends." : "Create an account to check in at real places and race your friends."}
        </T>
      </View>

      <View className="gap-3">
        <View className="flex-row justify-center gap-2">
          <Chip label="Create account" selected={mode === "up"} onPress={() => setMode("up")} />
          <Chip label="Sign in" selected={mode === "in"} onPress={() => setMode("in")} />
        </View>
        {mode === "up" ? (
          <View className={box}>
            <TextInput value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={c.mutedForeground} accessibilityLabel="Your name" autoComplete="name" textContentType="name" autoCapitalize="words" maxLength={NAME_MAX} style={field} />
          </View>
        ) : null}
        <View className={box}>
          <TextInput value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor={c.mutedForeground} accessibilityLabel="Email" autoComplete="email" textContentType="emailAddress" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} style={field} />
        </View>
        <View className={box}>
          <TextInput value={password} onChangeText={setPassword} placeholder="Password (8+ characters)" placeholderTextColor={c.mutedForeground} accessibilityLabel="Password" secureTextEntry autoComplete={mode === "in" ? "current-password" : "new-password"} textContentType={mode === "in" ? "password" : "newPassword"} onSubmitEditing={submit} style={field} />
        </View>
        <PillButton label={busy ? "One moment…" : mode === "in" ? "Sign in" : "Create account"} disabled={!valid || busy} onPress={submit} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continue as guest"
          onPress={guest}
          className="min-h-[44px] items-center justify-center px-4 active:opacity-70"
        >
          <T v="label" className="text-muted-foreground">
            Continue as guest
          </T>
        </Pressable>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Privacy policy"
          onPress={() => router.push("/privacy")}
          className="min-h-[44px] items-center justify-center px-4 active:opacity-70"
        >
          <T v="label" className="text-muted-foreground underline">
            Privacy policy
          </T>
        </Pressable>
      </View>
    </ScrollView>
    </KeyboardAvoidingView>
    </View>
  );
}
