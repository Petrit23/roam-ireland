import type { ColorValue } from "react-native";
import Svg, { Path } from "react-native-svg";

// The marks the design draws itself, traced from its artwork on a 24-point grid.
const paths = {
  harp: [
    "M5 3c0-.55.45-1 1-1h2.5c2.4 0 4.6 1.2 6.2 3.1 1.6 1.9 3.6 2.9 5.3 2.9.55 0 1 .45 1 1v1c0 5.5-4.5 10-10 10H6c-.55 0-1-.45-1-1V3zm3 2v13h3c4.1 0 7.5-3.1 7.9-7.1-1.7-.3-3.5-1.3-5-3C12.7 6.4 10.7 5 8.5 5H8zm2 3h1v8h-1V8zm2.5 1h1v7h-1V9zm2.5 1.5h1V16h-1v-5.5z",
  ],
  shamrock: [
    "M12 3a3.5 3.5 0 0 0-3.2 4.9A3.5 3.5 0 0 0 5 11.5 3.5 3.5 0 0 0 8.5 15c.9 0 1.7-.3 2.3-.9L10.3 20h2.4l-.5-5.9c.6.6 1.4.9 2.3.9a3.5 3.5 0 0 0 3.5-3.5 3.5 3.5 0 0 0-3.8-3.6A3.5 3.5 0 0 0 12 3z",
  ],
  seanchai: [
    "M12 2.5c-1.8 0-3.1 1.4-2.8 3.2.2 1.2 1 2.2 2 2.8-1.1-.4-2.4-.5-3.5.1-1.6.9-2.1 2.8-1.2 4.3.7 1.2 2 1.8 3.4 1.6-.6 1.7-1.4 3.4-2.7 4.7-.4.4-.2 1.1.4 1.2.9.2 1.9-.2 2.6-.9.8-.8 1.5-1.9 2-3.1.5 1.2 1.2 2.3 2 3.1.7.7 1.7 1.1 2.6.9.6-.1.8-.8.4-1.2-1.3-1.3-2.1-3-2.7-4.7 1.4.2 2.7-.4 3.4-1.6.9-1.5.4-3.4-1.2-4.3-1.1-.6-2.4-.5-3.5-.1 1-.6 1.8-1.6 2-2.8.3-1.8-1-3.2-2.8-3.2z",
  ],
  crown: ["M5 17h14v2H5v-2zm1.5-2L5 7l4.5 3.5L12 5l2.5 5.5L19 7l-1.5 8h-11z"],
  lighthouse: [
    "M12 2L9 5v2h6V5l-3-3zm-2.5 6l-1.5 11h8L14.5 8h-5zm1.5 2h2l.3 2.5h-2.6L11 10zm-.5 4.5h3l.4 2.5h-3.8l.4-2.5zM6 20v2h12v-2H6z",
  ],
  boat: [
    "M12 3L17.5 13H12V3Z",
    "M11 6L7 13H11V6Z",
    "M5 14.5H19L17.2 17.5H6.8L5 14.5Z",
    "M3 19.2c2-1.3 4-1.3 6 0s4 1.3 6 0 4-1.3 6 0v1.8c-2-1.3-4-1.3-6 0s-4 1.3-6 0-4-1.3-6 0v-1.8z",
  ],
  allIreland: [
    "M12 3a3.2 3.2 0 0 0-2.9 4.5A3.2 3.2 0 0 0 5.5 10.7 3.2 3.2 0 0 0 8.7 13.9c.8 0 1.5-.3 2.1-.8L10.3 18h3.4l-.5-4.9c.6.5 1.3.8 2.1.8a3.2 3.2 0 0 0 3.2-3.2 3.2 3.2 0 0 0-3.6-3.2A3.2 3.2 0 0 0 12 3zM6 20h12v1.8H6V20z",
  ],
  spark: ["M12 2l2.3 7.7L22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3z"],
} as const;

export type GlyphName = keyof typeof paths;

export function Glyph({ name, size = 20, color }: { name: GlyphName; size?: number; color: ColorValue }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      {paths[name].map((d) => (
        <Path key={d} d={d} fill={color} fillRule="evenodd" />
      ))}
    </Svg>
  );
}
