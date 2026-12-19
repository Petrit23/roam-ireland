// Real places from the database, shaped for Gavin's screens (lib/game.ts `Place`).
import { COUNTIES, type County, type Place, type PlaceCategory } from './game';
import type { Category, Place as DbPlace } from './types';

/**
 * GPS → position on the illustrated map (assets/images/ireland-map*.jpg), in percent of its width and height.
 * The artwork isn't a true projection (the north is squashed), so this is a least-squares fit with a
 * quadratic term over 8 coastal control points (Malin, Fair, Erris and Slyne Heads, Loop Head, Mizen Head,
 * Carnsore Point, Howth). Fit error is about 1-2% of the map; Kerry checks out against Tralee, Dingle,
 * Killarney and Kenmare.
 */
const CX = [68.069198, -141.343252, 4194.474365, 1.239438, -0.969341];
const CY = [0.240894, -67.39041, 2383.513732, 0.443319, -0.002079];

export function toMap(lat: number, lng: number): { x: number; y: number } {
  const t = [lng, lat, 1, lat * lat, lng * lat];
  const dot = (c: number[]) => c.reduce((sum, k, i) => sum + k * t[i], 0);
  return { x: dot(CX), y: dot(CY) };
}

/** The database's seven categories folded into the design's map filters. */
const CATEGORY: Record<Category, { map: PlaceCategory; icon: string; label: string }> = {
  town: { map: 'city', icon: 'location_city', label: 'Town' },
  coast: { map: 'beach', icon: 'waves', label: 'Coast' },
  nature: { map: 'mountain', icon: 'forest', label: 'Nature' },
  adventure: { map: 'mountain', icon: 'terrain', label: 'Adventure' },
  history: { map: 'lore', icon: 'castle', label: 'Heritage' },
  culture: { map: 'lore', icon: 'palette', label: 'Culture' },
  hidden_gem: { map: 'lore', icon: 'auto_awesome', label: 'Hidden gem' },
};

export type RoamPlace = Place & {
  lat: number;
  lng: number;
  countyCode: string;
  dbCategory: Category;
  categoryLabel: string;
  visited: boolean;
  radiusM: number;
  accessNotes: string;
  safetyNotes: string;
  infoUrl: string | null;
  attribution: string | null;
  imageUrl: string | null;
};

export function countyByName(name: string): County | undefined {
  return COUNTIES.find((c) => c.name === name || name.startsWith(`${c.name}/`));
}

export function toRoamPlace(p: DbPlace): RoamPlace {
  const cat = CATEGORY[p.category] ?? CATEGORY.hidden_gem;
  const { x, y } = toMap(p.lat, p.lng);
  // "Derry/Londonderry" in the database, "Derry" in the design
  const county = p.county_name.split('/')[0];
  return {
    id: p.id,
    title: p.name,
    subtitle: `Co. ${county} · ${cat.label}`,
    category: cat.map,
    icon: cat.icon,
    xp: 100,
    x,
    y,
    county,
    blurb: p.description || undefined,
    lat: p.lat,
    lng: p.lng,
    countyCode: p.county_code,
    dbCategory: p.category,
    categoryLabel: cat.label,
    visited: p.visited,
    radiusM: p.radius_m,
    accessNotes: p.access_notes,
    safetyNotes: p.safety_notes,
    infoUrl: p.info_url,
    attribution: p.attribution,
    imageUrl: p.image_url,
  };
}

/** Straight-line distance in km, for "2.4 km away" (display only; the server does the real check). */
export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(bLat - aLat) / 2) ** 2 +
    Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(rad(bLng - aLng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function formatKm(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m away` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km away`;
}
