import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { T, type as typeScale } from "@/components/roam/T";
import { Chip, CircleButton, finnWelcome, Panel, PillButton } from "@/components/roam/ui";
import { readable } from "@/lib/layout";
import { supabase } from "@/lib/supabase";
import { useThemeColors } from "@/lib/theme";

/** Email + password sign in / sign up (Supabase Auth). The display name is read by handle_new_user(). */
export default function SignInScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<"in" | "up">("up");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const submit = async () => {
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        close();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim() } },
        });
        if (error) throw error;
        if (!data.session) {
          Alert.alert("Check your email", "Confirm your address, then sign in.");
          setMode("in");
        } else {
          close();
        }
      }
    } catch (e) {
      Alert.alert(mode === "in" ? "Sign in" : "Create account", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const valid = /\S+@\S+\.\S+/.test(email) && password.length >= 8 && (mode === "in" || name.trim().length >= 2);
  const field = [typeScale.body, { flex: 1, minWidth: 0, color: c.foreground, paddingVertical: 12, lineHeight: undefined }];
  const box = "min-h-[52px] flex-row items-center rounded-full border border-border bg-surface-low px-4";

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, gap: 20 }]}
      >
        <View className="flex-row items-center justify-between">
          <T v="titleLg">Irish Roam</T>
          <CircleButton icon="close" label="Close" onPress={close} />
        </View>

        <Panel className="items-center gap-2 py-6">
          <LinearGradient colors={[c.primary, c.gold]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 104, height: 104, borderRadius: 52, padding: 4 }}>
            <View className="flex-1 overflow-hidden rounded-full border-2 border-background bg-foreground">
              <Image source={finnWelcome} style={{ flex: 1 }} contentFit="cover" accessibilityLabel="Finn the puffin" />
            </View>
          </LinearGradient>
          <T v="label" className="pt-2 text-center text-primary">
            {mode === "up" ? "Céad Míle Fáilte · Welcome" : "Fáilte ar ais · Welcome back"}
          </T>
          <T v="headline" className="text-center">
            {mode === "up" ? "Start your passport" : "Sign in to keep roaming"}
          </T>
          <T className="text-center text-muted-foreground">Your XP, stamps and friends are saved to your account.</T>
        </Panel>

        <View className="flex-row gap-2">
          <Chip label="Create account" selected={mode === "up"} onPress={() => setMode("up")} />
          <Chip label="Sign in" selected={mode === "in"} onPress={() => setMode("in")} />
        </View>

        <View className="gap-3">
          {mode === "up" ? (
            <View className={box}>
              <TextInput value={name} onChangeText={setName} placeholder="Your name" maxLength={30} placeholderTextColor={c.mutedForeground}
                accessibilityLabel="Display name" autoComplete="name" style={field} />
            </View>
          ) : null}
          <View className={box}>
            <TextInput value={email} onChangeText={setEmail} placeholder="Email" autoCapitalize="none" keyboardType="email-address"
              autoComplete="email" placeholderTextColor={c.mutedForeground} accessibilityLabel="Email" style={field} />
          </View>
          <View className={box}>
            <TextInput value={password} onChangeText={setPassword} placeholder="Password (8+ characters)" secureTextEntry
              autoComplete={mode === "in" ? "current-password" : "new-password"} placeholderTextColor={c.mutedForeground}
              accessibilityLabel="Password" style={field} onSubmitEditing={() => valid && submit()} />
          </View>
        </View>

        <PillButton
          label={busy ? "One moment…" : mode === "in" ? "Sign in" : "Create account"}
          disabled={!valid || busy}
          onPress={submit}
        />
        <T v="small" className="text-center text-muted-foreground">
          We only use your location when you tap Check in, and never show it to other players.
        </T>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
