import { Redirect, router } from "expo-router";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useNow } from "@/components/native/useNow";
import { T } from "@/components/roam/T";
import { PillButton } from "@/components/roam/ui";
import { badge, WORD_XP, wordOfDay } from "@/lib/game";
import { useToast } from "@/components/ui/Toast";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useScreenReady } from "@/lib/ready";
import { useLang, useRoam } from "@/lib/store";

/** The word of the day as a flashcard: the word, how to say it, what it means and a sentence that uses it. */
export default function WordScreen() {
  useScreenReady();
  const insets = useSafeAreaInsets();
  const roam = useRoam();
  const lang = useLang();
  const toast = useToast();
  const word = wordOfDay(useNow("minute"));

  // The Irish word of the day is left out when the app is set to English only.
  if (lang.english) return <Redirect href="/" />;

  const card = (
    <View className="bg-card" style={[readable, { paddingHorizontal: 24, paddingTop: 32, paddingBottom: insets.bottom + 20, gap: 20 }]}>
      <View className="gap-2">
        <T v="label" className="text-primary">
          Focal an Lae · Word of the day
        </T>
        <T v="display" accessibilityRole="header" style={{ fontSize: 40, lineHeight: 46 }}>
          {word.irish}
        </T>
        <View className="flex-row items-center gap-2" accessible accessibilityLabel={`Say it: ${word.say}`}>
          <T v="label" className="text-muted-foreground">
            Say it
          </T>
          <View className="rounded-full bg-gold-container px-3 py-1">
            <T v="figure" className="text-gold-soft">
              {word.say}
            </T>
          </View>
        </View>
      </View>

      <View className="gap-1">
        <T v="label" className="text-muted-foreground">
          Meaning
        </T>
        <T v="titleLg">{word.meaning}</T>
      </View>

      <View className="gap-1 border-l-2 border-gold/60 pl-3">
        <T v="label" className="text-muted-foreground">
          In a sentence
        </T>
        <T v="bodyLg" style={{ fontFamily: "Inter_400Regular_Italic" }}>
          {word.example}
        </T>
        <T className="text-muted-foreground">{word.exampleMeaning}</T>
      </View>

      {roam.wordCollected ? (
        <PillButton tone="quiet" label="Collected. Close" onPress={() => router.back()} />
      ) : (
        <PillButton
          tone="gold"
          label={`Collect +${WORD_XP} XP`}
          onPress={() => {
            success();
            const earned = roam.collectWord();
            router.back();
            for (const id of earned) toast.show({ message: `Badge earned: ${badge(id)?.name ?? id}` });
          }}
        />
      )}
    </View>
  );
  // On a phone the system draws the sheet around the card; in Quick view the screen dims Home and seats the card itself.
  if (Platform.OS !== "web") return card;
  return (
    <View className="flex-1 justify-end">
      <Pressable accessibilityRole="button" accessibilityLabel="Close the word card" onPress={() => router.back()} style={StyleSheet.absoluteFill} className="bg-background/80" />
      <View className="overflow-hidden rounded-t-hero border-t border-border bg-card">{card}</View>
    </View>
  );
}
