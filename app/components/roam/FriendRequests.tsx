import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, View } from "react-native";

import { T } from "@/components/roam/T";
import { CircleButton, Initials, Panel, PillButton, SectionTitle } from "@/components/roam/ui";
import { useToast } from "@/components/ui/Toast";
import type { Friend } from "@/lib/game";
import { success, tick } from "@/lib/haptics";
import { useRoam } from "@/lib/store";

/** The people who have asked to be your friend, each with Accept and Decline; nothing is drawn when nobody has. */
export function FriendRequests() {
  const roam = useRoam();
  const toast = useToast();
  const people = roam.incomingList;
  const [busy, setBusy] = useState(false);
  if (people.length === 0) return null;

  const answer = async (p: Friend, yes: boolean) => {
    setBusy(true);
    try {
      await roam.answerRequest(p.id, yes);
      if (yes) success();
      else tick();
      const first = p.name.split(" ")[0];
      toast.show({ message: yes ? `You and ${first} are now friends` : `Request from ${first} declined` });
    } catch (e) {
      Alert.alert("Friend requests", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="gap-3">
      <SectionTitle
        title="Friend requests"
        trailing={
          <T v="mono" className="text-gold">
            {people.length} waiting
          </T>
        }
      />
      <Panel className="gap-2 p-3">
        {people.map((p) => (
          <Pressable
            key={p.id}
            accessibilityRole="link"
            accessibilityLabel={`${p.name} wants to be friends. See their profile`}
            onPress={() => router.push(`/friend/${p.id}`)}
            className="min-h-[60px] flex-row items-center gap-2 rounded-card border border-border bg-surface-low px-2.5 py-2 active:bg-surface-highest"
          >
            <Initials text={p.initials} tone={p.tone} />
            <View className="flex-1 gap-0.5">
              <T v="labelLg">{p.name}</T>
            </View>
            <CircleButton icon="close" label={`Decline the request from ${p.name}`} onPress={() => { if (!busy) answer(p, false); }} />
            <PillButton size="md" className="px-4" label="Accept" accessibilityLabel={`Accept the request from ${p.name}`} disabled={busy} onPress={() => answer(p, true)} />
          </Pressable>
        ))}
      </Panel>
    </View>
  );
}
