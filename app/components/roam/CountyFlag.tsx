import { View } from "react-native";

import { countyColours } from "@/lib/countyColours";
import { useThemeColors } from "@/lib/theme";

/** A county's colours as a mini flag: upright bands, widest first. Draws nothing for a place that is not a county. */
export function CountyFlag({ county, width = 18 }: { county: string; width?: number }) {
  const c = useThemeColors();
  const bands = countyColours(county);
  if (!bands) return null;
  return (
    <View
      accessible={false}
      className="flex-row overflow-hidden rounded-[3px] border"
      style={{ width, height: Math.round(width * 0.67), borderColor: c.border }}
    >
      {bands.map((colour, i) => (
        <View key={i} style={{ flex: 1, backgroundColor: colour }} />
      ))}
    </View>
  );
}
