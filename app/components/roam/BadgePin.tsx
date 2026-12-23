import { Image } from "expo-image";
import { View } from "react-native";

import { Glyph } from "@/components/roam/Glyph";
import { Icon } from "@/components/roam/Icon";
import { type Badge, pinFinish } from "@/lib/game";
import { pin } from "@/lib/theme";

const art: Record<keyof typeof pin, number> = {
  green: require("../../assets/images/pin-green.png"),
  blue: require("../../assets/images/pin-blue.png"),
  gorse: require("../../assets/images/pin-gorse.png"),
  gold: require("../../assets/images/pin-gold.png"),
  silver: require("../../assets/images/pin-silver.png"),
  bronze: require("../../assets/images/pin-bronze.png"),
  locked: require("../../assets/images/pin-locked.png"),
};

/**
 * A badge as an enamel pin: a metal rim around coloured enamel with the badge's mark raised on it. Weekly medals
 * are struck in their own metal, and a badge not earned yet is blackened steel with a padlock.
 */
export function BadgePin({
  size,
  badge,
  earned,
}: {
  size: number;
  badge: Pick<Badge, "glyph" | "icon" | "gold" | "metal" | "enamel">;
  earned: boolean;
}) {
  const finish = earned ? pinFinish(badge) : "locked";
  const tone = pin[finish];
  const mark = Math.round(size * 0.46);
  // The mark stands off the face: a second copy just under it is its shadow, or the lit lip of a struck one.
  const edge = Math.max(1, size / 64);
  const draw = (color: string) =>
    !earned ? (
      <Icon name="lock" size={Math.round(mark * 0.85)} color={color} filled />
    ) : badge.icon ? (
      <Icon name={badge.icon} size={Math.round(mark * 0.9)} color={color} filled />
    ) : (
      <Glyph name={badge.glyph} size={mark} color={color} />
    );
  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <Image
        source={art[finish]}
        style={{ position: "absolute", top: 0, left: 0, width: size, height: size }}
        contentFit="contain"
        accessible={false}
      />
      <View style={{ position: "absolute", transform: [{ translateY: edge }] }}>{draw(tone.edge)}</View>
      <View style={{ position: "absolute" }}>{draw(tone.mark)}</View>
    </View>
  );
}
