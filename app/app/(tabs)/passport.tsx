import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { Glyph, type GlyphName } from "@/components/roam/Glyph";
import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { Avatar, Chip, finnCelebrate, Panel, SectionTitle, TopBar, useTabInsets } from "@/components/roam/ui";
import { COUNTIES, type County, passportPercent, PROVINCE_ICON, type Province, TOTAL_COUNTIES } from "@/lib/game";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const mapArt = require("../../assets/images/ireland-map.jpg");

type Filter = "stamped" | "all" | Province;

const seal: Record<Province, { border: string; fill: string }> = {
  Leinster: { border: "border-primary/40", fill: "bg-primary" },
  Munster: { border: "border-gold/40", fill: "bg-gold" },
  Connacht: { border: "border-info/60", fill: "bg-info" },
  Ulster: { border: "border-mint/40", fill: "bg-mint" },
};

export default function PassportScreen() {
  const c = useThemeColors();
  const pad = useTabInsets();
  const roam = useRoam();
  const [filter, setFilter] = useState<Filter>("stamped");
  const [chosen, setChosen] = useState<string | null>(null);
  const [gridW, setGridW] = useState(0);

  const count = roam.stamped.length;
  const percent = passportPercent(count);
  const isStamped = (county: County) => roam.stamped.includes(county.name);
  // Stamped counties lead, in the order they were collected.
  const ordered = [
    ...roam.stamped.map((name) => COUNTIES.find((x) => x.name === name)).filter((x): x is County => Boolean(x)),
    ...COUNTIES.filter((x) => !roam.stamped.includes(x.name)),
  ];
  const shown = ordered.filter((x) => (filter === "stamped" ? isStamped(x) : filter === "all" || x.province === filter));
  const focus = shown.find((x) => x.name === chosen) ?? shown[0];
  const tile = gridW > 0 ? (gridW - 16) / 3 : 0;

  const chips: { key: Filter; label: string }[] = [
    { key: "stamped", label: `Collected (${count})` },
    { key: "all", label: `All (${TOTAL_COUNTIES})` },
    { key: "Leinster", label: "Leinster" },
    { key: "Munster", label: "Munster" },
    { key: "Connacht", label: "Connacht" },
    { key: "Ulster", label: "Ulster" },
  ];

  const placesIn = (county: County) => roam.places.filter((p) => p.county === county.name).length;
  const note = (county: County) => {
    const at = roam.stampedAt[county.name];
    const on = roam.stampedOn[county.name];
    if (at) {
      const day = on ? new Date(on).toLocaleDateString("en-IE", { day: "numeric", month: "short" }) : "";
      return `Stamped at ${at}${day ? ` · ${day}` : ""}`;
    }
    if (isStamped(county)) return "Stamped";
    const n = placesIn(county);
    return n ? `${n} place${n === 1 ? "" : "s"} to explore` : "Coming soon";
  };

  // The server's milestone badges, drawn with the design's glyphs.
  const look: Record<string, { glyph: GlyphName; ring: string; ink: string }> = {
    first_steps: { glyph: "spark", ring: "border-gold/50 bg-gold-container", ink: c.gold },
    explorer_10: { glyph: "shamrock", ring: "border-primary/40 bg-primary-container", ink: c.primary },
    explorer_25: { glyph: "crown", ring: "border-gold/50 bg-gold-container", ink: c.gold },
    beach_hunter: { glyph: "boat", ring: "border-info/60 bg-info/20", ink: c.sky },
    castle_collector: { glyph: "lighthouse", ring: "border-gold/50 bg-gold-container", ink: c.gold },
    nature_lover: { glyph: "shamrock", ring: "border-mint/40 bg-primary-container", ink: c.mint },
    culture_vulture: { glyph: "harp", ring: "border-gold/50 bg-gold-container", ink: c.gold },
    five_counties: { glyph: "allIreland", ring: "border-primary/40 bg-primary-container", ink: c.primary },
    half_the_map: { glyph: "allIreland", ring: "border-info/60 bg-info/20", ink: c.sky },
    county_master: { glyph: "crown", ring: "border-gold/50 bg-gold-container", ink: c.gold },
  };
  const fallback = { glyph: "seanchai" as GlyphName, ring: "border-primary/40 bg-primary-container", ink: c.primary };
  const badges = roam.badgeList
    .map((b) => ({ name: b.name, sub: b.description, earned: roam.badges.includes(b.code), ...(look[b.code] ?? fallback) }))
    .sort((a, b) => Number(b.earned) - Number(a.earned));

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[readable, { paddingVertical: 16, paddingTop: pad.top + 8, paddingBottom: pad.bottom + 16, gap: 24 }]}
    >
      <View className="gap-4 px-4">
        <TopBar />
        <Panel className="gap-3">
          <View className="flex-row items-center gap-3">
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Open the map of Ireland"
              onPress={() => router.navigate("/explore")}
              className="h-[72px] w-[56px] overflow-hidden rounded-control border border-border active:opacity-80"
            >
              <Image source={mapArt} style={{ flex: 1 }} contentFit="cover" />
            </Pressable>
            <View className="flex-1">
              <View className="flex-row items-center gap-1.5">
                <Glyph name="harp" size={16} color={c.gold} />
                <T v="label" className="text-primary">
                  Éire · Pas Taistil
                </T>
              </View>
              <T v="headline">Ireland Passport</T>
              <T v="italic" className="text-muted-foreground">
                Go n-éirí an bóthar leat
              </T>
            </View>
            <View className="flex-row items-center gap-1 rounded-full border border-gold/30 bg-gold-container px-2.5 py-1">
              <Icon name="auto_awesome" size={14} color={c.gold} filled />
              <T v="mono" className="text-gold">
                {percent}%
              </T>
            </View>
          </View>
          <View
            className="h-[8px] overflow-hidden rounded-full bg-surface-highest"
            accessibilityRole="progressbar"
            accessibilityLabel={`${count} of ${TOTAL_COUNTIES} counties stamped`}
          >
            <View className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
          </View>
          <View className="flex-row items-center justify-between">
            <T className="text-muted-foreground">
              {count} of {TOTAL_COUNTIES} counties stamped
            </T>
            <Pressable accessibilityRole="link" hitSlop={12} onPress={() => router.navigate("/explore")} className="active:opacity-70">
              <T v="labelLg" className="text-primary">
                Open map
              </T>
            </Pressable>
          </View>
        </Panel>
      </View>

      <View className="gap-3">
        <View className="px-4">
          <SectionTitle
            title="County Stamps"
            trailing={
              <T v="mono" className="text-gold">
                {count} / {TOTAL_COUNTIES}
              </T>
            }
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          {chips.map((chip) => (
            <Chip
              key={chip.key}
              label={chip.label}
              selected={filter === chip.key}
              onPress={() => {
                tick();
                setFilter(chip.key);
                setChosen(null);
              }}
            />
          ))}
        </ScrollView>

        <View className="px-4">
          <Panel className="gap-3">
            <View className="flex-row items-center justify-between border-b border-border pb-2">
              <View className="flex-row items-center gap-1.5">
                <Glyph name="shamrock" size={16} color={c.primary} />
                <T v="label">Official Ink Seals</T>
              </View>
              <View className="flex-row items-center gap-1.5">
                <Avatar source={finnCelebrate} size={24} />
                <T v="label" className="text-primary">
                  Maith thú!
                </T>
              </View>
            </View>

            <View className="flex-row flex-wrap gap-2" onLayout={(e) => setGridW(e.nativeEvent.layout.width)}>
              {tile > 0
                ? shown.map((county) => {
                    const stamped = isStamped(county);
                    const theme = seal[county.province];
                    const on = focus?.name === county.name;
                    return (
                      <Pressable
                        key={county.name}
                        accessibilityRole="button"
                        accessibilityLabel={`Co. ${county.name}, ${stamped ? "stamped" : "not stamped yet"}`}
                        accessibilityState={{ selected: on }}
                        onPress={() => setChosen(county.name)}
                        style={{ width: tile }}
                        className={cn(
                          "min-h-[96px] items-center justify-center gap-1 rounded-card border p-2 active:opacity-80",
                          stamped ? cn("bg-surface-high", theme.border) : "border-dashed border-border bg-surface-low",
                          on && "border-gold",
                        )}
                      >
                        {stamped ? (
                          <View className="absolute right-2 top-2">
                            <Glyph name="spark" size={9} color={c.gold} />
                          </View>
                        ) : null}
                        <View className={cn("h-[40px] w-[40px] items-center justify-center rounded-full", stamped ? theme.fill : "bg-card")}>
                          <Icon
                            name={stamped ? (county.icon ?? PROVINCE_ICON[county.province]) : "lock"}
                            size={20}
                            color={stamped ? c.primaryForeground : c.outline}
                            filled={stamped}
                          />
                        </View>
                        <T v="labelLg" className={cn("text-center", stamped ? "" : "text-muted-foreground")}>
                          {county.name}
                        </T>
                        {stamped && roam.prefs.gaeilge ? (
                          <T v="small" className="text-center text-muted-foreground">
                            {county.irish}
                          </T>
                        ) : null}
                      </Pressable>
                    );
                  })
                : null}
            </View>

            {focus ? (
              <View className="flex-row items-center gap-3 border-t border-border pt-3">
                <View
                  className={cn(
                    "h-[40px] w-[40px] items-center justify-center rounded-full",
                    isStamped(focus) ? seal[focus.province].fill : "bg-surface-high",
                  )}
                >
                  <Icon
                    name={isStamped(focus) ? (focus.icon ?? PROVINCE_ICON[focus.province]) : "explore"}
                    size={20}
                    color={isStamped(focus) ? c.primaryForeground : c.mutedForeground}
                    filled={isStamped(focus)}
                  />
                </View>
                <View className="flex-1">
                  <T v="titleLg">
                    Co. {focus.name}
                    {roam.prefs.gaeilge ? ` · ${focus.irish}` : ""}
                  </T>
                  <T v="label" className="text-muted-foreground">
                    {focus.province} · {note(focus)}
                  </T>
                </View>
                {placesIn(focus) ? (
                  <Pressable
                    accessibilityRole="link"
                    hitSlop={12}
                    onPress={() => router.navigate(`/explore?county=${focus.name.toLowerCase()}`)}
                    className="active:opacity-70"
                  >
                    <T v="labelLg" className="text-primary">
                      Map
                    </T>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              <T className="text-muted-foreground">No stamps here yet. Open the map to find a challenge.</T>
            )}
          </Panel>
        </View>
      </View>

      <View className="gap-3 px-4">
        <SectionTitle
          title="Badges · Suaitheantais"
          trailing={
            <T v="mono" className="text-gold">
              {badges.filter((b) => b.earned).length} / {badges.length}
            </T>
          }
        />
        <View className="flex-row flex-wrap gap-2">
          {badges.map((b) => (
            <View
              key={b.name}
              accessibilityLabel={`${b.name}, ${b.earned ? "earned" : "not earned yet"}`}
              style={{ width: "31.8%" }}
              className={cn(
                "min-h-[136px] items-center justify-center gap-1 rounded-hero border p-2",
                b.earned ? "border-border bg-card" : "border-dashed border-border bg-surface-low",
              )}
            >
              {b.earned ? (
                <View className="absolute right-3 top-3">
                  <Glyph name="spark" size={10} color={c.gold} />
                </View>
              ) : null}
              <View className={cn("h-[52px] w-[52px] items-center justify-center rounded-full border", b.earned ? b.ring : "border-border bg-card")}>
                <Glyph name={b.glyph} size={26} color={b.earned ? b.ink : c.outline} />
              </View>
              <T v="labelLg" className={cn("text-center", b.earned ? "" : "text-muted-foreground")}>
                {b.name}
              </T>
              <T v="small" className="text-center text-muted-foreground">
                {b.sub}
              </T>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
