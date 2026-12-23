import { router } from "expo-router";
import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Share, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FriendRequests } from "@/components/roam/FriendRequests";
import { Icon } from "@/components/roam/Icon";
import { T, type } from "@/components/roam/T";
import { Panel, PillButton, TopBar } from "@/components/roam/ui";
import { useToast } from "@/components/ui/Toast";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

/** Add someone with their friend code, answer the people who added you, and share your own code. */
export default function AddFriendScreen() {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const roam = useRoam();
  const toast = useToast();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const add = async () => {
    if (!code.trim() || busy) return;
    setBusy(true);
    try {
      const result = await roam.addFriend(code);
      success();
      setCode("");
      toast.show({ message: result === "accepted" ? "You're now friends" : "Friend request sent" });
    } catch (e) {
      Alert.alert("Add a friend", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const invite = async () => {
    try {
      await Share.share({ message: `Join me on Bua and add my friend code: ${roam.friendCode}` });
    } catch {
      toast.show({ message: `Your code is ${roam.friendCode}` });
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, gap: 24 }]}
      >
        <TopBar title="Add a friend" />
        {roam.hasAccount ? (
          <>
            <Panel className="gap-3">
              <T v="titleLg">Got a friend's code?</T>
              <View className="min-h-[52px] flex-row items-center gap-2 rounded-full border border-border bg-surface-high px-4">
                <Icon name="person_add" size={20} color={c.primary} />
                <TextInput
                  value={code}
                  onChangeText={setCode}
                  placeholder="Friend code"
                  placeholderTextColor={c.mutedForeground}
                  accessibilityLabel="Friend code"
                  returnKeyType="done"
                  autoCorrect={false}
                  autoCapitalize="characters"
                  onSubmitEditing={add}
                  style={[type.mono, { flex: 1, minWidth: 0, fontSize: 16, color: c.foreground, paddingVertical: 12, lineHeight: undefined }]}
                />
              </View>
              <PillButton size="md" label={busy ? "Adding…" : "Add friend"} disabled={busy || !code.trim()} onPress={add} />
            </Panel>
            <FriendRequests />
            <Panel className="gap-3">
              <T v="titleLg">Your code</T>
              <T v="mono" selectable className="text-gold" style={{ fontSize: 20, lineHeight: 28 }}>
                {roam.friendCode || "…"}
              </T>
              <T className="text-muted-foreground">Send it to a friend. Once they add you, you'll see each other on the friends board.</T>
              <PillButton size="md" tone="quiet" icon="share" label="Share code" disabled={!roam.friendCode} onPress={invite} />
            </Panel>
          </>
        ) : (
          <Panel className="gap-3">
            <T v="titleLg">Friends need an account</T>
            <T className="text-muted-foreground">Create one to get your own friend code. The progress on this phone comes with you.</T>
            <PillButton size="md" label="Sign in or create account" onPress={() => router.push("/login")} />
          </Panel>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
