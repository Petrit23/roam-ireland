import { Image } from "expo-image";
import { View } from "react-native";

import { Icon } from "@/components/roam/Icon";
import type { Province } from "@/lib/game";
import { wax } from "@/lib/theme";

const art: Record<Province | "locked", number> = {
  Leinster: require("../../assets/images/wax-leinster.png"),
  Munster: require("../../assets/images/wax-munster.png"),
  Connacht: require("../../assets/images/wax-connacht.png"),
  Ulster: require("../../assets/images/wax-ulster.png"),
  locked: require("../../assets/images/wax-locked.png"),
};

/**
 * A county's wax seal: its province's wax with the county's mark pressed into the middle.
 * A county not stamped yet is grey wax with a padlock.
 */
export function WaxSeal({ size, province, stamped, icon }: { size: number; province: Province; stamped: boolean; icon: string }) {
  const tone = stamped ? wax[province] : wax.locked;
  const mark = Math.round(size * 0.3);
  // The mark is cut into the wax: a lit lower edge under a shadowed shape.
  const edge = Math.max(1, size / 90);
  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <Image
        source={art[stamped ? province : "locked"]}
        style={{ position: "absolute", top: 0, left: 0, width: size, height: size }}
        contentFit="contain"
        accessible={false}
      />
      <View style={{ position: "absolute", transform: [{ translateY: edge }] }}>
        <Icon name={stamped ? icon : "lock"} size={mark} color={tone.lit} filled />
      </View>
      <Icon name={stamped ? icon : "lock"} size={mark} color={tone.pressed} filled />
    </View>
  );
}
