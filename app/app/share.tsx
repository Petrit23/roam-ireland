import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { ScrollView, Share, View, type ViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ShareCard, shareCardHeight } from "@/components/roam/ShareCard";
import { T } from "@/components/roam/T";
import { Panel, PillButton, TopBar } from "@/components/roam/ui";
import { useToast } from "@/components/ui/Toast";
import { shareable, shareWords } from "@/lib/game";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { canSharePicture, sharePicture } from "@/lib/shareImage";
import { useRoam } from "@/lib/store";

const CARD_MAX = 330;

/** A share card before it goes out: the picture as it will be sent, and one button that opens the share sheet. */
export default function ShareScreen() {
  const params = useLocalSearchParams<{ kind?: string; id?: string }>();
  const insets = useSafeAreaInsets();
  const roam = useRoam();
  const toast = useToast();
  const card = useRef<ViewInstance>(null);
  const [room, setRoom] = useState(0);
  const [busy, setBusy] = useState(false);

  const kind = params.kind ?? "";
  const id = params.id ?? "";
  const width = Math.min(CARD_MAX, room);

  if (!shareable(kind, id, roam)) {
    return (
      <ScrollView className="flex-1 bg-background" contentContainerStyle={[readable, { padding: 16, paddingTop: insets.top + 8, gap: 16 }]}>
        <TopBar title="Share" />
        <Panel className="gap-3">
          <T v="titleLg">Nothing to share here yet</T>
          <T className="text-muted-foreground">A stamp or a badge gets its share card once you've earned it.</T>
          <PillButton size="md" label="Open passport" onPress={() => router.replace("/passport")} />
        </Panel>
      </ScrollView>
    );
  }

  const words = shareWords(kind, id, roam);
  const send = async () => {
    if (busy) return;
    tick();
    setBusy(true);
    try {
      if (await sharePicture(card.current, "Share your card")) success();
      else await Share.share({ message: words });
    } catch {
      toast.show({ message: "Sharing isn't available here" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView className="flex-1" contentContainerStyle={[readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: 16, gap: 16 }]}>
        <TopBar title="Share" />
        <View className="items-center" onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
          {width > 0 ? (
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Your share card. ${words}`}
              className="overflow-hidden rounded-hero border border-border"
              style={{ width, height: shareCardHeight(width) }}
            >
              <ShareCard ref={card} kind={kind} id={id} width={width} />
            </View>
          ) : null}
        </View>
      </ScrollView>
      <View style={[readable, { paddingHorizontal: 16, paddingTop: 8, paddingBottom: insets.bottom + 12, gap: 8 }]}>
        {canSharePicture ? null : (
          <T v="label" className="text-center text-muted-foreground">
            The picture can't be sent from here, so this shares the words on it instead.
          </T>
        )}
        <PillButton tone="gold" icon="share" label={canSharePicture ? "Share card" : "Share the words"} disabled={busy} onPress={send} />
      </View>
    </View>
  );
}
