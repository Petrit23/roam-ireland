import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";

import { T } from "@/components/roam/T";
import { WaxSeal } from "@/components/roam/WaxSeal";
import { LOCKED_NAMES, nameSize, STAMPED_NAMES } from "@/lib/countyNames";
import { MAP_RATIO, passportSeals } from "@/lib/game";
import { READABLE_WIDTH } from "@/lib/layout";
import { palette, useAppColorScheme, useThemeColors } from "@/lib/theme";

// The quiz's road-free artwork with its county lines over it: the same coastline as Home and the Explore map, so a
// seal sits in the same place on all of them, and each seal lies inside its own county's border.
const art = {
  dark: require("../../assets/images/ireland-map-quiz.jpg"),
  light: require("../../assets/images/ireland-map-quiz-light.jpg"),
};
const borders = require("../../assets/images/county-borders.png");
const NAME_WIDTH = 90;

/**
 * The Passport's fold-out map: the whole island with every county's wax seal where the county lies. The ones you
 * have stamped are in their province's wax; the rest are small grey seals. Each opens its county's stamp.
 * Every county's name is printed inside its own border, clear of its seal: `lib/countyNames.ts` says where the two
 * stand and how small the lettering, and in a small county the seal, must be to fit.
 * `children` is the title, set over the sea at the top left; `footer` sits over the sea at the bottom right.
 */
export function PassportMap({ stamped, children, footer }: { stamped: string[]; children?: ReactNode; footer?: ReactNode }) {
  const scheme = useAppColorScheme();
  const c = useThemeColors();
  const { width: windowWidth } = useWindowDimensions();
  const width = Math.min(windowWidth, READABLE_WIDTH);
  // Shares of the map's width, as the name positions are worked out for.
  const mine = Math.min(48, width * 0.082);
  const locked = Math.min(34, width * 0.056);
  const wanted = Math.max(8, Math.min(12, width * 0.021));
  const seals = passportSeals(stamped).map((s) => {
    const name = (s.stamped ? STAMPED_NAMES : LOCKED_NAMES)[s.name];
    return { ...s, x: name?.seal.x ?? s.x, y: name?.seal.y ?? s.y, size: Math.round((s.stamped ? mine : locked) * (name?.seal.scale ?? 1)), name: s.name, label: name };
  });
  const clear0 = `${c.background}00`;

  return (
    <View className="-mx-4 overflow-hidden" style={{ aspectRatio: MAP_RATIO }}>
      <Image
        source={art[scheme]}
        style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", opacity: scheme === "light" ? 1 : 0.86 }}
        contentFit="fill"
        accessible={false}
      />
      <Image source={borders} style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }} contentFit="fill" accessible={false} />
      <LinearGradient pointerEvents="none" colors={[c.background, `${c.background}b3`, clear0]} style={{ position: "absolute", top: 0, left: 0, right: 0, height: "24%" }} />
      <LinearGradient pointerEvents="none" colors={[clear0, c.background]} style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 36 }} />
      {seals.map((s) => {
        if (!s.label) return null;
        const size = nameSize(s.label, width, wanted);
        return (
          // The land is the same green in both looks, so the names keep one colour. The seal's own label reads the name out.
          <View key={s.name} pointerEvents="none" style={{ position: "absolute", left: `${s.label.x}%`, top: `${s.label.y}%`, width: 0, height: 0 }}>
            <View style={{ position: "absolute", left: -NAME_WIDTH / 2, top: -size * 0.6, width: NAME_WIDTH, alignItems: "center" }}>
              <T
                v="label"
                numberOfLines={1}
                accessible={false}
                allowFontScaling={false}
                style={{ fontSize: size, lineHeight: size * 1.2, color: palette.dark.foreground, textShadowColor: palette.dark.background, textShadowRadius: 3 }}
              >
                {s.name}
              </T>
            </View>
          </View>
        );
      })}
      {seals.map((s) => {
        const size = s.size;
        // A small seal still takes a finger: the touch area reaches past the wax.
        const reach = Math.max(0, (36 - size) / 2);
        return (
          <Pressable
            key={s.name}
            accessibilityRole="link"
            accessibilityLabel={`Co. ${s.name}, ${s.stamped ? "stamped" : "not stamped yet"}. See details`}
            hitSlop={reach}
            onPress={() => router.push(`/stamp/${s.name}`)}
            style={{
              position: "absolute",
              left: `${s.x}%`,
              top: `${s.y}%`,
              width: size,
              height: size,
              marginLeft: -size / 2,
              marginTop: -size / 2,
              opacity: s.stamped ? 1 : 0.82,
            }}
            className="active:opacity-60"
          >
            <WaxSeal size={size} province={s.province} stamped={s.stamped} icon={s.icon} />
          </Pressable>
        );
      })}
      {children ? (
        <View pointerEvents="box-none" style={{ position: "absolute", top: 0, left: 16, maxWidth: "62%" }}>
          {children}
        </View>
      ) : null}
      {footer ? (
        <View pointerEvents="box-none" style={{ position: "absolute", right: 16, bottom: 12 }} className="items-end gap-2">
          {footer}
        </View>
      ) : null}
    </View>
  );
}
