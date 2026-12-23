// The rules and content of Bua. Pure data and functions: no react-native imports, so `bun test` can run it.
import { type Question, questionsFor, QUIZ_LENGTH } from "./questions";

export const QUESTION_SECONDS = 15;
export const TOTAL_COUNTIES = 32;
export const WORD_XP = 15;
/** Bua's bonus for ticking off everything on today's list. */
export const DAILY_XP = 50;

/** An Irish word of the day: how to say it, what it means, and a sentence that uses it. */
export type Word = { irish: string; say: string; meaning: string; example: string; exampleMeaning: string };

export const WORDS: Word[] = [
  { irish: "Bóithrín", say: "boh-REEN", meaning: "Little country road", example: "Shiúil muid síos an bóithrín go dtí an trá.", exampleMeaning: "We walked down the little road to the beach." },
  { irish: "Sláinte", say: "SLAWN-cha", meaning: "Health; cheers", example: "Sláinte agus saol fada agat!", exampleMeaning: "Health and a long life to you!" },
  { irish: "Fáilte", say: "FAWL-cha", meaning: "Welcome", example: "Céad míle fáilte romhat!", exampleMeaning: "A hundred thousand welcomes to you!" },
  { irish: "Craic", say: "crack", meaning: "Fun and good company", example: "Bhí an-chraic againn aréir.", exampleMeaning: "We had great fun last night." },
  { irish: "Farraige", say: "FAR-ih-geh", meaning: "Sea", example: "Tá an fharraige ciúin inniu.", exampleMeaning: "The sea is calm today." },
  { irish: "Sliabh", say: "shleev", meaning: "Mountain", example: "Dhreap muid an sliabh ar maidin.", exampleMeaning: "We climbed the mountain this morning." },
  { irish: "Trá", say: "traw", meaning: "Beach", example: "Tá an trá go hálainn sa samhradh.", exampleMeaning: "The beach is lovely in summer." },
  { irish: "Oileán", say: "ill-AWN", meaning: "Island", example: "Tá puifíní ina gcónaí ar an oileán.", exampleMeaning: "Puffins live on the island." },
  { irish: "Ceol", say: "kyohl", meaning: "Music", example: "Is breá liom ceol traidisiúnta.", exampleMeaning: "I love traditional music." },
];

/** The word for a day: the list turns over one word a day and starts again when it runs out. */
export function wordOfDay(date: Date): Word {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return WORDS[day % WORDS.length];
}

/**
 * Today's list as ticks: the quiz, the next stop while there is one left to visit, and the word of the day
 * unless the app is in English only.
 */
export function todayTicks(d: { quizPlayed: boolean; hasStop: boolean; visitedToday: boolean; english: boolean; wordCollected: boolean }): boolean[] {
  return [d.quizPlayed, ...(d.hasStop ? [d.visitedToday] : []), ...(d.english ? [] : [d.wordCollected])];
}

/** The XP Bua adds for finishing today's list: once a day, and only when every item on it is ticked. */
export function dailyBonus(ticks: boolean[], bonusDay: string | null, today: string): number {
  return ticks.length > 0 && ticks.every(Boolean) && bonusDay !== today ? DAILY_XP : 0;
}
/** The XP for cheering someone on a leaderboard. */
export const CHEER_XP = 5;

/** How many cheers you can give in a day, so cheers cannot carry anyone up the weekly leaderboard. */
export const CHEERS_A_DAY = 3;

/** How many cheers are left today. `today` is everyone cheered so far today. */
export function cheersLeft(today: string[]): number {
  return Math.max(0, CHEERS_A_DAY - today.length);
}

/** Whether you can cheer someone: once a day each, and only while today's cheers last. */
export function canCheer(today: string[], id: string): boolean {
  return !today.includes(id) && cheersLeft(today) > 0;
}

/** The XP a cheer earns: 5 for each cheer you are allowed to give, so 15 a day at most. */
export function cheerReward(today: string[], id: string): number {
  return canCheer(today, id) ? CHEER_XP : 0;
}

export const INVITE_CODE = "BUA-ÉIRE";

export { BANK, type BankQuestion, PROVINCE_CAP, type Question, questionsFor, QUIZ_LENGTH, quizRound } from "./questions";

/** XP for one trivia answer: 20 for a correct one, plus 10 when at least 10 of the 15 seconds are left. */
export function answerXp(correct: boolean, secondsLeft: number): number {
  if (!correct) return 0;
  return 20 + (secondsLeft >= 10 ? 10 : 0);
}

/** A calendar day on the phone's own clock, as 2026-12-19. */
export function dayKey(date: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** The daily quiz can be played once a day: it is open until it has been finished today, and never replayed. */
export function quizOpen(lastPlayedDay: string | null, today: string): boolean {
  return lastPlayedDay !== today;
}

/** A streak freeze covers one missed day. A free one comes with every 7 days in a row. */
export const FREEZE_EVERY = 7;
/** The most freezes you can hold at once. */
export const FREEZE_LIMIT = 2;
/** What a freeze costs when you buy one with XP. */
export const FREEZE_COST = 200;

function dayNumberOf(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** Whole days from one day (2026-12-19) to a later one. */
export function daysApart(from: string, to: string): number {
  return dayNumberOf(to) - dayNumberOf(from);
}

/** The day before a day, as 2026-12-18. */
export function dayBefore(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d - 1));
}

/** `streakDay` is the last day the streak accounts for: the last quiz day, or the last day a freeze covered. */
export type Streak = { streak: number; freezes: number; streakDay: string | null };

/** What happened to the streak, for Home to say on the day it happened. */
export type StreakNote =
  | { kind: "frozen"; used: number; streak: number; day: string }
  | { kind: "lost"; streak: number; day: string }
  | { kind: "earned"; streak: number; day: string };

/**
 * Brings the streak up to today. Each missed day between the last counted day and today needs one freeze: with
 * enough of them the streak is kept and the freezes are spent; without, the streak ends and the freezes are kept.
 * Today itself is never missed until it is over.
 */
export function settleStreak(s: Streak, today: string): Streak & { note: StreakNote | null } {
  const same = { streak: s.streak, freezes: s.freezes, streakDay: s.streakDay, note: null };
  if (!s.streakDay || s.streak <= 0) return same;
  const missed = daysApart(s.streakDay, today) - 1;
  if (missed <= 0) return same;
  if (missed <= s.freezes) {
    return {
      streak: s.streak,
      freezes: s.freezes - missed,
      streakDay: dayBefore(today),
      note: { kind: "frozen", used: missed, streak: s.streak, day: today },
    };
  }
  return { streak: 0, freezes: s.freezes, streakDay: s.streakDay, note: { kind: "lost", streak: s.streak, day: today } };
}

/** The freezes a streak earns on reaching `streak` days: one at every 7th day, unless you already hold the most. */
export function freezeEarned(streak: number, freezes: number): number {
  return streak > 0 && streak % FREEZE_EVERY === 0 && freezes < FREEZE_LIMIT ? 1 : 0;
}

/** How many more days in a row until the next free freeze. */
export function nextFreezeIn(streak: number): number {
  return FREEZE_EVERY - (Math.max(0, streak) % FREEZE_EVERY);
}

/** Whether a freeze can be bought: there is room for one and the XP to pay for it. */
export function canBuyFreeze(xp: number, freezes: number): boolean {
  return freezes < FREEZE_LIMIT && xp >= FREEZE_COST;
}

/** How long until the next daily quiz opens: midnight on this phone's clock, as "7h 46m 12s". */
export function untilTomorrow(now: Date): string {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const left = Math.max(0, Math.ceil((midnight.getTime() - now.getTime()) / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  return `${Math.floor(left / 3600)}h ${two(Math.floor((left % 3600) / 60))}m ${two(left % 60)}s`;
}

/** A finished quiz. `day` is the calendar day whose six questions it answered, so the answers can be shown again later. */
export type QuizRun = { results: boolean[]; seconds: number[]; xp: number; day?: string };

/** The questions a finished quiz answered: those of its own day. */
export function runQuestions(run: QuizRun): Question[] {
  return questionsFor(run.day ?? SAMPLE_DAY);
}

const SAMPLE_DAY = "2026-01-01";

/** The run the design shows before the person has played: 5 of 6, question 4 missed. */
export const SAMPLE_RUN: QuizRun = {
  results: [true, true, true, false, true, true],
  seconds: [4, 6, 5, 11, 5, 7],
  xp: 140,
  day: SAMPLE_DAY,
};

/**
 * Whether a saved run can be shown again: it has six answers and says which day's questions they were. A run saved
 * before the questions changed daily has no day, so it is set aside rather than shown against the wrong counties.
 */
export function runFits(run: QuizRun | undefined): run is QuizRun {
  return !!run && run.results.length === QUIZ_LENGTH && run.seconds.length === QUIZ_LENGTH && typeof run.day === "string";
}

/**
 * The badges a finished quiz gives that are not held yet: Seanchaí for finishing a round, Swift Puffin for the speed
 * bonus on three answers, High King for all six right.
 */
export function quizBadges(run: QuizRun, held: readonly string[]): string[] {
  const swift = run.results.filter((ok, i) => ok && QUESTION_SECONDS - (run.seconds[i] ?? QUESTION_SECONDS) >= 10).length;
  return [
    "seanchai",
    ...(swift >= 3 ? ["swift-puffin"] : []),
    ...(run.results.length > 0 && run.results.every(Boolean) ? ["high-king"] : []),
  ].filter((id) => !held.includes(id));
}

/** What the three long-haul badges count: days played in a row, Irish words collected and right answers so far. */
export type Tally = { streak: number; words: number; right: number };

/** What each long-haul badge needs: Scholar a 3 day streak, Gaeilgeoir 5 words of the day, Celtic Sage 50 right answers. */
export const TALLY_GOALS: Record<string, { of: keyof Tally; goal: number; unit: string }> = {
  scholar: { of: "streak", goal: 3, unit: "days" },
  gaeilgeoir: { of: "words", goal: 5, unit: "words" },
  "celtic-sage": { of: "right", goal: 50, unit: "right" },
};

/** The long-haul badges your counts have now reached that are not held yet. */
export function tallyBadges(t: Tally, held: readonly string[]): string[] {
  return Object.entries(TALLY_GOALS)
    .filter(([id, g]) => t[g.of] >= g.goal && !held.includes(id))
    .map(([id]) => id);
}

/** How far along a long-haul badge is, as "2 / 3 days"; nothing for a badge that isn't counted this way. */
export function badgeProgress(id: string, t: Tally): string | undefined {
  const g = TALLY_GOALS[id];
  return g ? `${Math.min(Math.max(t[g.of], 0), g.goal)} / ${g.goal} ${g.unit}` : undefined;
}

export function summarize(run: QuizRun) {
  const total = run.results.length;
  const score = run.results.filter(Boolean).length;
  let best = 0;
  let current = 0;
  for (const ok of run.results) {
    current = ok ? current + 1 : 0;
    best = Math.max(best, current);
  }
  const spent = run.seconds.reduce((sum, s) => sum + s, 0);
  return {
    total,
    score,
    accuracy: total ? Math.round((score / total) * 100) : 0,
    avgSeconds: total ? Math.round((spent / total) * 10) / 10 : 0,
    bestStreak: best,
  };
}

export function passportPercent(stamped: number): number {
  return Math.round((stamped / TOTAL_COUNTIES) * 100);
}

/** 1,240 — grouped the way people say it; Hermes' toLocaleString is not relied on. */
export function formatNumber(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export type Province = "Leinster" | "Munster" | "Connacht" | "Ulster";
export type County = { name: string; irish: string; province: Province; note: string; icon?: string; code?: string };

export const COUNTIES: County[] = [
  { name: "Wexford", code: "WX", irish: "Loch Garman", province: "Leinster", note: "Hook Head challenge nearby", icon: "light_mode" },
  { name: "Dublin", code: "D", irish: "Baile Átha Cliath", province: "Leinster", note: "Stamped at Liffey Spire", icon: "location_city" },
  { name: "Wicklow", code: "WW", irish: "Cill Mhantáin", province: "Leinster", note: "Stamped at Glendalough", icon: "forest" },
  { name: "Kilkenny", code: "KK", irish: "Cill Chainnigh", province: "Leinster", note: "Stamped at Kilkenny Castle", icon: "castle" },
  { name: "Cork", code: "C", irish: "Corcaigh", province: "Munster", note: "Stamped at English Market", icon: "sailing" },
  { name: "Kerry", code: "KY", irish: "Ciarraí", province: "Munster", note: "Stamped at Carrauntoohil", icon: "landscape" },
  { name: "Clare", code: "CE", irish: "An Clár", province: "Munster", note: "Stamped at Cliffs of Moher", icon: "water" },
  { name: "Galway", code: "G", irish: "Gaillimh", province: "Connacht", note: "Stamped at Latin Quarter", icon: "waves" },
  { name: "Antrim", code: "AM", irish: "Aontroim", province: "Ulster", note: "Stamped at Giant's Causeway", icon: "hexagon" },
  { name: "Tipperary", irish: "Tiobraid Árann", province: "Munster", note: "Stamped at Rock of Cashel", icon: "account_balance" },
  { name: "Carlow", irish: "Ceatharlach", province: "Leinster", note: "Explore to unlock stamp" },
  { name: "Kildare", irish: "Cill Dara", province: "Leinster", note: "Explore to unlock stamp" },
  { name: "Laois", irish: "Laois", province: "Leinster", note: "Explore to unlock stamp" },
  { name: "Longford", irish: "An Longfort", province: "Leinster", note: "Explore to unlock stamp" },
  { name: "Louth", irish: "Lú", province: "Leinster", note: "Explore to unlock stamp" },
  { name: "Meath", code: "MH", irish: "An Mhí", province: "Leinster", note: "Newgrange challenge nearby", icon: "wb_twilight" },
  { name: "Offaly", irish: "Uíbh Fhailí", province: "Leinster", note: "Explore to unlock stamp" },
  { name: "Westmeath", irish: "An Iarmhí", province: "Leinster", note: "Explore to unlock stamp" },
  { name: "Limerick", irish: "Luimneach", province: "Munster", note: "Explore to unlock stamp" },
  { name: "Waterford", irish: "Port Láirge", province: "Munster", note: "Copper Coast next stop" },
  { name: "Leitrim", irish: "Liatroim", province: "Connacht", note: "Explore to unlock stamp" },
  { name: "Mayo", code: "MO", irish: "Maigh Eo", province: "Connacht", note: "Keem Bay challenge nearby", icon: "waves" },
  { name: "Roscommon", irish: "Ros Comáin", province: "Connacht", note: "Explore to unlock stamp" },
  { name: "Sligo", irish: "Sligeach", province: "Connacht", note: "Explore to unlock stamp" },
  { name: "Armagh", irish: "Ard Mhacha", province: "Ulster", note: "Explore to unlock stamp" },
  { name: "Cavan", irish: "An Cabhán", province: "Ulster", note: "Explore to unlock stamp" },
  { name: "Derry", irish: "Doire", province: "Ulster", note: "Explore to unlock stamp" },
  { name: "Donegal", code: "DL", irish: "Dún na nGall", province: "Ulster", note: "Slieve League challenge nearby", icon: "landscape" },
  { name: "Down", irish: "An Dún", province: "Ulster", note: "Explore to unlock stamp" },
  { name: "Fermanagh", irish: "Fear Manach", province: "Ulster", note: "Explore to unlock stamp" },
  { name: "Monaghan", irish: "Muineachán", province: "Ulster", note: "Explore to unlock stamp" },
  { name: "Tyrone", irish: "Tír Eoghain", province: "Ulster", note: "Explore to unlock stamp" },
];

export const PROVINCE_ICON: Record<Province, string> = {
  Leinster: "light_mode",
  Munster: "landscape",
  Connacht: "waves",
  Ulster: "hexagon",
};

export function county(name: string): County | undefined {
  return COUNTIES.find((c) => c.name === name);
}

export type PlaceCategory = "city" | "beach" | "mountain" | "animal" | "lore";

export type Place = {
  id: string;
  title: string;
  /** Short name under the map pin; pins without one show the icon alone. */
  label?: string;
  subtitle: string;
  category: PlaceCategory;
  icon: string;
  xp: number;
  /** Position on the map artwork, in percent of its width and height. */
  x: number;
  y: number;
  county: string;
  /** A bonus spot claimed straight from the map, with no challenge behind it. */
  bonus?: boolean;
  blurb?: string;
  challenge?: { title: string; method: string; task: string };
  distance?: string;
  badge?: { id: string; name: string; note: string; xp: number };
};

const photo = "Public viewpoint photo";

export const PLACES: Place[] = [
  {
    id: "hook-head",
    title: "Hook Head Lighthouse",
    subtitle: "Co. Wexford · 800-Yr Lighthouse",
    category: "lore",
    icon: "light_mode",
    xp: 120,
    x: 79,
    y: 74,
    county: "Wexford",
    distance: "1.4 km away · 15 min",
    blurb:
      "Standing watch over Waterford Harbour for over 800 years, Hook Head is one of the oldest operational lighthouses in the world.",
    challenge: {
      title: "Lighthouse Spotter",
      method: "GPS proximity + public viewpoint photo",
      task: "Walk to the signed southern headland path and take a clear photo showing the black-and-white tower from the public wall.",
    },
    badge: { id: "beacon-keeper", name: "Beacon Keeper", note: "First coastal lighthouse stamped", xp: 250 },
  },
  {
    id: "dublin",
    title: "Dublin",
    label: "Dublin",
    subtitle: "Capital City · Liffey & Spire",
    category: "city",
    icon: "location_city",
    xp: 120,
    x: 82,
    y: 48,
    county: "Dublin",
    blurb: "The capital gathers along the Liffey, with the Spire rising 120 metres over O'Connell Street.",
    challenge: { title: "Spire Spotter", method: photo, task: "Photograph the Spire from the Liffey quays with the river in the frame." },
  },
  {
    id: "belfast",
    title: "Belfast",
    label: "Belfast",
    subtitle: "Co. Antrim · Titanic Quarter",
    category: "city",
    icon: "location_city",
    xp: 120,
    x: 85,
    y: 27,
    county: "Antrim",
    blurb: "RMS Titanic was built on these slipways; the Titanic Quarter now lines the old shipyard.",
    challenge: { title: "Slipway Walk", method: photo, task: "Stand on the Titanic slipways and photograph the outline of the ship set into the ground." },
  },
  {
    id: "galway",
    title: "Galway",
    label: "Galway",
    subtitle: "City of the Tribes · Latin Quarter",
    category: "city",
    icon: "location_city",
    xp: 110,
    x: 34,
    y: 49,
    county: "Galway",
    blurb: "The City of the Tribes, where the Corrib meets the bay beside the Spanish Arch.",
    challenge: { title: "Latin Quarter Ramble", method: photo, task: "Photograph the Spanish Arch from the Long Walk side of the river." },
  },
  {
    id: "cork",
    title: "Cork",
    label: "Cork",
    subtitle: "Rebel City · English Market",
    category: "city",
    icon: "location_city",
    xp: 110,
    x: 45,
    y: 81,
    county: "Cork",
    blurb: "The Rebel City sits on an island in the Lee, with the English Market trading since 1788.",
    challenge: { title: "Market Morning", method: photo, task: "Photograph the fountain at the heart of the English Market." },
  },
  {
    id: "dingle",
    title: "Dingle Town",
    label: "Dingle",
    subtitle: "Co. Kerry · Painted Harbour Pubs",
    category: "city",
    icon: "storefront",
    xp: 125,
    x: 15,
    y: 73,
    county: "Kerry",
    blurb: "A harbour town at the edge of the Gaeltacht, known for its painted shopfronts and music.",
    challenge: { title: "Harbour Colours", method: photo, task: "Photograph three differently painted shopfronts along the harbour street." },
  },
  {
    id: "kilkenny",
    title: "Kilkenny Castle",
    label: "Kilkenny",
    subtitle: "Medieval City · Castle Mile",
    category: "city",
    icon: "castle",
    xp: 115,
    x: 63,
    y: 66,
    county: "Kilkenny",
    blurb: "A Norman castle above the River Nore, at one end of Kilkenny's Medieval Mile.",
    challenge: { title: "Castle Mile", method: photo, task: "Photograph the castle from the rose garden gate." },
  },
  {
    id: "keem-bay",
    title: "Keem Bay",
    label: "Keem Bay",
    subtitle: "Co. Mayo · Blue Flag Beach",
    category: "beach",
    icon: "waves",
    xp: 120,
    x: 19,
    y: 34,
    county: "Mayo",
    blurb: "A sheltered horseshoe strand at the western tip of Achill Island, below the Croaghaun cliffs.",
    challenge: { title: "Strand Stroll", method: photo, task: "Photograph the full curve of the bay from the viewing point on the road down." },
  },
  {
    id: "curracloe",
    title: "Curracloe Strand",
    label: "Curracloe",
    subtitle: "Co. Wexford · Golden Dunes",
    category: "beach",
    icon: "waves",
    xp: 105,
    x: 84,
    y: 63,
    county: "Wexford",
    blurb: "Miles of soft sand and dunes on the Wexford coast, a short spin from Wexford town.",
    challenge: { title: "Dune Walk", method: photo, task: "Photograph the strand from the top of the boardwalk through the dunes." },
  },
  {
    id: "slieve-league",
    title: "Slieve League",
    label: "Slieve League",
    subtitle: "Co. Donegal · Sea Cliffs",
    category: "mountain",
    icon: "landscape",
    xp: 140,
    x: 47,
    y: 18,
    county: "Donegal",
    blurb: "Sliabh Liag drops close to 600 metres into the Atlantic, among the highest sea cliffs in Europe.",
    challenge: { title: "Cliff Watcher", method: photo, task: "Photograph the cliffs from the Bunglass viewing platform." },
  },
  {
    id: "carrauntoohil",
    title: "Carrauntoohil",
    label: "Carrauntoohil",
    subtitle: "Co. Kerry · Highest Peak",
    category: "mountain",
    icon: "landscape",
    xp: 150,
    x: 25,
    y: 82,
    county: "Kerry",
    blurb: "Ireland's highest peak at 1,038 metres, in the MacGillycuddy's Reeks.",
    challenge: { title: "Reeks Lookout", method: photo, task: "Photograph the summit from the trailhead at Cronin's Yard. No climb needed." },
  },
  {
    id: "causeway",
    title: "Giant's Causeway",
    label: "Causeway",
    subtitle: "Co. Antrim · 40,000 Basalt Columns",
    category: "lore",
    icon: "hexagon",
    xp: 150,
    x: 74,
    y: 13,
    county: "Antrim",
    blurb: "Around 40,000 basalt columns step into the sea, built, the story goes, by Finn McCool.",
    challenge: { title: "Column Counter", method: photo, task: "Photograph the hexagonal columns from the path above the Grand Causeway." },
  },
  {
    id: "newgrange",
    title: "Newgrange",
    label: "Newgrange",
    subtitle: "Co. Meath · Older than Stonehenge",
    category: "lore",
    icon: "wb_twilight",
    xp: 160,
    x: 72,
    y: 38,
    county: "Meath",
    blurb: "A 5,000-year-old passage tomb at Brú na Bóinne, lit by the rising sun at the winter solstice.",
    challenge: { title: "Solstice Seeker", method: photo, task: "Photograph the white quartz front of the mound from the visitor path." },
  },
  {
    id: "glendalough",
    title: "Glendalough",
    subtitle: "Co. Wicklow · Round Tower & Cross",
    category: "lore",
    icon: "account_balance",
    xp: 135,
    x: 70,
    y: 56,
    county: "Wicklow",
    blurb: "St Kevin's monastic valley of two lakes, with a round tower 30 metres tall.",
    challenge: { title: "Tower Finder", method: photo, task: "Photograph the round tower from the gateway of the monastic city." },
  },
  {
    id: "moher",
    title: "Cliffs of Moher",
    label: "Moher",
    subtitle: "Co. Clare · 214m Atlantic Drop",
    category: "lore",
    icon: "terrain",
    xp: 140,
    x: 28,
    y: 59,
    county: "Clare",
    blurb: "Eight kilometres of cliff rising to 214 metres over the Atlantic near O'Brien's Tower.",
    challenge: { title: "Edge of the Atlantic", method: photo, task: "Photograph the cliffs from the paved viewing platform. Stay behind the flagstone wall." },
  },
  { id: "rainbow", title: "Connemara Rainbow", subtitle: "Secret Gimmick · Tap to Claim Gold!", category: "lore", icon: "auto_awesome", xp: 50, x: 43, y: 42, county: "Galway", bonus: true },
  { id: "currach", title: "Aran Currach", subtitle: "Gimmick · Traditional Sea Crossing", category: "lore", icon: "sailing", xp: 35, x: 16, y: 62, county: "Galway", bonus: true },
  { id: "dolmen", title: "Poulnabrone Dolmen", subtitle: "The Burren · 5,800-Yr Portal Tomb", category: "lore", icon: "account_balance", xp: 45, x: 44, y: 54, county: "Clare", bonus: true },
  { id: "sheep", title: "Connemara Sheep", subtitle: "Wildlife Spot · Blackface Ewe", category: "animal", icon: "pets", xp: 50, x: 34, y: 38, county: "Galway", bonus: true },
  { id: "whale", title: "Atlantic Whale", subtitle: "Wildlife Spot · North Coast", category: "animal", icon: "waves", xp: 70, x: 19, y: 21, county: "Mayo", bonus: true },
  { id: "dolphin", title: "Celtic Sea Dolphin", subtitle: "Wildlife Spot · South Coast", category: "animal", icon: "pets", xp: 65, x: 73, y: 84, county: "Waterford", bonus: true },
];

export const COUNTY_LABELS: { name: string; x: number; y: number }[] = [
  { name: "Donegal", x: 59, y: 17 },
  { name: "Antrim", x: 84, y: 19 },
  { name: "Tyrone", x: 65, y: 22 },
  { name: "Mayo", x: 29, y: 31 },
  { name: "Cavan", x: 62, y: 34 },
  { name: "Roscommon", x: 55, y: 45 },
  { name: "Wicklow", x: 81, y: 56 },
  { name: "Tipperary", x: 50, y: 61 },
  { name: "Limerick", x: 38, y: 68 },
  { name: "Kerry", x: 25, y: 71 },
  { name: "Waterford", x: 61, y: 78 },
  { name: "Cork", x: 34, y: 87 },
];

export function place(id: string): Place | undefined {
  return PLACES.find((p) => p.id === id);
}

/** An example passport, nine counties stamped and Wexford still to earn at Hook Head. A new roamer starts with none of it. */
export const START_STAMPED = ["Dublin", "Wicklow", "Kilkenny", "Cork", "Kerry", "Clare", "Galway", "Antrim", "Tipperary"];
export const START_COMPLETED = ["dublin", "glendalough", "kilkenny", "cork", "carrauntoohil", "moher", "galway", "causeway"];

export type CheckIn = { placeId: string; newStamp: boolean; stampXp: number; badgeXp: number; total: number };

/**
 * What a check-in earns: the place's XP, as a county stamp when the county is new to the passport,
 * plus the place's badge XP the first time that badge is earned.
 */
export function checkInRewards(p: Place, stamped: string[], badges: string[]): CheckIn {
  const newStamp = !stamped.includes(p.county);
  const badgeXp = p.badge && !badges.includes(p.badge.id) ? p.badge.xp : 0;
  return { placeId: p.id, newStamp, stampXp: p.xp, badgeXp, total: p.xp + badgeXp };
}

/** The next challenge to offer on Home: the first one not yet done, nearest first. */
export function nextStop(completed: string[]): Place | undefined {
  return PLACES.find((p) => !p.bonus && !completed.includes(p.id));
}

/** The map artwork's width over its height. */
export const MAP_RATIO = 896 / 1200;
/** How far Home's map is zoomed in on the next stop. */
export const REGION_ZOOM = 2.2;

/** A window onto the map artwork, measured in sides of the square it is shown in. */
export type MapRegion = { left: number; top: number; width: number; height: number; zoom: number };

/**
 * Home's close-up of the map around a spot (`x`, `y` in percent of the artwork). The spot sits in the middle, a
 * little below centre so a greeting fits above it; near the coast the window may slide a short way out to sea
 * rather than push the spot to the edge.
 */
export function mapRegion(x: number, y: number, zoom = REGION_ZOOM): MapRegion {
  const width = zoom;
  const height = zoom / MAP_RATIO;
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const left = clamp((x / 100) * width - 0.5, -0.22, width - 0.78);
  const top = clamp((y / 100) * height - 0.6, -0.4, height - 0.78);
  return { left, top, width, height, zoom };
}

/**
 * Where each county's seal sits on the map artwork, in percent of its width and height. The artwork is a drawing,
 * so these follow its coastline rather than a survey: neighbours stay neighbours and no two seals overlap.
 */
export const COUNTY_SPOTS: Record<string, { x: number; y: number }> = {
  Donegal: { x: 48, y: 20 },
  Derry: { x: 62, y: 16 },
  Antrim: { x: 82, y: 19 },
  Tyrone: { x: 61, y: 25 },
  Down: { x: 86, y: 33 },
  Armagh: { x: 76, y: 33 },
  Fermanagh: { x: 52, y: 30 },
  Monaghan: { x: 67, y: 33 },
  Cavan: { x: 60, y: 37 },
  Sligo: { x: 41, y: 32 },
  Leitrim: { x: 49, y: 36 },
  Mayo: { x: 27, y: 35 },
  Roscommon: { x: 46, y: 43 },
  Galway: { x: 33, y: 49 },
  Louth: { x: 79, y: 39 },
  Meath: { x: 71, y: 42 },
  Longford: { x: 54, y: 42 },
  Westmeath: { x: 59, y: 46 },
  Dublin: { x: 81, y: 48 },
  Kildare: { x: 72, y: 51 },
  Offaly: { x: 57, y: 52 },
  Laois: { x: 61, y: 58 },
  Wicklow: { x: 80, y: 56 },
  Carlow: { x: 71, y: 62 },
  Kilkenny: { x: 63, y: 66 },
  Wexford: { x: 76, y: 70 },
  Clare: { x: 33, y: 58 },
  Tipperary: { x: 50, y: 61 },
  Limerick: { x: 40, y: 66 },
  Kerry: { x: 23, y: 73 },
  Cork: { x: 37, y: 82 },
  Waterford: { x: 58, y: 76 },
};

export type QuizStop = { county: string; x: number; y: number; state: "right" | "wrong" | "here" | "ahead" };

/** Where Bua waits, out at sea off the north-west, before the first question: no county, so no answer given away. */
export const QUIZ_START = { x: 22, y: 16 };

/**
 * A day's quiz as a lap of the island: one stop per question, at its county's place on the map. Answered stops are
 * right or wrong, the question being asked is "here" until it is answered, and the rest lie ahead.
 */
export function quizStops(questions: Question[], results: boolean[], index: number | null): QuizStop[] {
  return questions.map((q, i) => {
    const at = COUNTY_SPOTS[q.county] ?? { x: 55, y: 50 };
    const state = i < results.length ? (results[i] ? "right" : "wrong") : i === index ? "here" : "ahead";
    return { county: q.county, x: at.x, y: at.y, state };
  });
}

/**
 * Kilometres to one percent of the map artwork, across and down. The drawing is wider than the real island, so the
 * two differ: about 300 km coast to coast and 486 km from Malin Head to Mizen Head.
 */
export const MAP_KM = { x: 3.6, y: 6.1 };

/** How far apart two spots on the map artwork are, in kilometres. */
export function mapKm(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot((a.x - b.x) * MAP_KM.x, (a.y - b.y) * MAP_KM.y);
}

/** The county whose place on the map is nearest a spot. */
export function nearestCounty(x: number, y: number): string {
  let best = "";
  let least = Infinity;
  for (const [name, at] of Object.entries(COUNTY_SPOTS)) {
    const km = mapKm(at, { x, y });
    if (km < least) {
      least = km;
      best = name;
    }
  }
  return best;
}

export type PinResult = { hit: boolean; guess: string; km: number };

/**
 * A pin dropped on the map for a "pin the county" question. It hits when the county it lands nearest is the one
 * asked for; a miss is told which county it landed in and how many kilometres it was from the right one.
 */
export function pinResult(target: string, x: number, y: number): PinResult {
  const guess = nearestCounty(x, y);
  const at = COUNTY_SPOTS[target];
  const hit = guess === target;
  return { hit, guess, km: hit || !at ? 0 : Math.max(1, Math.round(mapKm(at, { x, y }))) };
}

/** A county's wax seal as a map shows it, at the county's own place on the artwork. */
export type MapSeal = { name: string; province: Province; icon: string; x: number; y: number };

function sealAt(name: string): MapSeal[] {
  const c = county(name);
  const at = COUNTY_SPOTS[name];
  return c && at ? [{ name: c.name, province: c.province, icon: c.icon ?? PROVINCE_ICON[c.province], x: at.x, y: at.y }] : [];
}

/** The seals on Home's map: one for every county you have stamped, in the order you collected them. */
export function mapSeals(stamped: string[]): MapSeal[] {
  return stamped.flatMap(sealAt);
}

/**
 * The Passport's fold-out map: all 32 counties in their places, the ones still to stamp first so that your own
 * seals are drawn over them.
 */
export function passportSeals(stamped: string[]): (MapSeal & { stamped: boolean })[] {
  return [
    ...COUNTIES.filter((c) => !stamped.includes(c.name)).flatMap((c) => sealAt(c.name).map((s) => ({ ...s, stamped: false }))),
    ...mapSeals(stamped).map((s) => ({ ...s, stamped: true })),
  ];
}

/** The four provinces, in the order the Passport's pages run. */
export const PROVINCES: { name: Province; irish: string }[] = [
  { name: "Leinster", irish: "Laighin" },
  { name: "Munster", irish: "An Mhumhain" },
  { name: "Connacht", irish: "Connachta" },
  { name: "Ulster", irish: "Ulaidh" },
];

export type ProvincePage = { name: Province; irish: string; counties: County[]; stamped: number; total: number; complete: boolean };

/** One Passport page per province: its counties, the stamped ones first in the order collected, and the tally. */
export function provincePages(stamped: string[]): ProvincePage[] {
  return PROVINCES.map((p) => {
    const mine = COUNTIES.filter((c) => c.province === p.name);
    const got = stamped.map((n) => mine.find((c) => c.name === n)).filter((c): c is County => Boolean(c));
    return {
      ...p,
      counties: [...got, ...mine.filter((c) => !got.includes(c))],
      stamped: got.length,
      total: mine.length,
      complete: got.length === mine.length,
    };
  });
}

export type Tone = "gold" | "primary" | "info" | "mint" | "goldSoft" | "pine";
/** `handle` is the person's own @name, written without the @: no two people share one, however many share a name. */
export type Friend = { id: string; handle: string; initials: string; name: string; short: string; county: string; stamps: number; quiz: string; xp: number; tone: Tone };

export const FRIENDS: Friend[] = [
  { id: "aoife", handle: "aoife_m", initials: "AM", name: "Aoife Murphy", short: "Aoife M.", county: "Kerry", stamps: 12, quiz: "5/6 · 6d", xp: 1480, tone: "gold" },
  { id: "cian", handle: "cian_ob", initials: "CÓ", name: "Cian Ó Briain", short: "Cian Ó.", county: "Galway", stamps: 8, quiz: "4/6 · 4d", xp: 1110, tone: "info" },
  { id: "niamh", handle: "niamhbyrne", initials: "NB", name: "Niamh Byrne", short: "Niamh B.", county: "Wicklow", stamps: 7, quiz: "5/6 · 3d", xp: 960, tone: "mint" },
  { id: "sean", handle: "sean_doyle", initials: "SD", name: "Seán Doyle", short: "Seán D.", county: "Antrim", stamps: 6, quiz: "3/6 · 2d", xp: 840, tone: "goldSoft" },
  { id: "padraig", handle: "padraigk", initials: "PK", name: "Pádraig Kelly", short: "Pádraig K.", county: "Cork", stamps: 5, quiz: "4/6 · 1d", xp: 710, tone: "pine" },
  { id: "orla", handle: "orla_kenny", initials: "ÓK", name: "Órla Kenny", short: "Órla K.", county: "Mayo", stamps: 7, quiz: "5/6 · 5d", xp: 1020, tone: "mint" },
  { id: "eoin", handle: "eoinwalsh", initials: "EW", name: "Eoin Walsh", short: "Eoin W.", county: "Kilkenny", stamps: 6, quiz: "4/6 · 2d", xp: 890, tone: "info" },
  { id: "roisin", handle: "roisin_d", initials: "RD", name: "Róisín Daly", short: "Róisín D.", county: "Meath", stamps: 4, quiz: "3/6 · 2d", xp: 640, tone: "goldSoft" },
  { id: "darragh", handle: "darragh_n", initials: "DN", name: "Darragh Nolan", short: "Darragh N.", county: "Clare", stamps: 3, quiz: "3/6 · 1d", xp: 520, tone: "pine" },
];

export const ALL_IRELAND: Friend[] = [
  { id: "maire", handle: "maire_os", initials: "MÓ", name: "Máire Ó Súilleabháin", short: "Máire Ó.", county: "Cork", stamps: 24, quiz: "6/6 · 14d", xp: 2890, tone: "gold" },
  { id: "tadhg", handle: "tadhgflynn", initials: "TF", name: "Tadhg Flynn", short: "Tadhg F.", county: "Donegal", stamps: 21, quiz: "5/6 · 11d", xp: 2540, tone: "info" },
  { id: "aoife", handle: "aoife_m", initials: "AM", name: "Aoife Murphy", short: "Aoife M.", county: "Kerry", stamps: 12, quiz: "5/6 · 6d", xp: 1480, tone: "mint" },
];

/** People you can find and add as friends, made up until the app has real accounts. */
export const OTHER_ROAMERS: Friend[] = [
  { id: "saoirse", handle: "saoirse_b", initials: "SB", name: "Saoirse Brennan", short: "Saoirse B.", county: "Dublin", stamps: 10, quiz: "6/6 · 9d", xp: 1390, tone: "mint" },
  { id: "grainne", handle: "grainne_mhaille", initials: "GN", name: "Gráinne Ní Mháille", short: "Gráinne N.", county: "Mayo", stamps: 9, quiz: "5/6 · 8d", xp: 1320, tone: "gold" },
  { id: "brendan", handle: "brendanhealy", initials: "BH", name: "Brendan Healy", short: "Brendan H.", county: "Kerry", stamps: 8, quiz: "4/6 · 7d", xp: 1180, tone: "info" },
  { id: "emer", handle: "emerquinn", initials: "EQ", name: "Emer Quinn", short: "Emer Q.", county: "Armagh", stamps: 5, quiz: "5/6 · 5d", xp: 930, tone: "goldSoft" },
  { id: "clodagh", handle: "clodagh_r", initials: "CR", name: "Clodagh Ryan", short: "Clodagh R.", county: "Tipperary", stamps: 6, quiz: "4/6 · 4d", xp: 870, tone: "pine" },
  { id: "conor", handle: "conor_g", initials: "CG", name: "Conor Gallagher", short: "Conor G.", county: "Donegal", stamps: 5, quiz: "4/6 · 3d", xp: 780, tone: "info" },
  { id: "fionn", handle: "fionn_m", initials: "FM", name: "Fionn Maguire", short: "Fionn M.", county: "Fermanagh", stamps: 4, quiz: "3/6 · 2d", xp: 560, tone: "mint" },
  // A second Aoife Murphy: two people can share a name, and only the handle tells them apart.
  { id: "aoife-cork", handle: "aoife_cork", initials: "AM", name: "Aoife Murphy", short: "Aoife M.", county: "Cork", stamps: 4, quiz: "4/6 · 2d", xp: 600, tone: "info" },
  { id: "oisin", handle: "oisinpower", initials: "OP", name: "Oisín Power", short: "Oisín P.", county: "Waterford", stamps: 3, quiz: "2/6 · 1d", xp: 410, tone: "goldSoft" },
];

/** Everyone who plays, once each: your starting friends, the All-Ireland leaders and the people you can find. */
export const PEOPLE: Friend[] = [...FRIENDS, ...ALL_IRELAND, ...OTHER_ROAMERS].filter((p, i, all) => all.findIndex((x) => x.id === p.id) === i);

/** The friends a new journey starts with. */
export const START_FRIENDS: string[] = FRIENDS.map((f) => f.id);

/** The people behind a list of friend ids; an id nobody has is left out. */
export function friendsOf(ids: readonly string[]): Friend[] {
  return PEOPLE.filter((p) => ids.includes(p.id));
}

/**
 * Who you are friends with, who you have asked (`sent`), and who has asked you (`incoming`). Nobody is in two lists.
 * A request you send stays in `sent` until the other person answers; the example people never do, so it waits
 * until the app has real accounts.
 */
export type Friendships = { friends: string[]; sent: string[]; incoming: string[] };
export type FriendStatus = "friend" | "sent" | "incoming" | "none";

/** The requests waiting for a new roamer, from example people until the app has real accounts. */
export const START_INCOMING: string[] = ["saoirse", "conor"];

/** Where you stand with someone: friends, waiting on them, waiting on you, or nothing yet. */
export function friendStatus(f: Friendships, id: string): FriendStatus {
  if (f.friends.includes(id)) return "friend";
  if (f.sent.includes(id)) return "sent";
  if (f.incoming.includes(id)) return "incoming";
  return "none";
}

/**
 * Asks someone to be friends. They are not a friend until they accept. Asking someone who has already asked you
 * is an acceptance, since both of you have now said yes.
 */
export function requestFriend<T extends Friendships>(f: T, id: string): T {
  if (!PEOPLE.some((p) => p.id === id)) return f;
  const status = friendStatus(f, id);
  if (status === "incoming") return acceptRequest(f, id);
  if (status !== "none") return f;
  return { ...f, sent: [...f.sent, id] };
}

/** Takes back a request you sent before it is answered. */
export function cancelRequest<T extends Friendships>(f: T, id: string): T {
  return { ...f, sent: f.sent.filter((x) => x !== id) };
}

/** Says yes to someone who asked you: only now are you friends. */
export function acceptRequest<T extends Friendships>(f: T, id: string): T {
  if (!f.incoming.includes(id)) return f;
  return { ...f, incoming: f.incoming.filter((x) => x !== id), friends: f.friends.includes(id) ? f.friends : [...f.friends, id] };
}

/** Says no to someone who asked you; they do not become a friend. */
export function declineRequest<T extends Friendships>(f: T, id: string): T {
  return { ...f, incoming: f.incoming.filter((x) => x !== id) };
}

/** Saved friendships made safe to use: only people who exist, each in one list only, a friend before a request. */
export function tidyFriendships(saved: { friends?: unknown; sent?: unknown; incoming?: unknown }): Friendships {
  const known = (id: unknown): id is string => typeof id === "string" && PEOPLE.some((p) => p.id === id);
  const friends = (Array.isArray(saved.friends) ? saved.friends : START_FRIENDS).filter(known);
  const sent = (Array.isArray(saved.sent) ? saved.sent : []).filter(known).filter((id, i, all) => !friends.includes(id) && all.indexOf(id) === i);
  const incoming = (Array.isArray(saved.incoming) ? saved.incoming : START_INCOMING)
    .filter(known)
    .filter((id, i, all) => !friends.includes(id) && !sent.includes(id) && all.indexOf(id) === i);
  return { friends: [...new Set(friends)], sent, incoming };
}

/** Letters only, lower case and without accents, so "roisin" finds Róisín. */
function plainLetters(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

/** The name a new journey starts with, until its owner changes it on the profile. */
export const MY_NAME = "Roamer";
export const NAME_MIN = 2;
export const NAME_MAX = 30;

/** A name as it is kept: no spaces at either end and single spaces between words. */
export function tidyName(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

/** Why a name can't be saved, in words for beside the field; null when it can. Names need not be unique: handles are. */
export function nameProblem(text: string): string | null {
  const n = tidyName(text);
  if (n.length < NAME_MIN) return `Use at least ${NAME_MIN} letters`;
  if (n.length > NAME_MAX) return `Keep it to ${NAME_MAX} characters or fewer`;
  if (!/\p{L}/u.test(n)) return "Use some letters in your name";
  return null;
}

/** The first word of a name, for a greeting or a leaderboard row. */
export function firstName(name: string): string {
  return tidyName(name).split(" ")[0] ?? "";
}

/** A person's initials for their circle: the first letters of the first and last words of their name. */
export function initialsOf(name: string): string {
  const words = tidyName(name).split(" ").filter(Boolean);
  const first = [...(words[0] ?? "")][0] ?? "";
  const last = words.length > 1 ? ([...words[words.length - 1]][0] ?? "") : "";
  return (first + last).toUpperCase();
}

/** The handle a new journey starts with. */
export const MY_HANDLE = "liammurphy";
export const HANDLE_MIN = 3;
export const HANDLE_MAX = 20;

/** A handle as it is kept, however it was typed: no @, no capitals, no accents and no spaces. */
export function tidyHandle(text: string): string {
  return plainLetters(text).replace(/^@+/, "").replace(/\s+/g, "");
}

/** A handle to suggest for a name: its letters and numbers run together, cut to the longest a handle may be. */
export function handleFrom(name: string): string {
  return tidyHandle(name).replace(/[^a-z0-9_]/g, "").slice(0, HANDLE_MAX);
}

/** Why a handle can't be yours, in words for beside the field; null when it can. Someone else's handle is taken. */
export function handleProblem(text: string): string | null {
  const h = tidyHandle(text);
  if (h.length < HANDLE_MIN) return `Use at least ${HANDLE_MIN} letters or numbers`;
  if (h.length > HANDLE_MAX) return `Keep it to ${HANDLE_MAX} characters or fewer`;
  if (!/^[a-z0-9_]+$/.test(h)) return "Use only letters, numbers and underscores";
  if (PEOPLE.some((p) => p.handle === h)) return `@${h} is taken`;
  return null;
}

/**
 * Who a search for a friend turns up: anyone whose name, handle or county holds what was typed, by name.
 * A search that starts with @ looks at handles only, the exact one first, so one person can be picked out of many
 * with the same name. With nothing typed it suggests the people you have not added yet, strongest first.
 */
export function findRoamers(query: string, friends: readonly string[]): Friend[] {
  const byHandle = query.trim().startsWith("@");
  const q = byHandle ? tidyHandle(query) : plainLetters(query).replace(/^(co\.?|county)\s+/, "");
  if (!q) return PEOPLE.filter((p) => !friends.includes(p.id)).sort((a, b) => b.xp - a.xp);
  if (byHandle) {
    const place = (p: Friend) => (p.handle === q ? 0 : p.handle.startsWith(q) ? 1 : 2);
    return PEOPLE.filter((p) => p.handle.includes(q)).sort((a, b) => place(a) - place(b) || a.handle.localeCompare(b.handle));
  }
  return PEOPLE.filter((p) => plainLetters(p.name).includes(q) || p.handle.includes(q) || plainLetters(p.county).includes(q)).sort(
    (a, b) => a.name.localeCompare(b.name) || a.handle.localeCompare(b.handle),
  );
}

/** Place among friends by XP, 1 being the top; a tie goes to the friend. */
export function friendRank(xp: number, others: { xp: number }[] = FRIENDS): number {
  return 1 + others.filter((f) => f.xp >= xp).length;
}

/** The leaderboard week a day falls in, named by its Monday as 2026-12-14. */
export function weekKey(date: Date): string {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7));
  return dayKey(monday);
}

/** Days left in the leaderboard week, today included: 7 on a Monday, 1 on a Sunday. */
export function daysLeftInWeek(date: Date): number {
  return 7 - ((date.getDay() + 6) % 7);
}

/** How much of an example roamer's total XP they earn in one week, until the boards hold real players. */
export const WEEK_SHARE = 0.25;

/**
 * An example roamer's XP so far this week. Every board starts again from zero on Monday, so theirs builds up day by
 * day; `"end"` gives what they finish the week on.
 */
export function weekXpOf(total: number, when: Date | "end"): number {
  const days = when === "end" ? 7 : 8 - daysLeftInWeek(when);
  return Math.round((total * WEEK_SHARE * days) / 7 / 5) * 5;
}

/** People as the weekly boards count them: the same people, with this week's XP in place of their total. */
export function thisWeek<P extends { xp: number }>(people: readonly P[], when: Date | "end"): P[] {
  return people.map((p) => ({ ...p, xp: weekXpOf(p.xp, when) }));
}

export type Medal = "gold" | "silver" | "bronze";

/** The only prize on the weekly leaderboard: a badge for each of the top three, first place first. */
export const WEEKLY_BADGES: { place: number; medal: Medal; id: string }[] = [
  { place: 1, medal: "gold", id: "weekly-gold" },
  { place: 2, medal: "silver", id: "weekly-silver" },
  { place: 3, medal: "bronze", id: "weekly-bronze" },
];

/** The badge a place on the weekly leaderboard earns; fourth and below earn none. */
export function weeklyBadge(rank: number): string | null {
  return WEEKLY_BADGES.find((w) => w.place === rank)?.id ?? null;
}

/** The All-Ireland board has its own top three badges, apart from the friends ones. */
export const IRELAND_BADGES: { place: number; medal: Medal; id: string }[] = [
  { place: 1, medal: "gold", id: "ireland-gold" },
  { place: 2, medal: "silver", id: "ireland-silver" },
  { place: 3, medal: "bronze", id: "ireland-bronze" },
];

/** The badge a place on the weekly All-Ireland board earns; fourth and below earn none. */
export function irelandBadge(rank: number): string | null {
  return IRELAND_BADGES.find((w) => w.place === rank)?.id ?? null;
}

/** Where a roamer below the named All-Ireland leaders sits, until the board is a real one. */
export const IRELAND_SAMPLE_RANK = 42;

/** Place across All-Ireland by XP: among the named leaders once you pass one of them (a tie goes to them). */
export function irelandRank(xp: number, leaders: { xp: number }[] = ALL_IRELAND): number {
  const ahead = leaders.filter((f) => f.xp >= xp).length;
  return ahead < leaders.length ? ahead + 1 : IRELAND_SAMPLE_RANK;
}

/**
 * Closes the leaderboard week when a new one has started: your place on each board at that moment may earn a badge.
 * Within the same week, and on the very first week, nothing is awarded.
 */
export function closeWeek(
  lastWeek: string | null,
  thisWeek: string,
  rank: number,
  ireland: number = IRELAND_SAMPLE_RANK,
): { week: string; closed: boolean; badge: string | null; irelandBadge: string | null } {
  const closed = lastWeek !== null && lastWeek !== thisWeek;
  return { week: thisWeek, closed, badge: closed ? weeklyBadge(rank) : null, irelandBadge: closed ? irelandBadge(ireland) : null };
}

/** How a finished week went, kept so Monday's ceremony and "Last week" on Friends can show it. */
export type WeekRecap = {
  /** The Monday of the week that finished. */
  week: string;
  /** Your place among friends, and how many were on that board with you counted. */
  place: number;
  of: number;
  /** Your place across All-Ireland. */
  ireland: number;
  /** Your home county, its place on the county board (null while unranked) and how many counties were ranked. */
  county: string;
  countyPlace: number | null;
  counties: number;
  /** XP earned and quizzes finished in the week. */
  earned: number;
  quizzes: number;
  /** The medals your places earned, friends first. */
  badges: string[];
  /** XP you were short of third place among friends; 0 on the podium. */
  toThird: number;
};

/**
 * Sums up the week that just finished. `xp` is what you earned in it, and `friends` and `leaders` carry what each of
 * them earned in it, since every board counts the week alone.
 */
export function weekRecap(input: {
  week: string;
  xp: number;
  quizzes: number;
  friends: { xp: number }[];
  home: string;
  leaders?: { xp: number }[];
}): WeekRecap {
  const place = friendRank(input.xp, input.friends);
  const ireland = irelandRank(input.xp, input.leaders ?? thisWeek(ALL_IRELAND, "end"));
  const board = countyBoard(input.home, input.xp);
  const third = [...input.friends].sort((a, b) => b.xp - a.xp)[2];
  return {
    week: input.week,
    place,
    of: input.friends.length + 1,
    ireland,
    county: input.home,
    countyPlace: board.find((r) => r.home)?.rank ?? null,
    counties: board.filter((r) => r.rank !== null).length,
    earned: input.xp,
    quizzes: input.quizzes,
    badges: [weeklyBadge(place), irelandBadge(ireland)].filter((b): b is string => !!b),
    toThird: place > 3 && third ? third.xp - input.xp + 1 : 0,
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A week as it is said, from its Monday to its Sunday: "14 – 20 Dec", or "28 Dec – 3 Jan" across two months. */
export function weekSpan(week: string): string {
  const [y, m, d] = week.split("-").map(Number);
  const from = new Date(y, m - 1, d);
  const to = new Date(y, m - 1, d + 6);
  const start = from.getMonth() === to.getMonth() ? `${from.getDate()}` : `${from.getDate()} ${MONTHS[from.getMonth()]}`;
  return `${start} – ${to.getDate()} ${MONTHS[to.getMonth()]}`;
}

/** The county a new roamer plays for until they pick their own. */
export const HOME_COUNTY = "Wexford";

/** A county is ranked on the county board only once this many of its players have been active in the week. */
export const COUNTY_MIN_PLAYERS = 3;

/** This week's sample tally for each county, before you are counted: active players, their XP together, and the top scorer. */
export const COUNTY_WEEK: Record<string, { players: number; xp: number; captain: string }> = {
  Antrim: { players: 58, xp: 44660, captain: "Seán D." },
  Armagh: { players: 21, xp: 15540, captain: "Caoimhe M." },
  Carlow: { players: 9, xp: 9270, captain: "Fionn B." },
  Cavan: { players: 14, xp: 10360, captain: "Gráinne S." },
  Clare: { players: 33, xp: 28050, captain: "Darragh N." },
  Cork: { players: 142, xp: 113600, captain: "Máire Ó." },
  Derry: { players: 37, xp: 26640, captain: "Oisín McL." },
  Donegal: { players: 46, xp: 43240, captain: "Tadhg F." },
  Down: { players: 44, xp: 31240, captain: "Ciara R." },
  Dublin: { players: 318, xp: 219420, captain: "Conor H." },
  Fermanagh: { players: 6, xp: 5580, captain: "Éabha M." },
  Galway: { players: 88, xp: 77440, captain: "Cian Ó." },
  Kerry: { players: 61, xp: 61610, captain: "Aoife M." },
  Kildare: { players: 52, xp: 35880, captain: "Saoirse L." },
  Kilkenny: { players: 27, xp: 23490, captain: "Eoin W." },
  Laois: { players: 12, xp: 8400, captain: "Ruairí D." },
  Leitrim: { players: 4, xp: 4460, captain: "Sorcha G." },
  Limerick: { players: 64, xp: 49280, captain: "Cathal Ó." },
  Longford: { players: 2, xp: 2380, captain: "Aisling F." },
  Louth: { players: 31, xp: 21390, captain: "Dónal K." },
  Mayo: { players: 43, xp: 39990, captain: "Órla K." },
  Meath: { players: 49, xp: 34790, captain: "Róisín D." },
  Monaghan: { players: 1, xp: 1310, captain: "Peadar McK." },
  Offaly: { players: 13, xp: 9880, captain: "Clodagh E." },
  Roscommon: { players: 11, xp: 9020, captain: "Diarmuid B." },
  Sligo: { players: 18, xp: 16020, captain: "Bláthnaid C." },
  Tipperary: { players: 39, xp: 30810, captain: "Tomás R." },
  Tyrone: { players: 29, xp: 21170, captain: "Niall Q." },
  Waterford: { players: 34, xp: 27540, captain: "Muireann P." },
  Westmeath: { players: 16, xp: 11520, captain: "Killian T." },
  Wexford: { players: 37, xp: 30340, captain: "Sinéad R." },
  Wicklow: { players: 36, xp: 30960, captain: "Niamh B." },
};

export type CountyRow = {
  county: string;
  province: Province;
  players: number;
  xp: number;
  /** XP per active player, rounded: what the board is ranked by. */
  average: number;
  /** Place on the board; null while the county has too few players to be ranked. */
  rank: number | null;
  captain: string;
  home: boolean;
};

/**
 * The weekly county board. Counties are ranked by average XP per active player, not by total, so a small county
 * can beat a big one; a county with fewer than `COUNTY_MIN_PLAYERS` is listed last, unranked. You count as one
 * player for your home county, and your XP goes into its total.
 */
export function countyBoard(
  home: string,
  myXp: number,
  week: Record<string, { players: number; xp: number; captain: string }> = COUNTY_WEEK,
): CountyRow[] {
  const rows = COUNTIES.map((c) => {
    const tally = week[c.name] ?? { players: 0, xp: 0, captain: "" };
    const mine = c.name === home;
    const players = tally.players + (mine ? 1 : 0);
    const xp = tally.xp + (mine ? myXp : 0);
    return { county: c.name, province: c.province, players, xp, exact: players ? xp / players : 0, captain: tally.captain, home: mine };
  });
  const ranked = rows
    .filter((r) => r.players >= COUNTY_MIN_PLAYERS)
    .sort((a, b) => b.exact - a.exact || a.county.localeCompare(b.county));
  const waiting = rows
    .filter((r) => r.players < COUNTY_MIN_PLAYERS)
    .sort((a, b) => b.players - a.players || a.county.localeCompare(b.county));
  return [...ranked, ...waiting].map(({ exact, ...r }, i) => ({ ...r, average: Math.round(exact), rank: i < ranked.length ? i + 1 : null }));
}

/** A place as it is said: 1st, 2nd, 3rd, 4th, 11th, 22nd. */
export function ordinal(n: number): string {
  const tens = n % 100;
  const end = tens >= 11 && tens <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${end}`;
}

/** How many items a profile section shows before "Show all" is pressed. */
export const PREVIEW_SIZE = { badges: 3, stamps: 6, places: 4, answers: 3, standings: 5 } as const;

/**
 * What a section shows: its first few items, or every one once "Show all" has been pressed.
 * An item `keep` picks out (your own row on a board) stays in view, in its place, even past the first few.
 */
export function preview<T>(
  items: readonly T[],
  size: number,
  all: boolean,
  keep?: (item: T) => boolean,
): { items: T[]; hidden: number } {
  const shown = all ? [...items] : items.filter((item, i) => i < size || !!keep?.(item));
  return { items: shown, hidden: items.length - shown.length };
}

/** The XP each level takes. */
export const LEVEL_XP = 200;

/** A level every 200 XP: 1,240 XP is level 7. */
export function levelFor(xp: number): number {
  return Math.floor(Math.max(0, xp) / LEVEL_XP) + 1;
}

/** How far through the current level: the XP earned in it, what the level takes, and what is left to the next one. */
export function levelProgress(xp: number): { level: number; next: number; into: number; span: number; left: number; percent: number } {
  const level = levelFor(xp);
  const into = Math.max(0, xp) - (level - 1) * LEVEL_XP;
  return { level, next: level + 1, into, span: LEVEL_XP, left: LEVEL_XP - into, percent: Math.round((into / LEVEL_XP) * 100) };
}

export type Badge = {
  id: string;
  name: string;
  sub: string;
  glyph: "lighthouse" | "seanchai" | "boat" | "crown" | "harp" | "shamrock" | "allIreland" | "spark";
  /** A symbol drawn instead of the glyph, for badges with no mark of their own. */
  icon?: string;
  gold?: boolean;
  /** Enamel other than the usual green, for a badge of the sea, song or language. */
  enamel?: "blue";
  /** The medal a weekly leaderboard badge is struck in. */
  metal?: Medal;
  /** What to do to earn it, as an instruction. */
  how: string;
  /** What its holder did, for someone who already has it. */
  earned: string;
  /** A line on the name or the idea behind it. */
  about: string;
  /** Bonus XP paid when it is earned. */
  xp?: number;
  /** The place whose challenge earns it. */
  placeId?: string;
  /** A fixed progress line shown while it is not yet earned; counted badges use `badgeProgress` instead. */
  progress?: string;
};

/** The pin a badge is made as: weekly medals in their metal, gold badges in gorse yellow, the rest green or blue enamel. */
export function pinFinish(b: Pick<Badge, "gold" | "metal" | "enamel">): Medal | "gorse" | "blue" | "green" {
  if (b.metal) return b.metal;
  if (b.gold) return "gorse";
  return b.enamel ?? "green";
}

export const BADGES: Badge[] = [
  {
    id: "first-steps",
    name: "First Steps",
    sub: "Welcome tour",
    glyph: "shamrock",
    how: "Take Bua's welcome tour: pick your home county, choose your handle and find your county on the map.",
    earned: "Finished Bua's welcome tour and found home on the map.",
    about: "Every roam starts somewhere, and the best place to start is home.",
    xp: 50,
  },
  {
    id: "beacon-keeper",
    name: "Beacon Keeper",
    sub: "Hook Head",
    glyph: "lighthouse",
    gold: true,
    how: "Stamp your first coastal lighthouse: check in at Hook Head Lighthouse in Co. Wexford with a photo from the headland path.",
    earned: "Checked in at Hook Head Lighthouse in Co. Wexford, the first coastal lighthouse stamped.",
    about: "Hook Head has guided ships into Waterford Harbour for over 800 years, one of the oldest working lighthouses in the world.",
    xp: 250,
    placeId: "hook-head",
  },
  {
    id: "seanchai",
    name: "Seanchaí",
    sub: "Daily Trivia",
    glyph: "seanchai",
    how: "Finish a round of the daily trivia, Tráth na gCeist.",
    earned: "Finished a first round of the daily trivia, Tráth na gCeist.",
    about: "A seanchaí is a traditional storyteller, the keeper of a parish's history and lore.",
  },
  {
    id: "atlantic-roamer",
    name: "Atlantic Roamer",
    sub: "Cósta Thiar",
    glyph: "boat",
    enamel: "blue",
    how: "Stamp three counties along the west coast.",
    earned: "Stamped three counties along the west coast.",
    about: "Cósta Thiar means the west coast, where the land meets the open Atlantic from Donegal down to Kerry.",
  },
  {
    id: "high-king",
    name: "High King",
    sub: "6 out of 6",
    glyph: "crown",
    gold: true,
    how: "Answer all 6 questions correctly in one daily trivia.",
    earned: "Answered all 6 questions correctly in one daily trivia.",
    about: "The Ard Rí, the High King of Ireland, was said to rule from the Hill of Tara.",
    progress: "6 / 6 needed",
  },
  {
    id: "swift-puffin",
    name: "Swift Puffin",
    sub: "Tapaidh",
    glyph: "spark",
    gold: true,
    how: "Earn the speed bonus on three questions in one daily trivia by answering with 10 or more seconds left.",
    earned: "Earned the speed bonus on three questions in one daily trivia, each answered with 10 or more seconds left.",
    about: "Tapaidh is the Irish for quick. Puffins beat their wings up to 400 times a minute.",
  },
  {
    id: "trad-heart",
    name: "Trad Heart",
    sub: "Ceol & Lore",
    glyph: "harp",
    enamel: "blue",
    how: "Complete three lore challenges on the map.",
    earned: "Completed three lore challenges on the map.",
    about: "Ceol is the Irish for music. The harp has been a symbol of Ireland since the Middle Ages.",
  },
  {
    id: "four-provinces",
    name: "Four Provinces",
    sub: "Ceithre Chúige",
    glyph: "allIreland",
    how: "Stamp at least one county in each of Leinster, Munster, Connacht and Ulster.",
    earned: "Stamped at least one county in each of Leinster, Munster, Connacht and Ulster.",
    about: "Ceithre Chúige means the four provinces. Cúige comes from the word for a fifth, from when Ireland had five.",
  },
  {
    id: "weekly-gold",
    name: "Weekly Gold",
    sub: "1st of the week",
    glyph: "crown",
    metal: "gold",
    how: "Finish a week in first place on your friends leaderboard.",
    earned: "Finished a week in first place on the friends leaderboard.",
    about: "The leaderboard starts again every Monday. The top three each week get a badge: gold, silver and bronze.",
  },
  {
    id: "weekly-silver",
    name: "Weekly Silver",
    sub: "2nd of the week",
    glyph: "crown",
    metal: "silver",
    how: "Finish a week in second place on your friends leaderboard.",
    earned: "Finished a week in second place on the friends leaderboard.",
    about: "The leaderboard starts again every Monday. The top three each week get a badge: gold, silver and bronze.",
  },
  {
    id: "weekly-bronze",
    name: "Weekly Bronze",
    sub: "3rd of the week",
    glyph: "crown",
    metal: "bronze",
    how: "Finish a week in third place on your friends leaderboard.",
    earned: "Finished a week in third place on the friends leaderboard.",
    about: "The leaderboard starts again every Monday. The top three each week get a badge: gold, silver and bronze.",
  },
  {
    id: "ireland-gold",
    name: "All-Ireland Gold",
    sub: "1st in Ireland",
    glyph: "crown",
    icon: "emoji_events",
    metal: "gold",
    how: "Finish a week in first place on the All-Ireland leaderboard.",
    earned: "Finished a week in first place on the All-Ireland leaderboard.",
    about: "The All-Ireland board ranks every roamer on the island and starts again every Monday. Its top three each get a trophy badge of their own.",
  },
  {
    id: "ireland-silver",
    name: "All-Ireland Silver",
    sub: "2nd in Ireland",
    glyph: "crown",
    icon: "emoji_events",
    metal: "silver",
    how: "Finish a week in second place on the All-Ireland leaderboard.",
    earned: "Finished a week in second place on the All-Ireland leaderboard.",
    about: "The All-Ireland board ranks every roamer on the island and starts again every Monday. Its top three each get a trophy badge of their own.",
  },
  {
    id: "ireland-bronze",
    name: "All-Ireland Bronze",
    sub: "3rd in Ireland",
    glyph: "crown",
    icon: "emoji_events",
    metal: "bronze",
    how: "Finish a week in third place on the All-Ireland leaderboard.",
    earned: "Finished a week in third place on the All-Ireland leaderboard.",
    about: "The All-Ireland board ranks every roamer on the island and starts again every Monday. Its top three each get a trophy badge of their own.",
  },
  {
    id: "all-ireland",
    name: "All-Ireland",
    sub: "32 counties",
    glyph: "allIreland",
    how: "Stamp all 32 counties in your passport.",
    earned: "Stamped all 32 counties.",
    about: "Every county on the island, from Antrim to Wexford.",
  },
  {
    id: "scholar",
    name: "Scholar",
    sub: "3 days running",
    glyph: "spark",
    icon: "menu_book",
    how: "Play the daily trivia three days in a row.",
    earned: "Played the daily trivia three days in a row.",
    about: "Early Ireland was known as the land of saints and scholars for its monastic schools.",
  },
  {
    id: "gaeilgeoir",
    name: "Gaeilgeoir",
    sub: "5 Irish words",
    glyph: "spark",
    enamel: "blue",
    icon: "translate",
    how: "Collect five Irish Words of the Day from the home screen.",
    earned: "Collected five Irish Words of the Day.",
    about: "A Gaeilgeoir is an Irish speaker, or someone keen on the language.",
  },
  {
    id: "celtic-sage",
    name: "Celtic Sage",
    sub: "50 right answers",
    glyph: "spark",
    icon: "auto_awesome",
    how: "Answer 50 trivia questions correctly.",
    earned: "Answered 50 trivia questions correctly.",
    about: "The wise ones of early Ireland, the filí, trained for years to carry law, poetry and history in memory.",
  },
];

export function badge(id: string): Badge | undefined {
  return BADGES.find((b) => b.id === id);
}

/** Where a badge not yet earned is worked towards: its own place, the daily quiz, the weekly leaderboard or the map. */
export type BadgeStep = "place" | "quiz" | "leaderboard" | "map" | "tour" | "word";

const QUIZ_BADGES = ["seanchai", "high-king", "swift-puffin", "scholar", "celtic-sage"];

export function badgeStep(b: Pick<Badge, "id" | "placeId" | "metal">): BadgeStep {
  if (b.id === TOUR_BADGE) return "tour";
  if (b.placeId) return "place";
  if (QUIZ_BADGES.includes(b.id)) return "quiz";
  if (b.id === "gaeilgeoir") return "word";
  if (b.metal) return "leaderboard";
  return "map";
}

/** Whether you hold a badge: All-Ireland comes from the passport itself, the rest from the badges you were given. */
export function hasBadge(id: string, badges: string[], stampedCount: number): boolean {
  return id === "all-ireland" ? stampedCount >= TOTAL_COUNTIES : badges.includes(id);
}

/** The badge the welcome tour gives. */
export const TOUR_BADGE = "first-steps";
/** Where a stamp from the welcome tour says it was earned; it reads on after "Stamped at". */
export const TOUR_WHERE = "home, on Bua's welcome tour";

export type TourReward = { county: string; newStamp: boolean; newBadge: boolean; xp: number };

/**
 * What finishing the welcome tour earns: your home county's stamp when the passport doesn't have it yet, and the
 * First Steps badge with its bonus XP. Each is given once, however often the tour is taken.
 */
export function tourRewards(home: string, stamped: string[], badges: string[]): TourReward {
  const newBadge = !badges.includes(TOUR_BADGE);
  return { county: home, newStamp: !!county(home) && !stamped.includes(home), newBadge, xp: newBadge ? (badge(TOUR_BADGE)?.xp ?? 0) : 0 };
}

/** Where you earned a county stamp: the place you checked in at, or the spot recorded for a stamp you started with. */
export function stampWhere(c: County, stamped: string[], stampedAt: Record<string, string>): string | undefined {
  if (!stamped.includes(c.name)) return undefined;
  return stampedAt[c.name] ?? (c.note.startsWith("Stamped at ") ? c.note.slice("Stamped at ".length) : undefined);
}

/** The challenges on the map in a county; bonus spots have no challenge, so they earn no stamp. */
export function countyPlaces(name: string): Place[] {
  return PLACES.filter((p) => p.county === name && !p.bonus);
}

/** Every county except the ones named, for roamers who have stamped most of the island. */
function allBut(...names: string[]): string[] {
  return COUNTIES.map((x) => x.name).filter((n) => !names.includes(n));
}

/**
 * What another roamer's profile shows beyond the leaderboard row: their badges, the questions they missed today,
 * the counties they have stamped (as many as their leaderboard row counts) and the places in those counties they skipped.
 */
const ROAMERS: Record<string, { badges: string[]; missed: number[]; stamped: string[]; skipped: string[] }> = {
  aoife: {
    badges: ["atlantic-roamer", "seanchai", "beacon-keeper", "weekly-silver"],
    missed: [4],
    stamped: ["Kerry", "Cork", "Clare", "Galway", "Limerick", "Dublin", "Wicklow", "Wexford", "Mayo", "Tipperary", "Waterford", "Kilkenny"],
    skipped: ["curracloe", "sheep", "whale", "dolmen"],
  },
  cian: {
    badges: ["atlantic-roamer", "trad-heart"],
    missed: [2, 5],
    stamped: ["Galway", "Mayo", "Clare", "Dublin", "Sligo", "Roscommon", "Kerry", "Donegal"],
    skipped: ["carrauntoohil", "whale", "dolmen"],
  },
  niamh: {
    badges: ["seanchai", "swift-puffin"],
    missed: [3],
    stamped: ["Wicklow", "Dublin", "Wexford", "Kildare", "Kilkenny", "Meath", "Sligo"],
    skipped: ["hook-head"],
  },
  sean: {
    badges: ["beacon-keeper"],
    missed: [1, 4, 5],
    stamped: ["Antrim", "Down", "Derry", "Dublin", "Wexford", "Donegal"],
    skipped: ["curracloe"],
  },
  padraig: {
    badges: ["trad-heart"],
    missed: [0, 5],
    stamped: ["Cork", "Waterford", "Limerick", "Tipperary", "Kerry"],
    skipped: ["carrauntoohil"],
  },
  orla: {
    badges: ["atlantic-roamer", "seanchai"],
    missed: [1],
    stamped: ["Mayo", "Galway", "Sligo", "Clare", "Dublin", "Roscommon", "Donegal"],
    skipped: ["whale"],
  },
  eoin: {
    badges: ["seanchai"],
    missed: [0, 3],
    stamped: ["Kilkenny", "Carlow", "Wexford", "Waterford", "Dublin", "Tipperary"],
    skipped: ["curracloe"],
  },
  roisin: { badges: ["trad-heart"], missed: [2, 4, 5], stamped: ["Meath", "Dublin", "Louth", "Wicklow"], skipped: [] },
  darragh: { badges: ["seanchai"], missed: [0, 2, 5], stamped: ["Clare", "Galway", "Limerick"], skipped: [] },
  maire: {
    badges: ["high-king", "four-provinces", "seanchai", "weekly-gold", "atlantic-roamer"],
    missed: [],
    stamped: allBut("Tyrone", "Fermanagh", "Monaghan", "Cavan", "Armagh", "Longford", "Leitrim", "Laois"),
    skipped: [],
  },
  tadhg: {
    badges: ["four-provinces", "atlantic-roamer", "swift-puffin"],
    missed: [4],
    stamped: allBut("Wexford", "Carlow", "Kilkenny", "Laois", "Offaly", "Longford", "Westmeath", "Louth", "Waterford", "Tipperary", "Limerick"),
    skipped: ["dolmen", "sheep"],
  },
  saoirse: {
    badges: ["high-king", "seanchai", "swift-puffin"],
    missed: [],
    stamped: ["Dublin", "Wicklow", "Meath", "Kildare", "Louth", "Wexford", "Kilkenny", "Galway", "Cork", "Kerry"],
    skipped: ["curracloe", "carrauntoohil"],
  },
  grainne: {
    badges: ["atlantic-roamer", "seanchai", "trad-heart"],
    missed: [3],
    stamped: ["Mayo", "Galway", "Sligo", "Clare", "Roscommon", "Donegal", "Dublin", "Kerry", "Leitrim"],
    skipped: ["carrauntoohil", "whale"],
  },
  brendan: {
    badges: ["atlantic-roamer", "trad-heart"],
    missed: [2, 5],
    stamped: ["Kerry", "Cork", "Limerick", "Clare", "Galway", "Tipperary", "Dublin", "Mayo"],
    skipped: ["dolmen"],
  },
  emer: { badges: ["seanchai", "swift-puffin"], missed: [4], stamped: ["Armagh", "Down", "Antrim", "Louth", "Dublin"], skipped: [] },
  clodagh: {
    badges: ["trad-heart"],
    missed: [1, 3],
    stamped: ["Tipperary", "Limerick", "Cork", "Kilkenny", "Waterford", "Clare"],
    skipped: ["dolmen"],
  },
  conor: { badges: ["atlantic-roamer"], missed: [1, 4], stamped: ["Donegal", "Derry", "Tyrone", "Sligo", "Antrim"], skipped: ["whale"] },
  fionn: { badges: ["seanchai"], missed: [0, 2, 5], stamped: ["Fermanagh", "Cavan", "Donegal", "Antrim"], skipped: [] },
  "aoife-cork": { badges: ["trad-heart"], missed: [1, 3], stamped: ["Cork", "Kerry", "Waterford", "Limerick"], skipped: ["carrauntoohil"] },
  oisin: { badges: ["beacon-keeper"], missed: [0, 2, 3, 5], stamped: ["Waterford", "Wexford", "Cork"], skipped: ["curracloe"] },
};

/** The counties a roamer has stamped, in the order they collected them. */
export function friendStamps(id: string): County[] {
  return (ROAMERS[id]?.stamped ?? []).map((n) => county(n)).filter((x): x is County => Boolean(x));
}

/** The places a roamer has visited; a place only counts in a county they have stamped. */
export function friendPlaces(id: string): Place[] {
  const r = ROAMERS[id];
  if (!r) return [];
  return PLACES.filter((p) => r.stamped.includes(p.county) && !r.skipped.includes(p.id));
}

/** Anyone who plays, by id: a friend, an All-Ireland leader or someone you can find and add. */
export function roamer(id: string): Friend | undefined {
  return PEOPLE.find((f) => f.id === id);
}

/** The score and day streak written on a roamer's leaderboard row ("5/6 · 6d"). */
export function friendQuiz(f: Friend): { score: number; total: number; streak: number } {
  const [, score, total, streak] = /^(\d+)\/(\d+) · (\d+)d$/.exec(f.quiz) ?? [];
  return { score: Number(score ?? 0), total: Number(total ?? QUIZ_LENGTH), streak: Number(streak ?? 0) };
}

export function friendBadges(id: string): Badge[] {
  const ids = ROAMERS[id]?.badges ?? [];
  return BADGES.filter((b) => ids.includes(b.id));
}

export type FriendAnswer = { question: Question; choice: number; correct: boolean };

/** Where a roamer earned a county stamp: a place they visited there, a challenge before a bonus spot. */
export function friendStampWhere(id: string, countyName: string): string | undefined {
  const there = friendPlaces(id).filter((p) => p.county === countyName);
  return (there.find((p) => !p.bonus) ?? there[0])?.title;
}

/** The option a roamer picked for each of today's questions; a missed one is always a wrong option. */
export function friendAnswers(id: string, questions: Question[]): FriendAnswer[] {
  const missed = ROAMERS[id]?.missed ?? [];
  return questions.map((question, i) => {
    const correct = !missed.includes(i);
    const wrong = (question.answer + 1 + (i % (question.options.length - 1))) % question.options.length;
    return { question, choice: correct ? question.answer : wrong, correct };
  });
}

/** Other people's answers stay hidden until you have played today's trivia, so they can't give the answers away. */
export function canSeeAnswers(quizPlayed: boolean): boolean {
  return quizPlayed;
}

export type FeedKind = "stamp" | "badge" | "quiz";
export type FeedItem = {
  id: string;
  friend: Friend;
  kind: FeedKind;
  text: string;
  detail: string;
  minutesAgo: number;
  /** The screen that shows the activity itself: the friend's stamp, their badge, or their trivia answers. */
  href: string;
  /** What opening it shows, for the row's spoken label. */
  opens: string;
};

/** What friends get up to through a day: who, what, and the hour it happens (14.5 is half past two). */
const FRIEND_DAY: { friend: string; kind: FeedKind; subject?: string; hour: number }[] = [
  { friend: "aoife", kind: "quiz", hour: 8.25 },
  { friend: "niamh", kind: "stamp", subject: "Sligo", hour: 9.5 },
  { friend: "cian", kind: "badge", subject: "trad-heart", hour: 11 },
  { friend: "sean", kind: "quiz", hour: 12.5 },
  { friend: "padraig", kind: "stamp", subject: "Kerry", hour: 14 },
  { friend: "aoife", kind: "badge", subject: "beacon-keeper", hour: 16 },
  { friend: "cian", kind: "quiz", hour: 17.5 },
  { friend: "niamh", kind: "badge", subject: "swift-puffin", hour: 19 },
  { friend: "sean", kind: "stamp", subject: "Donegal", hour: 20.5 },
  { friend: "padraig", kind: "quiz", hour: 21.5 },
  // People you can add; their news joins the feed once they are your friends.
  { friend: "saoirse", kind: "quiz", hour: 7.75 },
  { friend: "grainne", kind: "stamp", subject: "Leitrim", hour: 10.25 },
  { friend: "brendan", kind: "quiz", hour: 13.25 },
  { friend: "emer", kind: "badge", subject: "swift-puffin", hour: 15 },
  { friend: "maire", kind: "quiz", hour: 18.25 },
  { friend: "tadhg", kind: "badge", subject: "four-provinces", hour: 20 },
];

/**
 * The newest things friends have done, newest first. Something scheduled for later today has not happened yet,
 * so it shows as yesterday's until its hour comes round. Quiz items carry the score only, never the answers.
 */
export function friendFeed(now: Date, limit = 4, english = false, friends: readonly string[] = START_FRIENDS): FeedItem[] {
  const hourNow = now.getHours() + now.getMinutes() / 60;
  return FRIEND_DAY.flatMap((e, i) => {
    const friend = friends.includes(e.friend) ? roamer(e.friend) : undefined;
    if (!friend) return [];
    const hoursAgo = e.hour <= hourNow ? hourNow - e.hour : hourNow + 24 - e.hour;
    const who = friend.name.split(" ")[0];
    let text: string;
    let detail: string;
    let href: string;
    let opens: string;
    if (e.kind === "quiz") {
      const q = friendQuiz(friend);
      text = `${who} scored ${q.score}/${q.total} in the daily trivia`;
      detail = `${q.streak} day streak`;
      href = `/friend/${friend.id}?show=trivia`;
      opens = `See ${who}'s trivia answers`;
    } else if (e.kind === "stamp") {
      text = `${who} stamped Co. ${e.subject}`;
      detail = (english ? undefined : county(e.subject ?? "")?.irish) ?? "County stamp";
      href = `/stamp/${e.subject}?who=${friend.id}`;
      opens = `See ${who}'s stamp`;
    } else {
      const badge = BADGES.find((b) => b.id === e.subject);
      text = `${who} earned the ${badge?.name ?? "new"} badge`;
      detail = badge?.sub ?? "Badge";
      href = `/badge/${e.subject}?who=${friend.id}`;
      opens = `See how ${who} earned it`;
    }
    return [{ id: `${e.friend}-${e.kind}-${i}`, friend, kind: e.kind, text, detail, minutesAgo: Math.round(hoursAgo * 60), href, opens }];
  })
    .sort((a, b) => a.minutesAgo - b.minutesAgo)
    .slice(0, limit);
}

/** Everything friends have done today, newest first: only what has happened since midnight. */
export function friendsToday(now: Date, english = false, friends: readonly string[] = START_FRIENDS): FeedItem[] {
  const sinceMidnight = now.getHours() * 60 + now.getMinutes();
  return friendFeed(now, FRIEND_DAY.length, english, friends).filter((i) => i.minutesAgo <= sinceMidnight);
}

/** How long ago, in the feed's short form: "Just now", "12 min ago", "3 h ago". */
export function timeAgo(minutes: number): string {
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.floor(minutes / 60)} h ago`;
}

export const MEMORIES = [
  {
    era: "Dec 21",
    title: "Newgrange Winter Solstice",
    body: "Each December, low winter dawn light threads the 5,000-year-old passage tomb at Brú na Bóinne — older than Stonehenge and the Pyramids.",
    county: "Co. Meath",
  },
  {
    era: "1907",
    title: "Marconi’s Clifden Wireless",
    body: "From the Connemara bogland, Guglielmo Marconi sent the first commercial transatlantic radio messages across the Atlantic to Nova Scotia.",
    county: "Co. Galway",
  },
  {
    era: "1950s",
    title: "The Old Wexford Herring Fleet",
    body: "Lantern-lit wooden yawls would slip past Hook Head at dusk, guided home by the great black-and-white tower on the headland.",
    county: "Co. Wexford",
  },
];

export const PROVERBS = [
  { ga: "“Is fearr an tsláinte ná na táinte”", en: "Health is better than wealth." },
  { ga: "“Tús maith leath na hoibre”", en: "A good start is half the work." },
  { ga: "“Ní neart go cur le chéile”", en: "There is no strength without unity." },
  { ga: "“An té a bhíonn ag siúl, bíonn scéalta aige”", en: "The one who walks has stories to tell." },
];

export const TRAIL_FOCUS = ["Coastal Beacons", "Ancient Stones", "Gaeilge & Lore", "Wild Atlantic"];
export const OUTDOOR_INTERESTS = ["Coastal trails", "Castles & heritage", "Hidden gems", "Town walks"];

/** Whether you have finished with a place on the map: its challenge is checked in, or its bonus XP is claimed. */
export function placeDone(id: string, completed: string[], claimed: string[]): boolean {
  return completed.includes(id) || claimed.includes(id);
}

/** The places still to do, for the map's "Hide completed" filter. */
export function placesToDo(places: Place[], completed: string[], claimed: string[]): Place[] {
  return places.filter((p) => !placeDone(p.id, completed, claimed));
}

// Text that carries Irish, with what it says when the app is set to English only.
const PLAIN: Record<string, string> = {
  "Cósta Thiar": "West coast",
  "Ceithre Chúige": "All four provinces",
  "Cósta Thiar means the west coast, where the land meets the open Atlantic from Donegal down to Kerry.":
    "The west coast is where the land meets the open Atlantic, from Donegal down to Kerry.",
  "Ceithre Chúige means the four provinces. Cúige comes from the word for a fifth, from when Ireland had five.":
    "Ireland has four provinces today: Leinster, Munster, Connacht and Ulster. Long ago there were five.",
  "Is maith an scéalaí an aimsir. Time is a good storyteller.": "Time is a good storyteller.",
  "Small roads lead to the big memories. Follow the bóithrín.": "Small roads lead to the big memories. Follow the little road.",
  "Tráth na gCeist nudge at 18:00": "Quiz nudge at 18:00",
};

/**
 * A line of the app's own text as it reads with "English only" switched on: the Irish in it is swapped for English
 * or left out. Names of people, places and badges are names in either language, so they stay.
 */
export function inEnglish(text: string): string {
  return (PLAIN[text] ?? text).replace(", Tráth na gCeist", "");
}

/** What Bua calls out on his loading screen, while he flies you to the next screen. */
export const FINN_ON_THE_WING = [
  "Hold on to your hat.",
  "Wings out. Nearly there.",
  "Mind the gulls.",
  "Just over this headland.",
  "Tailwind today. Lovely.",
  "I know a shortcut.",
  "Follow the beak.",
  "Sea air does you good.",
];

/** Bua's line for the nth loading screen, each in turn. */
export function finnOnTheWing(n: number): string {
  return FINN_ON_THE_WING[((n % FINN_ON_THE_WING.length) + FINN_ON_THE_WING.length) % FINN_ON_THE_WING.length];
}

/** Bua's lines for an ordinary day, one a day in turn. */
export const FINN_QUIPS = [
  "The road is better walked than talked about.",
  "Pack a rain jacket. Then pack it again in the afternoon.",
  "The best view in any county is ten minutes past where the car park ends.",
  "Ask a local for directions and you'll get a story as well. Take both.",
  "A flask of tea turns any stone wall into a café.",
  "There are 32 counties and no wrong order to visit them.",
  "The Atlantic side for sunsets, the Irish Sea side for sunrises. I checked.",
  "Is maith an scéalaí an aimsir. Time is a good storyteller.",
  "Small roads lead to the big memories. Follow the bóithrín.",
  "If the sheep are on the road, the sheep have right of way.",
  "Read the plaque. Somebody went to a lot of trouble over that plaque.",
  "A west wind is good for flying and bad for hats.",
];

/** What Bua says when you tap him, in turn. */
export const FINN_REMARKS = [
  "Puffins fly at 80 km an hour. I prefer the scenic route.",
  "Baby puffins are called pufflings. Yes, really.",
  "I can carry ten sand eels in my beak. Bring a bigger lunch than you think.",
  "We nest in burrows on the Skelligs and the Saltees. Good views, no stairs.",
  "Mind yourself on the cliff paths. I have wings; you don't.",
  "I spend the winter out at sea. The Atlantic doesn't worry me.",
  "Ar aghaidh linn. On we go!",
];

export type FinnQuip = { text: string; kind: "streak" | "daily" };

/**
 * Bua's line for today on Home. From six in the evening, while today's quiz is still unplayed, he warns that the
 * streak is about to end (or that a freeze will be spent); otherwise he has one line a day, the same all day, drawn in turn from his own lines and
 * two about your trail.
 */
export function finnQuip(
  now: Date,
  you: { streak: number; quizPlayed: boolean; stamps: number; next?: Place; freezes?: number },
): FinnQuip {
  if (!you.quizPlayed && you.streak > 0 && now.getHours() >= 18) {
    return {
      kind: "streak",
      text: you.freezes
        ? `Play before midnight to keep your ${you.streak}-day streak, or a streak freeze will cover today.`
        : `Your ${you.streak}-day streak ends at midnight. ${QUIZ_LENGTH} questions will keep it going.`,
    };
  }
  const lines = [...FINN_QUIPS];
  if (you.next) lines.splice(2, 0, `${you.next.title} is the next stop on your trail. Co. ${you.next.county} is waiting for its stamp.`);
  const left = TOTAL_COUNTIES - you.stamps;
  if (left > 0) lines.splice(6, 0, `${you.stamps} counties stamped, ${left} to go. No rush, they aren't going anywhere.`);
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
  return { kind: "daily", text: lines[day % lines.length] };
}

/** What Bua says on the nth tap; after his last remark he starts again. */
export function finnRemark(tap: number): string {
  return FINN_REMARKS[tap % FINN_REMARKS.length];
}

/** A private leaderboard for a family, club or group of friends, joined with its code or invite link. */
export type Circle = { id: string; name: string; code: string; members: string[]; owner: boolean };

export const CIRCLE_NAME_MAX = 24;
/** How many circles one roamer can be in at once. */
export const CIRCLE_LIMIT = 6;

// Letters and digits that are hard to misread aloud or on a screen: no I, O, 0 or 1.
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** A circle name as it is kept: single spaces, no ends, cut at the limit. */
export function cleanCircleName(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, CIRCLE_NAME_MAX).trim();
}

/** A name needs at least two characters to be kept. */
export function circleNameOk(text: string): boolean {
  return cleanCircleName(text).length >= 2;
}

/** A circle's code: up to four letters of its name, then four characters drawn from the seed (MURP-7K2Q). */
export function circleCode(name: string, seed: number): string {
  const letters = name
    .normalize("NFD")
    .replace(/[^A-Za-z]/g, "")
    .toUpperCase()
    .slice(0, 4)
    .padEnd(2, "X");
  let n = Math.abs(Math.floor(seed)) + 7919;
  let tail = "";
  for (let i = 0; i < 4; i++) {
    n = (n * 1103515245 + 12345) % 2147483648;
    tail += CODE_CHARS[n % CODE_CHARS.length];
  }
  return `${letters}-${tail}`;
}

/** The code inside whatever was typed or pasted: a bare code in any case, or a whole invite link. */
export function readCircleCode(text: string): string | null {
  let raw = text.trim();
  const inLink = /[?&]code=([^&#\s]+)/i.exec(raw);
  if (inLink) raw = inLink[1];
  try {
    raw = decodeURIComponent(raw);
  } catch {
    // A stray % is not a link; the text is read as typed.
  }
  raw = raw.replace(/\s+/g, "").toUpperCase();
  const parts = /^([A-Z]{2,4})-?([A-Z0-9]{4})$/.exec(raw);
  return parts ? `${parts[1]}-${parts[2]}` : null;
}

/** Example circles that can be joined while the app has no accounts. */
export const OPEN_CIRCLES: Circle[] = [
  { id: "wexf-2c6r", name: "Wexford GAA Club", code: "WEXF-2C6R", members: ["eoin", "sean", "niamh", "tadhg", "cian"], owner: false },
  { id: "sund-4h8k", name: "Sunday Hikers", code: "SUND-4H8K", members: ["niamh", "orla", "roisin", "darragh"], owner: false },
  { id: "kerr-9m3t", name: "Kerry Cousins", code: "KERR-9M3T", members: ["aoife", "padraig", "maire"], owner: false },
];

/** A new circle of your own: only you in it until others join with its code. */
export function newCircle(name: string, seed: number): Circle | null {
  if (!circleNameOk(name)) return null;
  const clean = cleanCircleName(name);
  const code = circleCode(clean, seed);
  return { id: code.toLowerCase(), name: clean, code, members: [], owner: true };
}

export type JoinProblem = "unreadable" | "unknown" | "already" | "full";
export type JoinResult = { ok: true; circle: Circle } | { ok: false; problem: JoinProblem; circle?: Circle };

/** Why a join was refused, in the roamer's words. */
export const JOIN_PROBLEMS: Record<JoinProblem, string> = {
  unreadable: "That doesn't look like a circle code. A code looks like WEXF-2C6R.",
  unknown: "No circle has that code. Check it with whoever invited you.",
  already: "You're already in this circle.",
  full: `You can be in ${CIRCLE_LIMIT} circles at once. Leave one to join another.`,
};

/** Works out what joining with a typed code or pasted link would do, without changing anything. */
export function joinCircle(mine: Circle[], text: string, open: Circle[] = OPEN_CIRCLES): JoinResult {
  const code = readCircleCode(text);
  if (!code) return { ok: false, problem: "unreadable" };
  const held = mine.find((c) => c.code === code);
  if (held) return { ok: false, problem: "already", circle: held };
  const found = open.find((c) => c.code === code);
  if (!found) return { ok: false, problem: "unknown" };
  if (mine.length >= CIRCLE_LIMIT) return { ok: false, problem: "full", circle: found };
  return { ok: true, circle: { ...found, owner: false } };
}

export type CircleRow = { id: string; rank: number; initials: string; name: string; county: string; xp: number; tone: Tone; you: boolean };

/**
 * A circle's board: its members and you by XP, 1 being the top; a tie goes to the other member. `weekly` turns the
 * members into this week's figures, to go with your own XP for the week.
 */
export function circleBoard(circle: Circle, you: { xp: number; name?: string; county?: string }, weekly: (people: Friend[]) => Friend[] = (p) => p): CircleRow[] {
  const members = weekly(circle.members.map((id) => roamer(id)).filter((f): f is Friend => Boolean(f)));
  const rows = [
    ...members.map((f) => ({ id: f.id, initials: f.initials, name: f.name, county: f.county, xp: f.xp, tone: f.tone, you: false })),
    {
      id: "you",
      initials: initialsOf(you.name ?? MY_NAME),
      name: `${firstName(you.name ?? MY_NAME)} (You)`,
      county: you.county ?? HOME_COUNTY,
      xp: you.xp,
      tone: "primary" as Tone,
      you: true,
    },
  ];
  return rows.sort((a, b) => b.xp - a.xp || Number(a.you) - Number(b.you)).map((r, i) => ({ ...r, rank: i + 1 }));
}

/** Your place on a circle's board. */
export function circleRank(circle: Circle, you: { xp: number; name?: string; county?: string }, weekly?: (people: Friend[]) => Friend[]): number {
  return circleBoard(circle, you, weekly).find((r) => r.you)?.rank ?? 1;
}

/** The cards you can share as a picture: today's quiz score, your passport, one county stamp, one badge. */
export type ShareKind = "quiz" | "passport" | "stamp" | "badge";

export const SHARE_KINDS: ShareKind[] = ["quiz", "passport", "stamp", "badge"];

/** What you may share: your quiz score and passport always, a stamp or a badge only once it is yours. */
export function shareable(kind: string, id: string, you: { stamped: string[]; badges: string[] }): kind is ShareKind {
  if (kind === "quiz" || kind === "passport") return true;
  if (kind === "stamp") return Boolean(county(id)) && you.stamped.includes(id);
  if (kind === "badge") return Boolean(badge(id)) && hasBadge(id, you.badges, you.stamped.length);
  return false;
}

/** The words that go out beside a share card, and on their own where the picture can't be sent. */
export function shareWords(kind: ShareKind, id: string, you: { stamped: string[]; lastQuiz: QuizRun; streak: number }): string {
  const count = you.stamped.length;
  if (kind === "quiz") {
    const s = summarize(you.lastQuiz);
    return `I scored ${s.score}/${s.total} on today's Bua trivia, ${you.streak} days in a row. Can you beat me?`;
  }
  if (kind === "stamp") return `I stamped Co. ${id} in my Bua passport. ${count}/${TOTAL_COUNTIES} counties so far!`;
  if (kind === "badge") return `I earned the ${badge(id)?.name ?? id} badge on Bua.`;
  return `I've stamped ${count} of Ireland's ${TOTAL_COUNTIES} counties on Bua. How many have you?`;
}
