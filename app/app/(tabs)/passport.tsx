import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { BadgePin } from "@/components/roam/BadgePin";
import { Glyph } from "@/components/roam/Glyph";
import { Icon } from "@/components/roam/Icon";
import { PressSpring } from "@/components/roam/motion";
import { PassportMap } from "@/components/roam/PassportMap";
import { WaxSeal } from "@/components/roam/WaxSeal";
import { T } from "@/components/roam/T";
import { Chip, Panel, PillButton, SectionTitle, TopBar, useTabInsets } from "@/components/roam/ui";
import { type Badge, BADGES, type County, hasBadge, passportPercent, PROVINCE_ICON, type Province, provincePages, TOTAL_COUNTIES } from "@/lib/game";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useLang, useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** Each seal sits at its own slight angle, the same every time, as if pressed by hand. */
function sealTilt(name: string): number {
  let sum = 0;
  for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i);
  return (sum % 13) - 6;
}

export default function PassportScreen() {
  const c = useThemeColors();
  const pad = useTabInsets();
  const roam = useRoam();
  const lang = useLang();
  const [folded, setFolded] = useState<Province[]>([]);
  const [badgeFilter, setBadgeFilter] = useState<"earned" | "all">("earned");
  const [gridW, setGridW] = useState(0);

  const count = roam.stamped.length;
  const percent = passportPercent(count);
  const isStamped = (county: County) => roam.stamped.includes(county.name);
  const pages = provincePages(roam.stamped);
  // The tiles sit three across inside a panel.
  const tile = gridW > 0 ? (gridW - 16) / 3 : 0;

  const isEarned = (b: Badge) => hasBadge(b.id, roam.badges, count);
  const earnedCount = BADGES.filter(isEarned).length;
  // Earned badges lead, as collected stamps do.
  const shownBadges = [...BADGES.filter(isEarned), ...(badgeFilter === "all" ? BADGES.filter((b) => !isEarned(b)) : [])];

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[readable, { paddingVertical: 16, paddingTop: pad.top + 8, paddingBottom: pad.bottom + 16, gap: 24 }]}
    >
      <View className="gap-4 px-4">
        <TopBar />
        <PassportMap
          stamped={roam.stamped}
          footer={
            <>
              <View className="flex-row items-center gap-1 rounded-full border border-gold/30 bg-gold-container px-2.5 py-1">
                <Icon name="auto_awesome" size={14} color={c.gold} filled />
                <T v="mono" className="text-gold">
                  {percent}%
                </T>
              </View>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Open the map of Ireland"
                onPress={() => router.navigate("/explore")}
                className="min-h-[44px] justify-center active:opacity-70"
              >
                <View className="h-[30px] flex-row items-center gap-1 rounded-full border border-border bg-card/95 pl-3 pr-1.5">
                  <T v="label" className="text-foreground">
                    Open map
                  </T>
                  <Icon name="chevron_right" size={16} color={c.mutedForeground} />
                </View>
              </Pressable>
            </>
          }
        >
          <View className="flex-row items-center gap-1.5">
            <Glyph name="harp" size={16} color={c.gold} />
            <T v="label" className="text-primary">
              {lang.ga("Éire · Pas Taistil", "Travel Pass")}
            </T>
          </View>
          <T v="headline">Ireland Passport</T>
          <T v="italic" className="text-muted-foreground">
            {lang.ga("Go n-éirí an bóthar leat", "May the road rise to meet you")}
          </T>
        </PassportMap>
        <Panel className="gap-3">
          <View className="flex-row items-center justify-between gap-3">
            <T v="labelLg" className="flex-1">
              {count} of {TOTAL_COUNTIES} counties stamped
            </T>
            <T className="text-muted-foreground">Tap any seal</T>
          </View>
          <View
            className="h-[8px] overflow-hidden rounded-full bg-surface-highest"
            accessibilityRole="progressbar"
            accessibilityLabel={`${count} of ${TOTAL_COUNTIES} counties stamped`}
          >
            <View className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
          </View>
          <PillButton size="md" tone="gold" icon="share" label="Share passport" onPress={() => router.push("/share?kind=passport")} />
        </Panel>
      </View>

      <View className="gap-3 px-4">
        <SectionTitle
          title="County Stamps"
          trailing={
            <T v="mono" className="text-gold">
              {count} / {TOTAL_COUNTIES}
            </T>
          }
        />
        {/* Always on the page, so the tiles keep their width when every province is folded away. */}
        <View className="mx-4" onLayout={(e) => setGridW(e.nativeEvent.layout.width - 2)} />
        {pages.map((page) => {
          const open = !folded.includes(page.name);
          return (
            <Panel key={page.name} className="gap-3">
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                accessibilityLabel={`${page.name}, ${page.stamped} of ${page.total} counties stamped. ${open ? "Hide" : "Show"} its stamps`}
                onPress={() => {
                  tick();
                  setFolded((f) => (open ? [...f, page.name] : f.filter((n) => n !== page.name)));
                }}
                className="min-h-[44px] flex-row items-center gap-3 active:opacity-70"
              >
                <WaxSeal size={40} province={page.name} stamped icon={PROVINCE_ICON[page.name]} />
                <View className="flex-1">
                  <T v="titleLg">{page.name}</T>
                  <T v="small" className="text-muted-foreground">
                    {page.complete ? "Every county stamped" : lang.english ? `${page.total - page.stamped} still to stamp` : page.irish}
                  </T>
                </View>
                <T v="mono" className={page.complete ? "text-primary" : "text-gold"}>
                  {page.stamped} / {page.total}
                </T>
                <View style={{ transform: [{ rotate: open ? "-90deg" : "90deg" }] }}>
                  <Icon name="chevron_right" size={18} color={c.mutedForeground} />
                </View>
              </Pressable>
              <View className="h-[4px] overflow-hidden rounded-full bg-surface-highest">
                <View className="h-full rounded-full bg-primary" style={{ width: `${(page.stamped / page.total) * 100}%` }} />
              </View>
              {open && tile > 0 ? (
                <View className="flex-row flex-wrap gap-2">
                  {page.counties.map((county) => {
                    const stamped = isStamped(county);
                    return (
                      <PressSpring
                        key={county.name}
                        accessibilityRole="link"
                        accessibilityLabel={`Co. ${county.name}, ${stamped ? "stamped" : "not stamped yet"}. See details`}
                        onPress={() => router.push(`/stamp/${county.name}`)}
                        style={{ width: tile }}
                      >
                        <View
                          className={cn(
                            "min-h-[120px] items-center justify-center gap-1 rounded-card border p-2",
                            stamped ? "border-border bg-surface-high" : "border-dashed border-border bg-surface-low",
                          )}
                        >
                          <View style={stamped ? { transform: [{ rotate: `${sealTilt(county.name)}deg` }] } : undefined}>
                            <WaxSeal
                              size={Math.min(72, tile - 20)}
                              province={county.province}
                              stamped={stamped}
                              icon={county.icon ?? PROVINCE_ICON[county.province]}
                            />
                          </View>
                          <T v="labelLg" className={cn("text-center", stamped ? "" : "text-muted-foreground")}>
                            {county.name}
                          </T>
                          {stamped && !lang.english ? (
                            <T v="small" className="text-center text-muted-foreground">
                              {county.irish}
                            </T>
                          ) : null}
                        </View>
                      </PressSpring>
                    );
                  })}
                </View>
              ) : null}
            </Panel>
          );
        })}
        <T className="text-muted-foreground">Tap a county to see how its stamp is earned.</T>
      </View>

      <View className="gap-3">
        <View className="px-4">
          <SectionTitle
            title="Badges"
            trailing={
              <T v="mono" className="text-gold">
                {earnedCount} / {BADGES.length}
              </T>
            }
          />
        </View>
        <View className="flex-row gap-2 px-4">
          <Chip
            label={`Earned (${earnedCount})`}
            selected={badgeFilter === "earned"}
            onPress={() => {
              tick();
              setBadgeFilter("earned");
            }}
          />
          <Chip
            label={`All (${BADGES.length})`}
            selected={badgeFilter === "all"}
            onPress={() => {
              tick();
              setBadgeFilter("all");
            }}
          />
        </View>

        <View className="px-4">
          <Panel className="gap-3">
            <View className="flex-row items-center justify-between border-b border-border pb-2">
              <View className="flex-row items-center gap-1.5">
                <Glyph name="shamrock" size={16} color={c.primary} />
                <T v="label">{lang.ga("Suaitheantais", "Your Badges")}</T>
              </View>
              <T v="label" className="text-primary">
                {BADGES.length - earnedCount} still to earn
              </T>
            </View>

            <View className="flex-row flex-wrap gap-2">
              {tile > 0
                ? shownBadges.map((b) => {
                    const earned = isEarned(b);
                    return (
                      <PressSpring
                        key={b.id}
                        accessibilityRole="link"
                        accessibilityLabel={`${b.name}, ${earned ? "earned" : "not earned yet"}. See how it's earned`}
                        onPress={() => router.push(`/badge/${b.id}`)}
                        style={{ width: tile }}
                      >
                        <View
                          className={cn(
                            "min-h-[112px] items-center justify-center gap-1 rounded-card border p-2",
                            earned ? "border-border bg-surface-high" : "border-dashed border-border bg-surface-low",
                          )}
                        >
                        {earned ? (
                          <View className="absolute right-2 top-2">
                            <Glyph name="spark" size={9} color={c.gold} />
                          </View>
                        ) : null}
                        <BadgePin size={60} badge={b} earned={earned} />
                        <T v="labelLg" className={cn("text-center", earned ? "" : "text-muted-foreground")}>
                          {b.name}
                        </T>
                        {earned ? (
                          <T v="small" className="text-center text-muted-foreground">
                            {lang.plain(b.sub)}
                          </T>
                        ) : null}
                        </View>
                      </PressSpring>
                    );
                  })
                : null}
            </View>

            <T className="text-muted-foreground">
              {shownBadges.length > 0 ? "Tap a badge to see how it's earned." : "No badges yet. Choose All to see what you can earn."}
            </T>
          </Panel>
        </View>
      </View>
    </ScrollView>
  );
}
