import { router } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CountyFlag } from "@/components/roam/CountyFlag";
import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { SectionTitle, TopBar } from "@/components/roam/ui";
import { COUNTIES, PROVINCES } from "@/lib/game";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useLang, useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** Picks the county you play for on the weekly county board. */
export default function CountyScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const roam = useRoam();
  const lang = useLang();

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={[readable, { padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, gap: 24 }]}
    >
      <View className="gap-3">
        <TopBar title="Home county" />
        <T className="text-muted-foreground">
          Pick the county you play for. Your XP will count toward it once the county board goes live.
        </T>
      </View>
      {PROVINCES.map((p) => (
        <View key={p.name} className="gap-3">
          <SectionTitle title={lang.ga(`${p.name} · ${p.irish}`, p.name)} />
          <View accessibilityRole="radiogroup" className="overflow-hidden rounded-hero border border-border bg-card">
            {COUNTIES.filter((k) => k.province === p.name)
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((k, i) => {
                const on = roam.county === k.name;
                return (
                  <Pressable
                    key={k.name}
                    accessibilityRole="radio"
                    accessibilityLabel={`Co. ${k.name}`}
                    accessibilityState={{ checked: on }}
                    onPress={() => {
                      tick();
                      roam.setCounty(k.name);
                      router.back();
                    }}
                    className={cn("min-h-[56px] flex-row items-center gap-3 px-4 py-2 active:bg-surface-high", i > 0 && "border-t border-border", on && "bg-surface-high")}
                  >
                    <CountyFlag county={k.name} width={30} />
                    <View className="flex-1">
                      <T v="titleMd">{k.name}</T>
                      {lang.english ? null : <T className="text-muted-foreground">{k.irish}</T>}
                    </View>
                    {on ? <Icon name="check" size={18} color={c.primary} /> : null}
                  </Pressable>
                );
              })}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
