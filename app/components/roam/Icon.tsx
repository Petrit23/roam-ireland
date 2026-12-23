import { type AndroidSymbol, type SFSymbol, SymbolView } from "expo-symbols";
import type { ColorValue } from "react-native";

import { filledWeight, regularWeight } from "@/lib/symbolFill";

// Material Symbol name (Android and Quick view) → the SF Symbol drawn on iPhone, and whether it has a `.fill` twin.
const sf: Record<string, [string, boolean]> = {
  explore: ["safari", true],
  local_fire_department: ["flame", true],
  bolt: ["bolt", true],
  ac_unit: ["snowflake", false],
  book_2: ["book.closed", true],
  home: ["house", true],
  map: ["map", true],
  quiz: ["questionmark.circle", true],
  group: ["person.2", true],
  person: ["person", true],
  person_add: ["person.badge.plus", true],
  person_remove: ["person.badge.minus", true],
  location_city: ["building.2", true],
  waves: ["water.waves", false],
  water: ["water.waves", false],
  landscape: ["mountain.2", true],
  terrain: ["mountain.2", true],
  pets: ["pawprint", true],
  auto_awesome: ["sparkles", false],
  castle: ["building.columns", true],
  account_balance: ["building.columns", true],
  storefront: ["storefront", true],
  hexagon: ["hexagon", true],
  wb_twilight: ["sunrise", true],
  light_mode: ["sun.max", true],
  sailing: ["sailboat", true],
  search: ["magnifyingglass", false],
  my_location: ["scope", false],
  add: ["plus", false],
  remove: ["minus", false],
  grid_view: ["square.grid.2x2", true],
  location_on: ["mappin.circle", true],
  arrow_back: ["arrow.left", false],
  arrow_forward: ["arrow.right", false],
  chevron_right: ["chevron.right", false],
  chevron_left: ["chevron.left", false],
  timer: ["timer", false],
  military_tech: ["medal", true],
  replay: ["arrow.counterclockwise", false],
  refresh: ["arrow.clockwise", false],
  menu_book: ["book", true],
  workspace_premium: ["rosette", false],
  translate: ["character.bubble", true],
  trending_up: ["chart.line.uptrend.xyaxis", false],
  share: ["square.and.arrow.up", false],
  edit: ["pencil", false],
  delete: ["trash", true],
  alternate_email: ["at", false],
  lock: ["lock", true],
  forest: ["tree", true],
  verified: ["checkmark.seal", true],
  history_edu: ["scroll", true],
  photo_camera: ["camera", true],
  flag: ["flag", true],
  verified_user: ["checkmark.shield", true],
  mail: ["envelope", true],
  check: ["checkmark", false],
  emoji_events: ["trophy", true],
  redeem: ["gift", true],
  close: ["xmark", false],
  arrow_upward: ["arrow.up", false],
  arrow_downward: ["arrow.down", false],
};

/** One icon by its Material Symbol name, drawn as the matching SF Symbol on iPhone. */
export function Icon({
  name,
  size = 20,
  color,
  filled = false,
}: {
  name: string;
  size?: number;
  color: ColorValue;
  filled?: boolean;
}) {
  const entry = sf[name] ?? ["circle", true];
  const ios = (filled && entry[1] ? `${entry[0]}.fill` : entry[0]) as SFSymbol;
  const material = name as AndroidSymbol;
  const weight = filled ? filledWeight : regularWeight;
  return (
    <SymbolView
      name={{ ios, android: material, web: material }}
      weight={weight ? { ios: "regular", android: weight } : undefined}
      tintColor={color}
      size={size}
    />
  );
}
