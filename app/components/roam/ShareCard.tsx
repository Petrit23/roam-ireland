import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode, Ref } from "react";
import { StyleSheet, Text, type TextStyle, View, type ViewInstance } from "react-native";

import { BadgePin } from "@/components/roam/BadgePin";
import { Glyph } from "@/components/roam/Glyph";
import { Icon } from "@/components/roam/Icon";
import { type } from "@/components/roam/T";
import { finnCelebrate, finnMark } from "@/components/roam/ui";
import { WaxSeal } from "@/components/roam/WaxSeal";
import { badge, COUNTIES, county, passportPercent, PROVINCE_ICON, type ShareKind, stampWhere, summarize, TOTAL_COUNTIES } from "@/lib/game";
import { useLang, useRoam } from "@/lib/store";
import { palette } from "@/lib/theme";

// A share card leaves the app, so it always wears the app's own dark pine look, whichever look the app is in.
const ink = palette.dark;

/** Height of a share card for its width: the tall 9:16 shape of a phone story. */
export function shareCardHeight(width: number): number {
  return Math.round((width * 16) / 9);
}

/**
 * The picture that gets shared: your quiz score, your passport, one county stamp or one badge, with Bua and the
 * app's name on it. Everything is sized from `width`, so the same card is drawn small on screen and sharp when saved.
 */
export function ShareCard({ kind, id, width, ref }: { kind: ShareKind; id: string; width: number; ref?: Ref<ViewInstance> }) {
  const roam = useRoam();
  const lang = useLang();
  const u = width / 360;
  const count = roam.stamped.length;

  const text = (v: keyof typeof type, size: number, color: string, extra?: TextStyle): TextStyle => ({
    ...type[v],
    fontSize: size * u,
    lineHeight: Math.round(size * 1.22 * u),
    color,
    textAlign: "center",
    ...extra,
  });
  const pill = (icon: string, label: string) => (
    <View
      key={label}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 5 * u,
        paddingHorizontal: 12 * u,
        paddingVertical: 6 * u,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: ink.goldContainer,
        backgroundColor: ink.goldContainer,
      }}
    >
      <Icon name={icon} size={15 * u} color={ink.gold} filled />
      <Text style={text("mono", 13, ink.gold)}>{label}</Text>
    </View>
  );
  const figure = (value: string | number, of: string | number) => (
    <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "center" }}>
      <Text style={text("display", 84, ink.foreground, { letterSpacing: -2 * u })}>{value}</Text>
      <Text style={text("display", 36, ink.mutedForeground)}> / {of}</Text>
    </View>
  );

  let label = "";
  let body: ReactNode = null;
  let ask = "";

  if (kind === "quiz") {
    const s = summarize(roam.lastQuiz);
    label = lang.ga("Tráth na gCeist · Daily trivia", "Daily trivia");
    ask = "Can you beat me?";
    body = (
      <>
        <View
          style={{
            width: 124 * u,
            height: 124 * u,
            borderRadius: 62 * u,
            borderWidth: 3 * u,
            borderColor: ink.gold,
            overflow: "hidden",
            backgroundColor: ink.foreground,
          }}
        >
          <Image source={finnCelebrate} style={{ flex: 1 }} contentFit="cover" accessible={false} />
        </View>
        {figure(s.score, s.total)}
        <View style={{ flexDirection: "row", gap: 5 * u }}>
          {roam.lastQuiz.results.map((right, i) => (
            <View
              // The run is a fixed list of ten answers in order.
              key={i}
              style={{
                width: 24 * u,
                height: 24 * u,
                borderRadius: 7 * u,
                backgroundColor: right ? ink.primary : ink.surfaceHighest,
              }}
            />
          ))}
        </View>
        <View style={{ flexDirection: "row", gap: 8 * u }}>
          {pill("local_fire_department", `${roam.streak} day streak`)}
          {pill("bolt", `+${roam.lastQuiz.xp} XP`)}
        </View>
      </>
    );
  } else if (kind === "passport") {
    const seal = (width - 48 * u - 7 * 5 * u) / 8;
    label = lang.ga("Pas Taistil · My Ireland passport", "My Ireland passport");
    ask = "How many have you?";
    body = (
      <>
        {figure(count, TOTAL_COUNTIES)}
        <Text style={text("titleMd", 16, ink.mutedForeground)}>counties stamped</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 5 * u, rowGap: 7 * u, marginTop: 8 * u }}>
          {COUNTIES.map((x) => {
            const mine = roam.stamped.includes(x.name);
            return (
              <View key={x.name} style={{ width: seal, alignItems: "center", gap: 2 * u }}>
                <WaxSeal size={seal} province={x.province} stamped={mine} icon={x.icon ?? PROVINCE_ICON[x.province]} />
                <Text
                  numberOfLines={1}
                  allowFontScaling={false}
                  style={text("label", 5.6, mine ? ink.foreground : ink.mutedForeground, { width: seal + 4 * u, letterSpacing: 0 })}
                >
                  {x.name}
                </Text>
              </View>
            );
          })}
        </View>
        <View style={{ alignSelf: "stretch", height: 8 * u, borderRadius: 4 * u, backgroundColor: ink.surfaceHighest, overflow: "hidden" }}>
          <View style={{ width: `${passportPercent(count)}%`, height: "100%", borderRadius: 4 * u, backgroundColor: ink.primary }} />
        </View>
      </>
    );
  } else if (kind === "stamp") {
    const home = county(id);
    const where = home ? stampWhere(home, roam.stamped, roam.stampedAt) : undefined;
    label = "Passport stamp";
    ask = "Where will you roam next?";
    body = home ? (
      <>
        <View style={{ transform: [{ rotate: "-4deg" }] }}>
          <WaxSeal size={196 * u} province={home.province} stamped icon={home.icon ?? PROVINCE_ICON[home.province]} />
        </View>
        <Text style={text("display", 36, ink.foreground)}>Co. {home.name}</Text>
        {lang.english ? null : <Text style={text("italic", 16, ink.mutedForeground)}>{home.irish}</Text>}
        {where ? <Text style={text("body", 15, ink.mutedForeground)}>Stamped at {where}</Text> : null}
        {pill("book_2", `${count} / ${TOTAL_COUNTIES} counties`)}
      </>
    ) : null;
  } else {
    const b = badge(id);
    label = "Badge earned";
    ask = "Come and earn yours";
    body = b ? (
      <>
        <BadgePin size={196 * u} badge={b} earned />
        <Text style={text("display", 34, ink.foreground)}>{b.name}</Text>
        <Text style={text("italic", 16, ink.gold)}>{lang.plain(b.sub)}</Text>
        <Text style={text("body", 15, ink.mutedForeground)} numberOfLines={4}>
          {lang.plain(b.earned)}
        </Text>
      </>
    ) : null;
  }

  return (
    <View
      ref={ref}
      // Kept as a real view on Android so it can be turned into a picture.
      collapsable={false}
      style={{ width, height: shareCardHeight(width), backgroundColor: ink.background }}
    >
      <LinearGradient
        colors={[ink.primaryContainer, ink.background, ink.surfaceLow]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={{ flex: 1, paddingHorizontal: 24 * u, paddingTop: 28 * u, paddingBottom: 26 * u }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 * u }}>
          <View
            style={{
              width: 40 * u,
              height: 40 * u,
              borderRadius: 20 * u,
              overflow: "hidden",
              borderWidth: 1.5 * u,
              borderColor: ink.gold,
            }}
          >
            <Image source={finnMark} style={{ flex: 1 }} contentFit="cover" accessible={false} />
          </View>
          <Text style={text("titleLg", 20, ink.foreground, { textAlign: "left", flex: 1 })}>Bua</Text>
          <Glyph name="harp" size={22 * u} color={ink.gold} />
        </View>

        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14 * u }}>
          <Text style={text("label", 13, ink.primary, { letterSpacing: 1.2 * u, textTransform: "uppercase" })}>{label}</Text>
          {body}
        </View>

        <View style={{ alignItems: "center", gap: 4 * u }}>
          <Text style={text("headlineMd", 20, ink.gold)}>{ask}</Text>
          <Text style={text("body", 13, ink.mutedForeground)}>A daily quiz and a stamp for every county in Ireland</Text>
        </View>
      </View>
    </View>
  );
}
