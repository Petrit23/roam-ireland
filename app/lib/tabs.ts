import type { SFSymbol } from "expo-symbols";

/** The app's tabs, defined once: the phone layout and the Quick view layout both map over this list. */
export const tabs: {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: string;
  web: string;
}[] = [
  { name: "index", title: "Home", sf: { default: "house", selected: "house.fill" }, md: "home", web: "home" },
  { name: "explore", title: "Explore", sf: { default: "map", selected: "map.fill" }, md: "map", web: "map" },
  {
    name: "trivia",
    title: "Trivia",
    sf: { default: "questionmark.circle", selected: "questionmark.circle.fill" },
    md: "quiz",
    web: "quiz",
  },
  {
    name: "passport",
    title: "Passport",
    sf: { default: "book.closed", selected: "book.closed.fill" },
    md: "book_2",
    web: "book_2",
  },
  { name: "friends", title: "Friends", sf: { default: "person.2", selected: "person.2.fill" }, md: "group", web: "group" },
];

export const accent = "#34d399";
export const accentTint = "#0f402b";
