import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { Panel, PillButton, TopBar } from "@/components/roam/ui";
import { Input } from "@/components/ui/Input";
import { JOIN_PROBLEMS, joinCircle, OPEN_CIRCLES } from "@/lib/game";
import { readable } from "@/lib/layout";
import { useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

/** Join a private circle with its code, or straight from an invite link (which opens this screen with the code filled in). */
export default function JoinCircleScreen() {
  const params = useLocalSearchParams<{ code?: string }>();
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const roam = useRoam();
  const [text, setText] = useState(typeof params.code === "string" ? params.code : "");
  const [tried, setTried] = useState(false);

  // What joining would do with what is typed so far; nothing changes until Join is pressed.
  const look = joinCircle(roam.circles, text);
  const found = look.circle;
  const others = OPEN_CIRCLES.filter((o) => !roam.circles.some((m) => m.id === o.id));

  const join = () => {
    const result = roam.joinCircle(text);
    if (result.ok) router.replace(`/circle/${result.circle.id}`);
    else setTried(true);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, gap: 16 }]}
      >
        <TopBar title="Join a circle" />
        <View className="gap-1">
          <T v="headline">{found && look.ok ? `Join ${found.name}?` : "Enter a circle code"}</T>
          <T className="text-muted-foreground">
            {found && look.ok
              ? `${found.members.length} ${found.members.length === 1 ? "member" : "members"} are on its weekly board.`
              : "Type the code you were given, or paste the invite link."}
          </T>
        </View>
        <View className="gap-2">
          <Input
            autoFocus={!params.code}
            value={text}
            onChangeText={(t) => {
              setText(t);
              setTried(false);
            }}
            placeholder="WEXF-2C6R"
            accessibilityLabel="Circle code or invite link"
            autoCapitalize="characters"
            autoCorrect={false}
            returnKeyType="join"
            onSubmitEditing={join}
            className="rounded-card border border-border"
            style={{ fontFamily: "JetBrainsMono_600SemiBold", letterSpacing: 1 }}
          />
          {!look.ok && (tried || look.problem === "already" || look.problem === "full") && text.trim() ? (
            <T v="label" className="text-gold">
              {JOIN_PROBLEMS[look.problem]}
            </T>
          ) : null}
        </View>
        {!look.ok && look.problem === "already" && found ? (
          <PillButton label={`Open ${found.name}`} onPress={() => router.replace(`/circle/${found.id}`)} />
        ) : (
          <PillButton label={look.ok ? "Join circle" : "Join"} disabled={!text.trim()} onPress={join} />
        )}

        {others.length > 0 ? (
          <View className="gap-2 pt-4">
            <T v="titleLg">Example circles</T>
            <T v="label" className="text-muted-foreground" style={{ fontFamily: "Inter_400Regular" }}>
              Made-up circles to try joining with.
            </T>
            <Panel className="gap-2 p-3">
              {others.map((o) => (
                <Pressable
                  key={o.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Use the code for ${o.name}`}
                  onPress={() => {
                    setText(o.code);
                    setTried(false);
                  }}
                  className="min-h-[52px] flex-row items-center gap-3 rounded-card border border-border bg-surface-low px-3 py-2 active:bg-surface-highest"
                >
                  <Icon name="group" size={20} color={c.primary} filled />
                  <T v="labelLg" className="flex-1">
                    {o.name}
                  </T>
                  <T v="mono" className="text-gold">
                    {o.code}
                  </T>
                </Pressable>
              ))}
            </Panel>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
