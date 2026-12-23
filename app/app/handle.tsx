import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/roam/Icon";
import { T, type } from "@/components/roam/T";
import { Panel, PillButton, TopBar } from "@/components/roam/ui";
import { useToast } from "@/components/ui/Toast";
import { HANDLE_MAX, handleProblem, tidyHandle } from "@/lib/game";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

/** Your own @handle, kept on this phone until the server can promise that nobody else has it. */
export default function HandleScreen() {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const roam = useRoam();
  const toast = useToast();
  const [text, setText] = useState(roam.handle);

  const typed = tidyHandle(text);
  const same = typed === roam.handle;
  const problem = same ? null : handleProblem(text);

  const save = () => {
    if (roam.setHandle(text)) return;
    tick();
    toast.show({ message: `Your handle is now @${typed}` });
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
          <TopBar title="Your handle" />
          <T className="text-muted-foreground">
            Your handle shows on your profile. It is only on this phone for now, so friends add you with your friend code instead.
          </T>
        </View>

        <Panel className="gap-3">
          <View className={`min-h-[52px] flex-row items-center gap-1 rounded-full border bg-surface-high px-4 ${problem ? "border-destructive" : "border-border"}`}>
            <Icon name="alternate_email" size={20} color={c.primary} />
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="yourname"
              placeholderTextColor={c.mutedForeground}
              accessibilityLabel="Your handle"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
              maxLength={HANDLE_MAX + 8}
              returnKeyType="done"
              onSubmitEditing={save}
              style={[type.mono, { flex: 1, minWidth: 0, fontSize: 16, color: c.foreground, paddingVertical: 12, lineHeight: undefined }]}
            />
          </View>
          <T v="label" accessibilityLiveRegion="polite" className={problem ? "text-destructive" : "text-muted-foreground"}>
            {problem ?? (same ? `This is your handle now: @${roam.handle}` : `@${typed} looks good`)}
          </T>
          <T v="label" className="text-muted-foreground" style={{ fontFamily: "Inter_400Regular" }}>
            Letters, numbers and underscores, 3 to {HANDLE_MAX} characters.
          </T>
          <PillButton label={same ? "Saved" : `Save @${problem ? "handle" : typed}`} disabled={same || !!problem} onPress={save} />
        </Panel>

        <PillButton tone="quiet" icon="person_add" label="Open my friend code" onPress={() => router.push("/add-friend")} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
