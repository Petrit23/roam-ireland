import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/roam/Icon";
import { T, type } from "@/components/roam/T";
import { Initials, Panel, PillButton, TopBar } from "@/components/roam/ui";
import { useToast } from "@/components/ui/Toast";
import { initialsOf, NAME_MAX, nameProblem, tidyName } from "@/lib/game";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

/** Your name as it reads on your profile, on Home and on the boards. Unlike the handle, others may share it. */
export default function NameScreen() {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const roam = useRoam();
  const toast = useToast();
  const [text, setText] = useState(roam.name);

  const typed = tidyName(text);
  const same = typed === roam.name;
  const problem = same ? null : nameProblem(text);

  const save = () => {
    if (same || roam.setName(text)) return;
    tick();
    toast.show({ message: `Your name is now ${typed}` });
    router.back();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, gap: 24 }]}
      >
        <View className="gap-3">
          <TopBar title="Your name" />
          <T className="text-muted-foreground">This is how you read on your profile, on Home and on the leaderboards. Friends add you with your friend code, so your name can be anything you like.</T>
        </View>

        <Panel className="gap-3">
          <View className="flex-row items-center gap-3">
            <Initials text={initialsOf(problem ? roam.name : typed)} size={52} />
            <View className={`min-h-[52px] flex-1 flex-row items-center gap-2 rounded-full border bg-surface-high px-4 ${problem ? "border-destructive" : "border-border"}`}>
              <Icon name="person" size={20} color={c.primary} />
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Your name"
                placeholderTextColor={c.mutedForeground}
                accessibilityLabel="Your name"
                autoCapitalize="words"
                autoCorrect={false}
                autoComplete="name"
                textContentType="name"
                maxLength={NAME_MAX + 8}
                returnKeyType="done"
                onSubmitEditing={save}
                style={[type.body, { flex: 1, minWidth: 0, fontSize: 16, color: c.foreground, paddingVertical: 12, lineHeight: undefined }]}
              />
            </View>
          </View>
          <T v="label" accessibilityLiveRegion="polite" className={problem ? "text-destructive" : "text-muted-foreground"}>
            {problem ?? (same ? `This is your name now: ${roam.name}` : `Up to ${NAME_MAX} characters.`)}
          </T>
          <PillButton label={same ? "Saved" : "Save name"} disabled={same || !!problem} onPress={save} />
        </Panel>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
