import { expect, test } from "bun:test";

import {
  ALL_IRELAND,
  answerXp,
  canSeeAnswers,
  checkInRewards,
  dayKey,
  friendAnswers,
  friendQuiz,
  friendRank,
  FRIENDS,
  levelFor,
  passportPercent,
  place,
  quizOpen,
  START_STAMPED,
  summarize,
} from "./game";

test("a correct trivia answer earns 20 XP, plus 10 with 10 or more seconds left", () => {
  expect(answerXp(true, 12)).toBe(30);
  expect(answerXp(true, 10)).toBe(30);
  expect(answerXp(true, 9)).toBe(20);
  expect(answerXp(false, 15)).toBe(0);
});

test("the quiz summary counts score, accuracy and best run of correct answers", () => {
  const s = summarize({ results: [true, true, true, false, true, true, true, true, true, false], seconds: [5, 5, 5, 5, 5, 5, 5, 5, 5, 5], xp: 0 });
  expect(s.score).toBe(8);
  expect(s.accuracy).toBe(80);
  expect(s.bestStreak).toBe(5);
  expect(s.avgSeconds).toBe(5);
});

test("Hook Head earns the 120 XP Wexford stamp and the 250 XP Beacon Keeper badge once", () => {
  const hook = place("hook-head")!;
  const first = checkInRewards(hook, START_STAMPED, []);
  expect(first).toMatchObject({ newStamp: true, stampXp: 120, badgeXp: 250, total: 370 });
  const again = checkInRewards(hook, [...START_STAMPED, "Wexford"], ["beacon-keeper"]);
  expect(again).toMatchObject({ newStamp: false, badgeXp: 0, total: 120 });
});

test("the passport shows 9 of 32 as 28% and 10 of 32 as 31%", () => {
  expect(passportPercent(9)).toBe(28);
  expect(passportPercent(10)).toBe(31);
});

test("1,240 XP is second among friends and 1,500 XP is first", () => {
  expect(friendRank(1240)).toBe(2);
  expect(friendRank(1500)).toBe(1);
});

test("a roamer's answers match the score on their league row, and a missed answer is a wrong option", () => {
  for (const f of [...FRIENDS, ...ALL_IRELAND]) {
    const answers = friendAnswers(f.id);
    expect(answers.filter((a) => a.correct).length).toBe(friendQuiz(f).score);
    for (const a of answers) expect(a.choice === a.question.answer).toBe(a.correct);
  }
  expect(friendQuiz(FRIENDS[0])).toEqual({ score: 9, total: 10, streak: 6 });
});

test("other people's trivia answers are hidden until you have played today", () => {
  expect(canSeeAnswers(false)).toBe(false);
  expect(canSeeAnswers(true)).toBe(true);
});

test("1,240 XP is level 7", () => {
  expect(levelFor(1240)).toBe(7);
  expect(levelFor(1480)).toBe(8);
});

test("the daily quiz can be played once a day and not replayed until the next day", () => {
  const today = dayKey(new Date(2026, 11, 19, 17, 6));
  expect(today).toBe("2026-12-19");
  expect(quizOpen(null, today)).toBe(true);
  expect(quizOpen(today, today)).toBe(false);
  expect(quizOpen(today, dayKey(new Date(2026, 11, 20, 0, 1)))).toBe(true);
});
