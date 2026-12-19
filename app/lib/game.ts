// The rules and content of Irish Roam. Pure data and functions: no react-native imports, so `bun test` can run it.

export const QUESTION_SECONDS = 15;
export const TOTAL_COUNTIES = 32;
export const WORD_XP = 15;
export const INVITE_CODE = "ROAM-ÉIRE";

export type Question = { category: string; question: string; options: string[]; answer: number; fact: string };

export const QUESTIONS: Question[] = [
  {
    category: "Ancient Heritage · Co. Meath",
    question: "Which passage tomb in County Meath is older than Stonehenge and the Egyptian pyramids?",
    options: ["Newgrange (Brú na Bóinne)", "Rock of Cashel", "Dún Aonghasa", "Carrowmore"],
    answer: 0,
    fact: "Built around 3200 BC, Newgrange's inner chamber is illuminated by the rising sun on the Winter Solstice.",
  },
  {
    category: "Coastal Beacons · Co. Wexford",
    question: "Hook Head Lighthouse in Co. Wexford holds which remarkable world record?",
    options: ["Tallest granite tower", "Oldest operational lighthouse", "Most western beacon", "First electric foghorn"],
    answer: 1,
    fact: "Monks first lit a warning fire on Hook Peninsula in the 5th century, and the current tower has shone for over 800 years.",
  },
  {
    category: "Gaeilge · Everyday Irish",
    question: "What does the Irish word 'Bóithrín' (boreen) literally mean?",
    options: ["Stone harbour", "Misty valley", "Little country road", "Green hillside"],
    answer: 2,
    fact: "From 'bóthar' (road) plus the diminutive '-ín', boreens are Ireland's narrow, hedge-lined country lanes.",
  },
  {
    category: "Geography · All-Ireland",
    question: "Which river is the longest in Ireland, stretching 360 km from Cavan to Limerick?",
    options: ["River Liffey", "River Boyne", "River Lee", "River Shannon"],
    answer: 3,
    fact: "The Shannon (An tSionainn) flows through 11 counties and forms Lough Ree and Lough Derg along its journey.",
  },
  {
    category: "Wild Atlantic · Co. Kerry",
    question: "Which dramatic island off Kerry's coast housed 6th-century monks in beehive stone huts?",
    options: ["Skellig Michael", "Inis Mór", "Achill Island", "Rathlin Island"],
    answer: 0,
    fact: "Sceilg Mhichíl is a UNESCO World Heritage site rising 218 metres sheer out of the Atlantic Ocean.",
  },
  {
    category: "Mythology · Ulster Cycle",
    question: "In Irish legend, how did Setanta earn the name Cú Chulainn?",
    options: ["Taming a wild stag", "Guarding Culann's forge", "Crossing the Giant's Causeway", "Winning a harp duel"],
    answer: 1,
    fact: "After slaying the smith Culann's fierce guard dog in self-defence, young Setanta offered to guard the house himself.",
  },
  {
    category: "Treasures · Dublin",
    question: "Where is the 9th-century illuminated manuscript known as the Book of Kells kept today?",
    options: ["Dublin Castle", "Christ Church Cathedral", "Trinity College Library", "National Museum"],
    answer: 2,
    fact: "Created by Celtic monks around 800 AD, its pages are displayed in Trinity College Dublin's Old Library.",
  },
  {
    category: "Geology · Co. Antrim",
    question: "Roughly 40,000 interlocking basalt columns form which famous Northern Ireland landmark?",
    options: ["Cliffs of Moher", "Slieve League", "Burren Karst", "Giant's Causeway"],
    answer: 3,
    fact: "Formed by ancient volcanic lava cooling 60 million years ago—or, in folklore, built by giant Finn McCool.",
  },
  {
    category: "Tradition · Co. Galway",
    question: "In a traditional Galway Claddagh ring, what do the hands, heart, and crown represent?",
    options: ["Friendship, love & loyalty", "Sea, land & sky", "Faith, hope & luck", "Past, present & future"],
    answer: 0,
    fact: "Originating in the fishing village of Claddagh in Galway, how you wear the heart signals whether it is taken.",
  },
  {
    category: "Celtic Calendar · Origins",
    question: "Which ancient Irish festival marking the end of harvest inspired modern Halloween?",
    options: ["Bealtaine", "Samhain", "Lughnasadh", "Imbolc"],
    answer: 1,
    fact: "Samhain marked the Celtic New Year on November 1st, when bonfires were lit to welcome the darker half of the year.",
  },
];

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

export type QuizRun = { results: boolean[]; seconds: number[]; xp: number };

/** The run the design shows before the person has played: 8 of 10, questions 4 and 8 missed. */
export const SAMPLE_RUN: QuizRun = {
  results: [true, true, true, false, true, true, true, false, true, true],
  seconds: [4, 6, 5, 11, 5, 7, 6, 9, 5, 6],
  xp: 225,
};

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

/** Where the person starts: nine counties stamped, Wexford still to earn at Hook Head. */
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

export type Tone = "gold" | "primary" | "info" | "mint" | "goldSoft" | "pine";
export type Friend = { id: string; initials: string; name: string; short: string; county: string; stamps: number; quiz: string; xp: number; tone: Tone };

export const FRIENDS: Friend[] = [
  { id: "aoife", initials: "AM", name: "Aoife Murphy", short: "Aoife M.", county: "Kerry", stamps: 12, quiz: "9/10 · 6d", xp: 1480, tone: "gold" },
  { id: "cian", initials: "CÓ", name: "Cian Ó Briain", short: "Cian Ó.", county: "Galway", stamps: 8, quiz: "7/10 · 4d", xp: 1110, tone: "info" },
  { id: "niamh", initials: "NB", name: "Niamh Byrne", short: "Niamh B.", county: "Wicklow", stamps: 7, quiz: "8/10 · 3d", xp: 960, tone: "mint" },
  { id: "sean", initials: "SD", name: "Seán Doyle", short: "Seán D.", county: "Antrim", stamps: 6, quiz: "6/10 · 2d", xp: 840, tone: "goldSoft" },
  { id: "padraig", initials: "PK", name: "Pádraig Kelly", short: "Pádraig K.", county: "Cork", stamps: 5, quiz: "7/10 · 1d", xp: 710, tone: "pine" },
];

export const ALL_IRELAND: Friend[] = [
  { id: "maire", initials: "MÓ", name: "Máire Ó Súilleabháin", short: "Máire Ó.", county: "Cork", stamps: 24, quiz: "10/10 · 14d", xp: 2890, tone: "gold" },
  { id: "tadhg", initials: "TF", name: "Tadhg Flynn", short: "Tadhg F.", county: "Donegal", stamps: 21, quiz: "9/10 · 11d", xp: 2540, tone: "info" },
  { id: "aoife", initials: "AM", name: "Aoife Murphy", short: "Aoife M.", county: "Kerry", stamps: 12, quiz: "9/10 · 6d", xp: 1480, tone: "mint" },
];

/** Place among friends by XP, 1 being the top; a tie goes to the friend. */
export function friendRank(xp: number, others: { xp: number }[] = FRIENDS): number {
  return 1 + others.filter((f) => f.xp >= xp).length;
}

/** A level every 200 XP: 1,240 XP is level 7. */
export function levelFor(xp: number): number {
  return Math.floor(xp / 200) + 1;
}

export type Badge = {
  id: string;
  name: string;
  sub: string;
  glyph: "lighthouse" | "seanchai" | "boat" | "crown" | "harp" | "shamrock" | "allIreland" | "spark";
  gold?: boolean;
};

export const BADGES: Badge[] = [
  { id: "beacon-keeper", name: "Beacon Keeper", sub: "Hook Head", glyph: "lighthouse", gold: true },
  { id: "seanchai", name: "Seanchaí", sub: "Daily Trivia", glyph: "seanchai" },
  { id: "atlantic-roamer", name: "Atlantic Roamer", sub: "Cósta Thiar", glyph: "boat" },
  { id: "high-king", name: "High King", sub: "10 out of 10", glyph: "crown", gold: true },
  { id: "swift-puffin", name: "Swift Puffin", sub: "Tapaidh", glyph: "spark", gold: true },
  { id: "trad-heart", name: "Trad Heart", sub: "Ceol & Lore", glyph: "harp" },
  { id: "four-provinces", name: "Four Provinces", sub: "Ceithre Chúige", glyph: "allIreland" },
  { id: "shamrock-seal", name: "Shamrock Seal", sub: "League top 3", glyph: "shamrock" },
];

/** What another roamer's profile shows beyond the league row: their badges and the questions they missed today. */
const ROAMERS: Record<string, { badges: string[]; missed: number[] }> = {
  aoife: { badges: ["atlantic-roamer", "seanchai", "beacon-keeper", "shamrock-seal"], missed: [6] },
  cian: { badges: ["atlantic-roamer", "trad-heart"], missed: [2, 5, 9] },
  niamh: { badges: ["seanchai", "swift-puffin"], missed: [3, 8] },
  sean: { badges: ["beacon-keeper"], missed: [1, 4, 6, 9] },
  padraig: { badges: ["trad-heart"], missed: [0, 5, 7] },
  maire: { badges: ["high-king", "four-provinces", "seanchai", "shamrock-seal", "atlantic-roamer"], missed: [] },
  tadhg: { badges: ["four-provinces", "atlantic-roamer", "swift-puffin"], missed: [4] },
};

/** Anyone on the friends or All-Ireland board, by id. */
export function roamer(id: string): Friend | undefined {
  return FRIENDS.find((f) => f.id === id) ?? ALL_IRELAND.find((f) => f.id === id);
}

/** The score and day streak written on a roamer's league row ("9/10 · 6d"). */
export function friendQuiz(f: Friend): { score: number; total: number; streak: number } {
  const [, score, total, streak] = /^(\d+)\/(\d+) · (\d+)d$/.exec(f.quiz) ?? [];
  return { score: Number(score ?? 0), total: Number(total ?? QUESTIONS.length), streak: Number(streak ?? 0) };
}

export function friendBadges(id: string): Badge[] {
  const ids = ROAMERS[id]?.badges ?? [];
  return BADGES.filter((b) => ids.includes(b.id));
}

export type FriendAnswer = { question: Question; choice: number; correct: boolean };

/** The option a roamer picked for each of today's questions; a missed one is always a wrong option. */
export function friendAnswers(id: string): FriendAnswer[] {
  const missed = ROAMERS[id]?.missed ?? [];
  return QUESTIONS.map((question, i) => {
    const correct = !missed.includes(i);
    const wrong = (question.answer + 1 + (i % (question.options.length - 1))) % question.options.length;
    return { question, choice: correct ? question.answer : wrong, correct };
  });
}

/** Other people's answers stay hidden until you have played today's trivia, so they can't give the answers away. */
export function canSeeAnswers(quizPlayed: boolean): boolean {
  return quizPlayed;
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
