// Joins the database to Gavin's game rules (lib/game.ts), which read the PLACES and BADGES lists directly.
// The sample content in those lists is swapped, in place, for what the server really has, so game.ts and its
// tests stay exactly as he wrote them and his next version can be dropped in.
import { type Badge, BADGES, COUNTIES, county, type Friend, initialsOf, PLACES, type Tone } from "./game";
import { distanceKm, formatKm, type RoamPlace } from "./places";
import type { Badge as ServerBadge, LeaderboardRow } from "./types";

// Sample places never show, not even while the real ones load.
PLACES.length = 0;

/** Puts the real places on the map: nearest first when the phone's position is known, else your home county first. */
export function publishPlaces(places: RoamPlace[], here: { lat: number; lng: number } | null, home: string): RoamPlace[] {
  const sorted = here
    ? places
        .map((p) => ({ p, km: distanceKm(here.lat, here.lng, p.lat, p.lng) }))
        .sort((a, b) => a.km - b.km)
        .map(({ p, km }) => ({ ...p, distance: formatKm(km) }))
    : [...places].sort((a, b) => Number(b.county === home) - Number(a.county === home));
  PLACES.splice(0, PLACES.length, ...sorted);
  return sorted;
}

const GLYPHS: Record<string, Badge["glyph"]> = {
  first_steps: "spark",
  explorer_10: "shamrock",
  explorer_25: "crown",
  beach_hunter: "boat",
  castle_collector: "lighthouse",
  nature_lover: "shamrock",
  culture_vulture: "harp",
  five_counties: "allIreland",
  half_the_map: "allIreland",
};

/**
 * Badges nobody can earn yet: Hook Head isn't in the database, and the weekly medals need boards of real players.
 * The server's County Master is the same thing as the design's All-Ireland badge.
 */
const earnable = (b: Badge) => !b.metal && !b.placeId;
const DESIGN_BADGES = BADGES.filter(earnable);

export function publishBadges(list: ServerBadge[]): void {
  const fromServer: Badge[] = list
    .filter((b) => b.code !== "county_master")
    .map((b) => ({
      id: b.code,
      // The design's First Steps badge is the welcome tour's.
      name: b.code === "first_steps" ? "First Check-In" : b.name,
      sub: "Check-ins",
      glyph: GLYPHS[b.code] ?? "spark",
      gold: b.tier === "gold" || b.tier === "platinum",
      how: `${b.description}.`,
      earned: `${b.description}.`,
      about: "Awarded for real check-ins, confirmed by GPS.",
    }));
  BADGES.splice(0, BADGES.length, ...DESIGN_BADGES, ...fromServer);
}
publishBadges([]);

const WEST = ["Donegal", "Leitrim", "Sligo", "Mayo", "Galway", "Clare", "Limerick", "Kerry"];

/** The design's map badges, worked out from real check-ins only (the welcome tour's stamp doesn't count). */
export function mapBadges(visitedCounties: string[], lorePlaces: number): string[] {
  const provinces = new Set(visitedCounties.map((n) => county(n)?.province).filter(Boolean));
  return [
    visitedCounties.filter((n) => WEST.includes(n)).length >= 3 ? "atlantic-roamer" : null,
    provinces.size === 4 ? "four-provinces" : null,
    lorePlaces >= 3 ? "trad-heart" : null,
  ].filter((b): b is string => b !== null);
}

/** The database's county code or name ("kerry", "Derry/Londonderry") as the design writes it. */
export function countyNameOf(code: string): string {
  const plain = code.split("/")[0].toLowerCase();
  return COUNTIES.find((c) => c.name.toLowerCase() === plain)?.name ?? code;
}

const TONES: Tone[] = ["gold", "info", "mint", "goldSoft", "pine"];

/** A real friend as the design's rows draw people. The server doesn't know their county, handle or quiz, so those stay empty. */
export function toFriend(row: LeaderboardRow, i: number): Friend {
  return { ...person(row.user_id, row.display_name, i), stamps: Number(row.counties), xp: Number(row.xp) };
}

export function person(id: string, name: string, i = 0): Friend {
  return { id, handle: "", initials: initialsOf(name), name, short: name, county: "", stamps: 0, quiz: "", xp: 0, tone: TONES[i % TONES.length] };
}
