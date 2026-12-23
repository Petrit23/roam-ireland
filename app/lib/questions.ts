import { CONNACHT } from "./bank/connacht";
import { LEINSTER } from "./bank/leinster";
import { MUNSTER } from "./bank/munster";
import type { Bank } from "./bank/types";
import { ULSTER } from "./bank/ulster";

/**
 * A trivia question. Every one is answered by tapping its `county` on the map of Ireland, so neither its wording
 * nor its category names the county, and Bua only flies there once it is answered. Its options are counties, the
 * right one among them, for showing what another roamer answered.
 */
export type Question = { category: string; county: string; question: string; options: string[]; answer: number; fact: string };

/** A question of the bank, with the province its county belongs to. */
export type BankQuestion = Question & { province: string };

/** The daily quiz: six questions, each one short sentence, since nobody reads a paragraph against a clock. */
export const QUIZ_LENGTH = 6;

/** A day's six never take more than three questions from one province, so Bua crosses the island every day. */
export const PROVINCE_CAP = 3;

const PROVINCE_BANKS: [string, Bank][] = [
  ["Leinster", LEINSTER],
  ["Munster", MUNSTER],
  ["Connacht", CONNACHT],
  ["Ulster", ULSTER],
];

/** Every question there is, county by county. The written bank lives in `lib/bank/`, one file per province. */
export const BANK: BankQuestion[] = PROVINCE_BANKS.flatMap(([province, bank]) => {
  const counties = Object.keys(bank);
  return counties.flatMap((county, c) =>
    bank[county].map(([category, question, fact], i) => {
      // Three other counties of the same province stand beside the right one, which moves from place to place.
      const others = [1, 2, 3].map((step) => counties[(c + step + (i % (counties.length - 3))) % counties.length]);
      const answer = i % 4;
      const options = [...others.slice(0, answer), county, ...others.slice(answer)].map((name) => `Co. ${name}`);
      return { category, county, question, options, answer, fact, province };
    }),
  );
});

/** A small repeatable random number source, so every phone deals the same questions on the same day. */
function dealer(seed: number): () => number {
  let a = (seed + 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(list: T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const rounds = new Map<number, BankQuestion[][]>();

/**
 * One full run through the bank, dealt into days of six. No question comes up twice in a run, a day's six come
 * from six different counties with at most three from one province, and the counties with most questions left
 * are dealt first so every county comes round about as often as the others. Each run is dealt in a new order.
 */
export function quizRound(round: number): BankQuestion[][] {
  const known = rounds.get(round);
  if (known) return known;
  const random = dealer(round);
  const left = new Map<string, BankQuestion[]>();
  for (const q of shuffled(BANK, random)) left.set(q.county, [...(left.get(q.county) ?? []), q]);
  const days: BankQuestion[][] = [];
  for (;;) {
    const order = shuffled([...left.keys()], random).sort((a, b) => left.get(b)!.length - left.get(a)!.length);
    const perProvince = new Map<string, number>();
    const day: BankQuestion[] = [];
    for (const county of order) {
      const pile = left.get(county)!;
      if (day.length === QUIZ_LENGTH || pile.length === 0) continue;
      const province = pile[0].province;
      if ((perProvince.get(province) ?? 0) >= PROVINCE_CAP) continue;
      perProvince.set(province, (perProvince.get(province) ?? 0) + 1);
      day.push(pile.pop()!);
    }
    if (day.length < QUIZ_LENGTH) break;
    days.push(shuffled(day, random));
  }
  rounds.set(round, days);
  return days;
}

/** A calendar day ("2026-12-21") as a count of days, the same on every phone whatever its time zone. */
export function dayNumber(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  const n = Math.floor(Date.UTC(y, (m ?? 1) - 1, d ?? 1) / 86400000);
  return Number.isFinite(n) ? n : 0;
}

/** The six questions of a calendar day: the same six for everyone, and a fresh six the next day. */
export function questionsFor(day: string): Question[] {
  const length = quizRound(0).length;
  const n = dayNumber(day);
  const round = quizRound(Math.floor(n / length));
  return round[(((n % length) + length) % length) % round.length];
}
