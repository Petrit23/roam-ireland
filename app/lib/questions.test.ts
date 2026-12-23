import { expect, test } from "bun:test";

import { COUNTIES, COUNTY_SPOTS, dayKey, pinResult } from "./game";
import { BANK, PROVINCE_CAP, questionsFor, QUIZ_LENGTH, quizRound } from "./questions";

const days = (from: string, count: number) => {
  const [y, m, d] = from.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => dayKey(new Date(y, m - 1, d + i)));
};

test("the bank holds five months of daily quizzes, with every county well represented", () => {
  // Five months of six questions a day with nothing repeated.
  expect(quizRound(0).length).toBeGreaterThanOrEqual(150);
  for (const c of COUNTIES) {
    const own = BANK.filter((q) => q.county === c.name);
    expect(own.length).toBeGreaterThanOrEqual(28);
    expect(own.every((q) => q.province === c.province)).toBe(true);
  }
  expect(new Set(BANK.map((q) => q.county)).size).toBe(32);
});

test("every question is one short sentence, answered by tapping its county, and never gives the county away", () => {
  expect(new Set(BANK.map((q) => q.question)).size).toBe(BANK.length);
  for (const q of BANK) {
    // One short sentence each: nobody reads a paragraph against the clock.
    expect(q.question.length, q.question).toBeLessThanOrEqual(70);
    expect(q.question.endsWith("?"), q.question).toBe(true);
    expect(q.question.slice(0, -1), q.question).not.toMatch(/[?!]|\. /);
    expect(q.fact.length, q.fact).toBeLessThanOrEqual(120);
    expect(new RegExp(`\\b${q.county}\\b`).test(q.question), q.question).toBe(false);
    expect(q.category).not.toContain(q.county);
    expect(q.options.length).toBe(4);
    expect(new Set(q.options).size).toBe(4);
    expect(q.options[q.answer]).toBe(`Co. ${q.county}`);
    const at = COUNTY_SPOTS[q.county];
    expect(pinResult(q.county, at.x, at.y)).toEqual({ hit: true, guess: q.county, km: 0 });
  }
});

test("each day has six questions from six counties, with no more than three from one province", () => {
  for (const day of days("2026-12-21", 400)) {
    const six = questionsFor(day);
    expect(six.length).toBe(QUIZ_LENGTH);
    expect(new Set(six.map((q) => q.county)).size).toBe(QUIZ_LENGTH);
    const perProvince = new Map<string, number>();
    for (const q of six) {
      const province = COUNTIES.find((c) => c.name === q.county)!.province;
      perProvince.set(province, (perProvince.get(province) ?? 0) + 1);
    }
    expect(Math.max(...perProvince.values())).toBeLessThanOrEqual(PROVINCE_CAP);
  }
});

test("everyone gets the same six on the same day, and a different six the next day", () => {
  expect(questionsFor("2026-12-21")).toEqual(questionsFor("2026-12-21"));
  expect(questionsFor("2026-12-22").map((q) => q.question)).not.toEqual(questionsFor("2026-12-21").map((q) => q.question));
});

test("no question comes up twice until the whole bank has been played", () => {
  const round = quizRound(0);
  const asked = round.flat().map((q) => q.question);
  expect(new Set(asked).size).toBe(asked.length);
  // Almost nothing is left out of a run through the bank.
  expect(BANK.length - asked.length).toBeLessThan(QUIZ_LENGTH * 2);
});

test("every county comes round about as often as the others", () => {
  const seen = new Map<string, number>();
  for (const q of quizRound(0).flat()) seen.set(q.county, (seen.get(q.county) ?? 0) + 1);
  const counts = [...seen.values()];
  expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(4);
});
