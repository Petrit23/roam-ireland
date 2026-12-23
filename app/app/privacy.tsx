import { Linking, Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { PillButton, TopBar } from "@/components/roam/ui";
import { useToast } from "@/components/ui/Toast";
import { readable } from "@/lib/layout";
import { PRIVACY_EMAIL, PRIVACY_SECTIONS, PRIVACY_SUMMARY, PRIVACY_UPDATED } from "@/lib/privacy";
import { useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

/** The privacy policy, reached from the profile and from the sign-in screen: the short answer first, then each part in full. */
export default function PrivacyScreen() {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const roam = useRoam();
  const toast = useToast();

  const write = () => {
    Linking.openURL(`mailto:${PRIVACY_EMAIL}?subject=${encodeURIComponent("Bua privacy question")}`).catch(() =>
      toast.show({ message: `No mail app found. Write to ${PRIVACY_EMAIL}` }),
    );
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={[readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, gap: 32 }]}
    >
      <View className="gap-4">
        <TopBar title="Privacy policy" />
        <View className="gap-2">
          <View className="flex-row items-center gap-1.5">
            <Icon name="verified_user" size={16} color={c.primary} filled />
            <T v="label" className="flex-1 text-primary">
              Last updated {PRIVACY_UPDATED}
            </T>
          </View>
          <T v="headline" accessibilityRole="header">
            {PRIVACY_SUMMARY.title}
          </T>
          <T v="bodyLg" className="text-muted-foreground">
            {PRIVACY_SUMMARY.body}
          </T>
        </View>
      </View>

      {PRIVACY_SECTIONS.map((section) => (
        <View key={section.title} className="gap-3">
          <T v="titleLg" accessibilityRole="header">
            {section.title}
          </T>
          {section.text?.map((line) => (
            <T key={line} v="bodyLg">
              {line}
            </T>
          ))}
          {section.points ? (
            <View className="gap-2">
              {section.points.map((point) => (
                <View key={point} className="flex-row items-start gap-3">
                  <View className="mt-[9px] h-[6px] w-[6px] rounded-full bg-primary" />
                  <T v="bodyLg" className="flex-1">
                    {point}
                  </T>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ))}

      <View className="gap-3">
        <T v="titleLg" accessibilityRole="header">
          Questions
        </T>
        {PRIVACY_EMAIL ? (
        <>
        <T v="bodyLg">Write to us about anything in this policy and we'll answer.</T>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Email ${PRIVACY_EMAIL}`}
          onPress={write}
          className="min-h-[56px] flex-row items-center gap-3 rounded-hero border border-border bg-card px-4 py-3 active:bg-surface-high"
        >
          <Icon name="mail" size={20} color={c.primary} />
          <T v="titleMd" className="flex-1">
            {PRIVACY_EMAIL}
          </T>
          <Icon name="chevron_right" size={16} color={c.mutedForeground} />
        </Pressable>
        </>
        ) : (
          <T v="bodyLg">A contact address will be added here before the app is published.</T>
        )}
        {roam.signedIn ? <PillButton tone="quiet" label="Delete my data" onPress={() => router.push("/delete-account")} /> : null}
      </View>
    </ScrollView>
  );
}
