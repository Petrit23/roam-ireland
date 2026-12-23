import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { T } from "@/components/roam/T";
import { PillButton, TopBar } from "@/components/roam/ui";
import { Input } from "@/components/ui/Input";
import { CIRCLE_LIMIT, CIRCLE_NAME_MAX, circleNameOk } from "@/lib/game";
import { readable } from "@/lib/layout";
import { useRoam } from "@/lib/store";

/** Start a private circle: name it, then share its code or link. */
export default function NewCircleScreen() {
  const insets = useSafeAreaInsets();
  const roam = useRoam();
  const [name, setName] = useState("");
  const full = roam.circles.length >= CIRCLE_LIMIT;

  const create = () => {
    const circle = roam.createCircle(name);
    if (circle) router.replace(`/circle/${circle.id}`);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, gap: 16 }]}
      >
        <TopBar title="New circle" />
        <View className="gap-1">
          <T v="headline">Name your circle</T>
          <T className="text-muted-foreground">A private board for your family, club or group. Only people with its code or link can join.</T>
        </View>
        <Input
          autoFocus
          value={name}
          onChangeText={setName}
          maxLength={CIRCLE_NAME_MAX}
          placeholder="The Murphy family"
          accessibilityLabel="Circle name"
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={create}
          className="rounded-card border border-border"
        />
        {full ? (
          <T v="label" className="text-gold">
            You can be in {CIRCLE_LIMIT} circles at once. Leave one to start another.
          </T>
        ) : null}
        <PillButton label="Create circle" disabled={full || !circleNameOk(name)} onPress={create} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
