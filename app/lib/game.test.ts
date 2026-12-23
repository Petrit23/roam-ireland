import { LOCKED_NAMES, QUIZ_NAMES, STAMPED_NAMES } from "./countyNames";
import { expect, test } from "bun:test";
import { COUNTY_COLOURS, countyColours } from "./countyColours";

import {
  quizStops,
  questionsFor,
  QUIZ_LENGTH,
  mapRegion,
  mapSeals,
  passportSeals,
  provincePages,
  COUNTY_SPOTS,
  MAP_KM,
  mapKm,
  nearestCounty,
  pinResult,
  QUIZ_START,
  COUNTIES,
  circleBoard,
  circleCode,
  circleRank,
  CIRCLE_LIMIT,
  cleanCircleName,
  joinCircle,
  newCircle,
  OPEN_CIRCLES,
  readCircleCode,
  ALL_IRELAND,
  answerXp,
  BADGES,
  canSeeAnswers,
  checkInRewards,
  county,
  dayKey,
  settleStreak,
  freezeEarned,
  nextFreezeIn,
  canBuyFreeze,
  FREEZE_COST,
  untilTomorrow,
  daysLeftInWeek,
  friendAnswers,
  friendFeed,
  friendsToday,
  friendBadges,
  friendPlaces,
  friendQuiz,
  friendRank,
  friendStamps,
  friendStampWhere,
  hasBadge,
  preview,
  FRIENDS,
  findRoamers,
  acceptRequest,
  cancelRequest,
  declineRequest,
  friendStatus,
  requestFriend,
  START_INCOMING,
  tidyFriendships,
  handleProblem,
  handleFrom,
  nameProblem,
  tidyName,
  firstName,
  initialsOf,
  tallyBadges,
  badgeProgress,
  HANDLE_MAX,
  MY_HANDLE,
  tidyHandle,
  friendsOf,
  PEOPLE,
  START_FRIENDS,
  levelFor,
  levelProgress,
  passportPercent,
  place,
  quizOpen,
  START_STAMPED,
  stampWhere,
  placesToDo,
  finnQuip,
  inEnglish,
  FINN_QUIPS,
  finnRemark,
  FINN_REMARKS,
  PLACES,
  START_COMPLETED,
  summarize,
  timeAgo,
  weekKey,
  badge,
  badgeStep,
  quizBadges,
  tourRewards,
  TOUR_WHERE,
  WEEKLY_BADGES,
  weeklyBadge,
  closeWeek,
  weekRecap,
  weekSpan,
  weekXpOf,
  thisWeek,
  IRELAND_BADGES,
  irelandBadge,
  irelandRank,
  countyBoard,
  COUNTY_WEEK,
  COUNTY_MIN_PLAYERS,
  ordinal,
  runFits,
  SAMPLE_RUN,
  shareable,
  shareWords,
  DAILY_XP,
  CHEER_XP,
  cheerReward,
  CHEERS_A_DAY,
  canCheer,
  cheersLeft,
  dailyBonus,
  todayTicks,
  wordOfDay,
  WORDS,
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

test("a roamer's answers match the score on their leaderboard row, and a missed answer is a wrong option", () => {
  for (const f of PEOPLE) {
    const answers = friendAnswers(f.id, questionsFor("2026-12-21"));
    expect(answers.filter((a) => a.correct).length).toBe(friendQuiz(f).score);
    for (const a of answers) expect(a.choice === a.question.answer).toBe(a.correct);
  }
  expect(friendQuiz(FRIENDS[0])).toEqual({ score: 5, total: 6, streak: 6 });
});

test("other people's trivia answers are hidden until you have played today", () => {
  expect(canSeeAnswers(false)).toBe(false);
  expect(canSeeAnswers(true)).toBe(true);
});

test("1,240 XP is level 7", () => {
  expect(levelFor(1240)).toBe(7);
  expect(levelFor(1480)).toBe(8);
});

test("the level bar shows the XP earned in this level and what is left to the next", () => {
  expect(levelProgress(1240)).toEqual({ level: 7, next: 8, into: 40, span: 200, left: 160, percent: 20 });
  expect(levelProgress(0)).toEqual({ level: 1, next: 2, into: 0, span: 200, left: 200, percent: 0 });
  // Reaching a level starts its bar again from empty.
  expect(levelProgress(1400)).toEqual({ level: 8, next: 9, into: 0, span: 200, left: 200, percent: 0 });
  expect(levelProgress(1399).left).toBe(1);
});

test("the daily quiz can be played once a day and not replayed until the next day", () => {
  const today = dayKey(new Date(2026, 11, 19, 17, 6));
  expect(today).toBe("2026-12-19");
  expect(quizOpen(null, today)).toBe(true);
  expect(quizOpen(today, today)).toBe(false);
  expect(quizOpen(today, dayKey(new Date(2026, 11, 20, 0, 1)))).toBe(true);
});

test("the friends feed shows the newest activity first and nothing that has not happened yet today", () => {
  const feed = friendFeed(new Date(2026, 11, 19, 19, 10));
  expect(feed.map((i) => i.text)).toEqual([
    "Niamh earned the Swift Puffin badge",
    "Cian scored 4/6 in the daily trivia",
    "Aoife earned the Beacon Keeper badge",
    "Pádraig stamped Co. Kerry",
  ]);
  expect(feed[0].minutesAgo).toBe(10);
  // At half past eight only Aoife's quiz is from today; the rest is from last night.
  const morning = friendFeed(new Date(2026, 11, 19, 8, 30));
  expect(morning[0].text).toBe("Aoife scored 5/6 in the daily trivia");
  expect(morning[1].text).toBe("Pádraig scored 4/6 in the daily trivia");
});

test("a feed item opens the activity itself, and it is something that friend really has", () => {
  const feed = friendFeed(new Date(2026, 11, 19, 19, 10), 10);
  expect(feed).toHaveLength(10);
  expect(feed.find((i) => i.text === "Niamh earned the Swift Puffin badge")?.href).toBe("/badge/swift-puffin?who=niamh");
  expect(feed.find((i) => i.text === "Pádraig stamped Co. Kerry")?.href).toBe("/stamp/Kerry?who=padraig");
  expect(feed.find((i) => i.text === "Cian scored 4/6 in the daily trivia")?.href).toBe("/friend/cian?show=trivia");
  for (const item of feed) {
    const subject = item.href.split("?")[0].split("/")[2];
    if (item.kind === "stamp") expect(friendStamps(item.friend.id).map((c) => c.name)).toContain(subject);
    if (item.kind === "badge") expect(friendBadges(item.friend.id).map((b) => b.id)).toContain(subject);
  }
});

test("the day's activity lists everything friends did today and nothing from yesterday", () => {
  expect(friendsToday(new Date(2026, 11, 19, 19, 10)).map((i) => i.text)).toEqual([
    "Niamh earned the Swift Puffin badge",
    "Cian scored 4/6 in the daily trivia",
    "Aoife earned the Beacon Keeper badge",
    "Pádraig stamped Co. Kerry",
    "Seán scored 3/6 in the daily trivia",
    "Cian earned the Trad Heart badge",
    "Niamh stamped Co. Sligo",
    "Aoife scored 5/6 in the daily trivia",
  ]);
  expect(friendsToday(new Date(2026, 11, 19, 8, 30)).map((i) => i.text)).toEqual(["Aoife scored 5/6 in the daily trivia"]);
  expect(friendsToday(new Date(2026, 11, 19, 7, 0))).toEqual([]);
  expect(friendsToday(new Date(2026, 11, 19, 23, 0))).toHaveLength(10);
});

test("feed times read as just now, minutes, then hours", () => {
  expect(timeAgo(0)).toBe("Just now");
  expect(timeAgo(10)).toBe("10 min ago");
  expect(timeAgo(135)).toBe("2 h ago");
});

test("a roamer's stamps match the count on their leaderboard row, and every place they visited is in a stamped county", () => {
  for (const f of PEOPLE) {
    const stamps = friendStamps(f.id).map((x) => x.name);
    expect(new Set(stamps).size).toBe(f.stamps);
    expect(stamps).toContain(f.county);
    const places = friendPlaces(f.id);
    expect(places.length).toBeGreaterThan(0);
    for (const p of places) expect(stamps).toContain(p.county);
  }
  expect(friendPlaces("padraig").map((p) => p.title)).toEqual(["Cork", "Dingle Town", "Celtic Sea Dolphin"]);
});

test("every badge says how it is earned, and All-Ireland is held only with all 32 counties", () => {
  for (const b of BADGES) {
    expect(b.how.length).toBeGreaterThan(10);
    expect(b.earned.length).toBeGreaterThan(10);
  }
  expect(hasBadge("seanchai", ["seanchai"], 9)).toBe(true);
  expect(hasBadge("high-king", ["seanchai"], 9)).toBe(false);
  expect(hasBadge("all-ireland", [], 31)).toBe(false);
  expect(hasBadge("all-ireland", [], 32)).toBe(true);
});

test("a stamp says where it was earned, and an unstamped county says nothing", () => {
  const wexford = county("Wexford")!;
  expect(stampWhere(wexford, START_STAMPED, {})).toBeUndefined();
  expect(stampWhere(wexford, [...START_STAMPED, "Wexford"], { Wexford: "Hook Head Lighthouse" })).toBe("Hook Head Lighthouse");
  expect(stampWhere(county("Wicklow")!, START_STAMPED, {})).toBe("Glendalough");
  expect(friendStampWhere("aoife", "Wexford")).toBe("Hook Head Lighthouse");
  expect(friendStampWhere("padraig", "Limerick")).toBeUndefined();
});

test("the top three each week get a gold, silver and bronze badge, and nobody else gets one", () => {
  expect([1, 2, 3].map(weeklyBadge)).toEqual(["weekly-gold", "weekly-silver", "weekly-bronze"]);
  expect([4, 7, 10].map(weeklyBadge)).toEqual([null, null, null]);
  expect(WEEKLY_BADGES.map((w) => badge(w.id)?.metal)).toEqual(["gold", "silver", "bronze"]);
});

test("the weekly badge is given once, when a new week starts, and not during the week", () => {
  const sat = new Date(2026, 11, 19);
  expect(weekKey(sat)).toBe("2026-12-14");
  expect(daysLeftInWeek(sat)).toBe(2);
  expect(weekKey(new Date(2026, 11, 21))).toBe("2026-12-21");
  expect(closeWeek("2026-12-14", "2026-12-14", 2)).toEqual({ week: "2026-12-14", closed: false, badge: null, irelandBadge: null });
  expect(closeWeek("2026-12-14", "2026-12-21", 2)).toEqual({ week: "2026-12-21", closed: true, badge: "weekly-silver", irelandBadge: null });
  expect(closeWeek("2026-12-14", "2026-12-21", 5)).toEqual({ week: "2026-12-21", closed: true, badge: null, irelandBadge: null });
  expect(closeWeek(null, "2026-12-21", 1)).toEqual({ week: "2026-12-21", closed: false, badge: null, irelandBadge: null });
  expect([1, 2, 3, 4, 11, 22].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "22nd"]);
});

test("the All-Ireland top three each week get their own gold, silver and bronze badge, different from the friends ones", () => {
  expect([1, 2, 3].map(irelandBadge)).toEqual(["ireland-gold", "ireland-silver", "ireland-bronze"]);
  expect([4, 42].map(irelandBadge)).toEqual([null, null]);
  expect(IRELAND_BADGES.map((w) => badge(w.id)?.metal)).toEqual(["gold", "silver", "bronze"]);
  expect(IRELAND_BADGES.map((w) => w.id).filter((id) => WEEKLY_BADGES.some((w) => w.id === id))).toEqual([]);
  // Passing a named leader puts you on the podium; a tie goes to them.
  expect(irelandRank(1240)).toBe(42);
  expect(irelandRank(1480)).toBe(42);
  expect(irelandRank(1481)).toBe(3);
  expect(irelandRank(3000)).toBe(1);
  expect(closeWeek("2026-12-14", "2026-12-21", 2, 3)).toEqual({ week: "2026-12-21", closed: true, badge: "weekly-silver", irelandBadge: "ireland-bronze" });
  expect(closeWeek("2026-12-14", "2026-12-14", 2, 1).irelandBadge).toBeNull();
});

test("a profile section shows its first few items until Show all is pressed, then every one", () => {
  const twelve = Array.from({ length: 12 }, (_, i) => i);
  expect(preview(twelve, 6, false)).toEqual({ items: [0, 1, 2, 3, 4, 5], hidden: 6 });
  expect(preview(twelve, 6, true)).toEqual({ items: twelve, hidden: 0 });
  // A list that already fits has nothing to show more of.
  expect(preview([1, 2, 3, 4], 6, false).hidden).toBe(0);
});

test("hiding completed places leaves only the ones still to do, counting claimed bonus spots as done", () => {
  const bonus = PLACES.find((p) => p.bonus)!;
  const left = placesToDo(PLACES, START_COMPLETED, [bonus.id]);
  expect(left.length).toBe(PLACES.length - START_COMPLETED.length - 1);
  for (const p of left) {
    expect(START_COMPLETED).not.toContain(p.id);
    expect(p.id).not.toBe(bonus.id);
  }
  expect(placesToDo(PLACES, [], [])).toHaveLength(PLACES.length);
});

test("Bua has one line a day, and warns about the streak on an evening without the quiz", () => {
  const you = { streak: 5, quizPlayed: false, stamps: 9, next: place("hook-head") };
  const morning = finnQuip(new Date(2026, 11, 19, 9, 0), you);
  expect(morning.kind).toBe("daily");
  expect(finnQuip(new Date(2026, 11, 19, 17, 59), you).text).toBe(morning.text);
  expect(finnQuip(new Date(2026, 11, 20, 9, 0), you).text).not.toBe(morning.text);
  const evening = finnQuip(new Date(2026, 11, 19, 18, 0), you);
  expect(evening.kind).toBe("streak");
  expect(evening.text).toContain("5-day streak");
  expect(finnQuip(new Date(2026, 11, 19, 21, 0), { ...you, quizPlayed: true }).text).toBe(morning.text);
  expect(finnRemark(FINN_REMARKS.length)).toBe(finnRemark(0));
  expect(finnRemark(1)).not.toBe(finnRemark(0));
});

test("English only takes the Irish out of the app's own text and leaves names alone", () => {
  expect(inEnglish("Cósta Thiar")).toBe("West coast");
  expect(inEnglish("Finish a round of the daily trivia, Tráth na gCeist.")).toBe("Finish a round of the daily trivia.");
  expect(inEnglish("Is maith an scéalaí an aimsir. Time is a good storyteller.")).toBe("Time is a good storyteller.");
  expect(inEnglish("Stamp three counties along the west coast.")).toBe("Stamp three counties along the west coast.");
  // Nothing Bua says or a badge explains keeps Irish spelling once it has been through.
  const fada = /scéalaí|bóithrín|Tráth|Cósta|Chúige|[áéíóú]\w* (na|an) /;
  for (const line of FINN_QUIPS) expect(inEnglish(line)).not.toMatch(fada);
  for (const b of BADGES) {
    for (const text of [b.sub, b.how, b.earned]) expect(inEnglish(text)).not.toMatch(fada);
  }
  const noon = new Date(2026, 11, 19, 23, 0);
  const counties = friendFeed(noon, 20, true).filter((i) => i.href.startsWith("/stamp/"));
  expect(counties.length).toBeGreaterThan(0);
  for (const i of counties) expect(i.detail).toBe("County stamp");
  expect(friendFeed(noon, 20).some((i) => i.href.startsWith("/stamp/") && i.detail !== "County stamp")).toBe(true);
});

test("a circle is joined with its code or its invite link, once, and only if it exists", () => {
  expect(readCircleCode(" wexf-2c6r ")).toBe("WEXF-2C6R");
  expect(readCircleCode("wexf2c6r")).toBe("WEXF-2C6R");
  expect(readCircleCode("irishroam://circle/join?code=WEXF-2C6R")).toBe("WEXF-2C6R");
  expect(readCircleCode("https://example.com/circle/join?code=sund-4h8k&x=1")).toBe("SUND-4H8K");
  expect(readCircleCode("hello there")).toBeNull();

  const joined = joinCircle([], "wexf-2c6r");
  expect(joined.ok).toBe(true);
  if (!joined.ok) return;
  expect(joined.circle.name).toBe("Wexford GAA Club");
  expect(joinCircle([joined.circle], "WEXF-2C6R")).toMatchObject({ ok: false, problem: "already" });
  expect(joinCircle([], "ZZZZ-9999")).toMatchObject({ ok: false, problem: "unknown" });
  expect(joinCircle([], "???")).toMatchObject({ ok: false, problem: "unreadable" });
  const many = Array.from({ length: CIRCLE_LIMIT }, (_, i) => newCircle(`Circle ${i}`, i)!);
  expect(joinCircle(many, "SUND-4H8K")).toMatchObject({ ok: false, problem: "full" });
});

test("a circle you create starts with only you, and its board ranks members by XP", () => {
  expect(cleanCircleName("  The   Murphy  Clan ")).toBe("The Murphy Clan");
  expect(newCircle(" a ", 1)).toBeNull();
  const mine = newCircle("Ó Briain family", 42)!;
  expect(mine.owner).toBe(true);
  expect(mine.code).toMatch(/^OBRI-[A-Z2-9]{4}$/);
  expect(circleCode("Ó Briain family", 42)).toBe(mine.code);
  expect(circleCode("Ó Briain family", 43)).not.toBe(mine.code);
  expect(readCircleCode(mine.code)).toBe(mine.code);
  expect(circleBoard(mine, { xp: 1240 })).toHaveLength(1);
  expect(circleRank(mine, { xp: 1240 })).toBe(1);

  const club = OPEN_CIRCLES[0];
  const board = circleBoard(club, { xp: 1240 });
  expect(board).toHaveLength(club.members.length + 1);
  expect(board.map((r) => r.rank)).toEqual(board.map((_, i) => i + 1));
  for (let i = 1; i < board.length; i++) expect(board[i - 1].xp).toBeGreaterThanOrEqual(board[i].xp);
  // Tadhg (2,540 XP) is ahead of you; everyone else in the club is behind.
  expect(circleRank(club, { xp: 1240 })).toBe(2);
  for (const c of OPEN_CIRCLES) expect(readCircleCode(c.code)).toBe(c.code);
});

test("a board keeps your own row in view before Show all is pressed", () => {
  const board = Array.from({ length: 9 }, (_, i) => ({ rank: i + 1, you: i === 7 }));
  const short = preview(board, 5, false, (r) => r.you);
  expect(short.items.map((r) => r.rank)).toEqual([1, 2, 3, 4, 5, 8]);
  expect(short.hidden).toBe(3);
  expect(preview(board, 5, true, (r) => r.you).items).toHaveLength(9);
});

test("only a stamp or badge you hold can be shared; your score and passport always can", () => {
  const you = { stamped: ["Kerry", "Cork"], badges: ["seanchai"] };
  expect(shareable("quiz", "", you)).toBe(true);
  expect(shareable("passport", "", you)).toBe(true);
  expect(shareable("stamp", "Kerry", you)).toBe(true);
  expect(shareable("stamp", "Mayo", you)).toBe(false);
  expect(shareable("stamp", "Atlantis", { ...you, stamped: ["Atlantis"] })).toBe(false);
  expect(shareable("badge", "seanchai", you)).toBe(true);
  expect(shareable("badge", "high-king", you)).toBe(false);
  expect(shareable("anything", "", you)).toBe(false);
  expect(shareWords("passport", "", { ...you, lastQuiz: SAMPLE_RUN, streak: 5 })).toContain("2 of Ireland's 32 counties");
  expect(shareWords("quiz", "", { ...you, lastQuiz: SAMPLE_RUN, streak: 5 })).toContain("5/6");
});

test("a badge not yet earned points to where it is worked towards", () => {
  const step = (id: string) => badgeStep(badge(id)!);
  expect(step("beacon-keeper")).toBe("place");
  expect(["seanchai", "high-king", "swift-puffin"].map(step)).toEqual(["quiz", "quiz", "quiz"]);
  expect(step("weekly-gold")).toBe("leaderboard");
  expect(IRELAND_BADGES.map((w) => step(w.id))).toEqual(["leaderboard", "leaderboard", "leaderboard"]);
  expect(step("atlantic-roamer")).toBe("map");
  expect(step("four-provinces")).toBe("map");
});

test("Home's map is a close-up that keeps the next stop in view, wherever it is on the island", () => {
  for (const p of PLACES) {
    const r = mapRegion(p.x, p.y);
    const vx = (p.x / 100) * r.width - r.left;
    const vy = (p.y / 100) * r.height - r.top;
    expect(vx).toBeGreaterThanOrEqual(0.2);
    expect(vx).toBeLessThanOrEqual(0.8);
    expect(vy).toBeGreaterThanOrEqual(0.4);
    expect(vy).toBeLessThanOrEqual(0.8);
  }
});

test("Home's map shows a seal for each stamped county, at that county's place on the map", () => {
  const seals = mapSeals(START_STAMPED);
  expect(seals.map((s) => s.name).sort()).toEqual([...START_STAMPED].sort());
  expect(seals.some((s) => s.name === "Wexford")).toBe(false);
  // Checking in at Hook Head stamps Wexford: its seal appears.
  expect(mapSeals([...START_STAMPED, "Wexford"]).some((s) => s.name === "Wexford")).toBe(true);
});

test("the Passport map has a place for all 32 counties and marks the ones you have stamped", () => {
  expect(Object.keys(COUNTY_SPOTS).sort()).toEqual(COUNTIES.map((c) => c.name).sort());
  const seals = passportSeals(START_STAMPED);
  expect(seals).toHaveLength(32);
  expect(seals.filter((s) => s.stamped).map((s) => s.name).sort()).toEqual([...START_STAMPED].sort());
  // No two seals share a spot: every pair is at least a small seal apart.
  for (const a of seals) for (const b of seals) if (a.name < b.name) expect(Math.hypot((a.x - b.x) * 0.75, a.y - b.y)).toBeGreaterThanOrEqual(4.5);
});

test("the Passport has a page per province with its own tally", () => {
  const pages = provincePages(START_STAMPED);
  expect(pages.map((p) => [p.name, p.stamped, p.total])).toEqual([
    ["Leinster", 3, 12],
    ["Munster", 4, 6],
    ["Connacht", 1, 5],
    ["Ulster", 1, 9],
  ]);
  expect(pages.every((p) => !p.complete)).toBe(true);
  // Stamped counties lead their page.
  expect(pages[1].counties.slice(0, 4).map((c) => c.name)).toEqual(["Cork", "Kerry", "Clare", "Tipperary"]);
  const munster = ["Cork", "Kerry", "Clare", "Tipperary", "Limerick", "Waterford"];
  expect(provincePages(munster)[1].complete).toBe(true);
});

test("each quiz question has a stop on the map in its own county, so Bua flies somewhere new every time", () => {
  const questions = questionsFor("2026-12-21");
  const stops = quizStops(questions, [], 0);
  expect(stops.length).toBe(QUIZ_LENGTH);
  questions.forEach((q, i) => {
    expect(COUNTY_SPOTS[q.county]).toBeDefined();
    expect(stops[i]).toMatchObject({ county: q.county, ...COUNTY_SPOTS[q.county] });
  });
});

test("the quiz map marks answered stops right or wrong, the open question as here, and the rest ahead", () => {
  expect(quizStops(questionsFor("2026-12-21"), [true, false], 2).map((s) => s.state).slice(0, 4)).toEqual(["right", "wrong", "here", "ahead"]);
  // Once the open question is answered its stop takes the result.
  expect(quizStops(questionsFor("2026-12-21"), [true, false, true], 2)[2].state).toBe("right");
  // A finished quiz has no stop left open.
  expect(quizStops(questionsFor("2026-12-21"), Array(QUIZ_LENGTH).fill(true), null).every((s) => s.state === "right")).toBe(true);
});

test("a pin hits when it lands nearest the right county, and a miss says where it landed and how far off", () => {
  expect(nearestCounty(24, 72)).toBe("Kerry");
  // A touch off the county's own spot still counts.
  expect(pinResult("Kerry", 25, 74).hit).toBe(true);
  // Clare for Kerry: the wrong county, 10 across and 15 down from Kerry's spot.
  const miss = pinResult("Kerry", COUNTY_SPOTS.Clare.x, COUNTY_SPOTS.Clare.y);
  expect(miss).toEqual({ hit: false, guess: "Clare", km: Math.round(Math.hypot(10 * MAP_KM.x, 15 * MAP_KM.y)) });
  // Malin Head to Mizen Head, top to bottom of the drawn island, is about 486 km.
  expect(Math.round(mapKm({ x: 50, y: 9 }, { x: 50, y: 89 }))).toBe(488);
});

test("the next quiz opens at midnight, and the wait counts down to it", () => {
  expect(untilTomorrow(new Date(2026, 11, 21, 16, 13, 48))).toBe("7h 46m 12s");
  expect(untilTomorrow(new Date(2026, 11, 21, 23, 59, 59))).toBe("0h 00m 01s");
  expect(untilTomorrow(new Date(2026, 11, 21, 0, 0, 0))).toBe("24h 00m 00s");
});

test("every county's name is centred inside its own county, on the quiz and the Passport", () => {
  for (const names of [QUIZ_NAMES, LOCKED_NAMES, STAMPED_NAMES]) {
    expect(Object.keys(names).sort()).toEqual(COUNTIES.map((c) => c.name).sort());
    for (const [county, at] of Object.entries(names)) expect(nearestCounty(at.x, at.y)).toBe(county);
  }
  // A Passport seal stays in its county too, however it is moved to make room for the name.
  for (const names of [LOCKED_NAMES, STAMPED_NAMES]) {
    for (const [county, at] of Object.entries(names)) expect(nearestCounty(at.seal.x, at.seal.y)).toBe(county);
  }
});

test("Bua's daily bonus is 50 XP, once a day, only when every item on today's list is ticked", () => {
  const all = { quizPlayed: true, hasStop: true, visitedToday: true, english: false, wordCollected: true };
  expect(DAILY_XP).toBe(50);
  expect(todayTicks(all)).toEqual([true, true, true]);
  expect(dailyBonus(todayTicks(all), null, "2026-12-21")).toBe(50);
  expect(dailyBonus(todayTicks(all), "2026-12-20", "2026-12-21")).toBe(50);
  expect(dailyBonus(todayTicks(all), "2026-12-21", "2026-12-21")).toBe(0);
  for (const missing of ["quizPlayed", "visitedToday", "wordCollected"] as const) {
    expect(dailyBonus(todayTicks({ ...all, [missing]: false }), null, "2026-12-21")).toBe(0);
  }
  // English only drops the word from the list, and a finished map drops the stop.
  expect(todayTicks({ ...all, english: true, wordCollected: false })).toEqual([true, true]);
  expect(dailyBonus(todayTicks({ ...all, english: true, wordCollected: false }), null, "2026-12-21")).toBe(50);
  expect(todayTicks({ ...all, hasStop: false, visitedToday: false })).toEqual([true, true]);
});

test("the word of the day changes each day and every word has its card filled in", () => {
  expect(wordOfDay(new Date(2026, 11, 21))).toBe(wordOfDay(new Date(2026, 11, 21, 23, 59)));
  expect(wordOfDay(new Date(2026, 11, 22))).not.toBe(wordOfDay(new Date(2026, 11, 21)));
  for (const w of WORDS) for (const part of [w.irish, w.say, w.meaning, w.example, w.exampleMeaning]) expect(part.length).toBeGreaterThan(0);
});

test("a person can be cheered once a day, for 5 XP", () => {
  expect(CHEER_XP).toBe(5);
  expect(canCheer([], "aoife")).toBe(true);
  expect(cheerReward([], "aoife")).toBe(5);
  expect(canCheer(["aoife"], "aoife")).toBe(false);
  expect(cheerReward(["aoife"], "aoife")).toBe(0);
  expect(cheerReward(["aoife"], "cian")).toBe(5);
});

test("three cheers a day, then nobody else can be cheered", () => {
  expect(CHEERS_A_DAY).toBe(3);
  expect(cheersLeft([])).toBe(3);
  expect(cheersLeft(["aoife", "cian"])).toBe(1);
  expect(canCheer(["aoife", "cian"], "orla")).toBe(true);
  expect(cheersLeft(["aoife", "cian", "orla"])).toBe(0);
  expect(canCheer(["aoife", "cian", "orla"], "sean")).toBe(false);
  expect(cheerReward(["aoife", "cian", "orla"], "sean")).toBe(0);
});

test("every county has its colours: green and gold for Kerry, red and white for Cork", () => {
  for (const name of Object.keys(COUNTY_SPOTS)) expect(COUNTY_COLOURS[name]?.length).toBeGreaterThanOrEqual(2);
  expect(Object.keys(COUNTY_COLOURS).length).toBe(32);
  expect(countyColours("Kerry")).toEqual(["#0b7a3b", "#f5c518"]);
  expect(countyColours("Co. Cork")).toEqual(["#d21f2b", "#ffffff"]);
  expect(countyColours("Atlantis")).toBeNull();
});

test("the county board ranks counties by average XP per player, not by total", () => {
  const week = {
    Dublin: { players: 300, xp: 150000, captain: "A" },
    Leitrim: { players: 4, xp: 4000, captain: "B" },
    Cork: { players: 100, xp: 80000, captain: "C" },
  };
  const board = countyBoard("Kerry", 0, week);
  expect(board.slice(0, 3).map((r) => [r.county, r.average, r.rank])).toEqual([
    ["Leitrim", 1000, 1],
    ["Cork", 800, 2],
    ["Dublin", 500, 3],
  ]);
});

test("a county needs three active players to be ranked, and you count as one for your home county", () => {
  expect(COUNTY_MIN_PLAYERS).toBe(3);
  const week = {
    Dublin: { players: 10, xp: 5000, captain: "A" },
    Longford: { players: 2, xp: 4000, captain: "B" },
  };
  const away = countyBoard("Dublin", 600, week);
  expect(away.find((r) => r.county === "Longford")?.rank).toBeNull();
  // Your XP and your seat go to your home county only.
  expect(away.find((r) => r.county === "Dublin")).toMatchObject({ players: 11, xp: 5600, average: 509, rank: 1, home: true });
  const joined = countyBoard("Longford", 600, week);
  expect(joined[0]).toMatchObject({ county: "Longford", players: 3, xp: 4600, average: 1533, rank: 1, home: true });
  expect(joined.find((r) => r.county === "Dublin")).toMatchObject({ players: 10, xp: 5000, home: false });
});

test("the county board lists all 32 counties once, unranked ones last", () => {
  const board = countyBoard("Wexford", 1240);
  expect(board.length).toBe(32);
  expect(Object.keys(COUNTY_WEEK).sort()).toEqual(COUNTIES.map((c) => c.name).sort());
  const firstWaiting = board.findIndex((r) => r.rank === null);
  expect(board.slice(firstWaiting).every((r) => r.rank === null)).toBe(true);
  expect(board.slice(0, firstWaiting).map((r) => r.rank)).toEqual(board.slice(0, firstWaiting).map((_, i) => i + 1));
});

test("a saved result is shown again only when it has six answers and says which day's questions they were", () => {
  expect(runFits(SAMPLE_RUN)).toBe(true);
  expect(runFits({ results: Array(10).fill(true), seconds: Array(10).fill(5), xp: 200, day: "2026-12-21" })).toBe(false);
  // Saved before the questions changed daily: no day, so it cannot be laid over the right questions.
  expect(runFits({ results: Array(6).fill(true), seconds: Array(6).fill(5), xp: 180 })).toBe(false);
  expect(runFits({ results: Array(6).fill(true), seconds: Array(6).fill(5), xp: 180, day: "2026-12-21" })).toBe(true);
  expect(runFits(undefined)).toBe(false);
});

test("a search for a friend matches a name or a county, with or without accents", () => {
  expect(findRoamers("roisin", START_FRIENDS).map((p) => p.id)).toEqual(["roisin"]);
  expect(findRoamers("Co. Kerry", START_FRIENDS).map((p) => p.id)).toEqual(["aoife", "brendan"]);
  expect(findRoamers("zzz", START_FRIENDS)).toEqual([]);
});

test("every person has a handle of their own, so two people with one name can be told apart", () => {
  expect(new Set(PEOPLE.map((p) => p.handle)).size).toBe(PEOPLE.length);
  for (const p of PEOPLE) expect(p.handle).toMatch(/^[a-z0-9_]{3,20}$/);
  expect(handleProblem(MY_HANDLE)).toBeNull();
  // Two Aoife Murphys: the name finds both, the handle finds one.
  expect(findRoamers("aoife murphy", START_FRIENDS).map((p) => p.id)).toEqual(["aoife-cork", "aoife"]);
  expect(findRoamers("@aoife_cork", START_FRIENDS).map((p) => p.id)).toEqual(["aoife-cork"]);
  expect(findRoamers("@AOIFE", START_FRIENDS).map((p) => p.id)).toEqual(["aoife_cork", "aoife_m"].map((h) => PEOPLE.find((p) => p.handle === h)!.id));
  expect(findRoamers("saoirse_b", START_FRIENDS).map((p) => p.id)).toEqual(["saoirse"]);
});

test("a handle is kept tidy, and one that is too short, too long, oddly spelled or someone else's is refused", () => {
  expect(tidyHandle(" @Liam Ó Murchú ")).toBe("liamomurchu");
  expect(handleProblem("@Liam_M92")).toBeNull();
  expect(handleProblem("li")).toBe("Use at least 3 letters or numbers");
  expect(handleProblem("a".repeat(HANDLE_MAX + 1))).toBe("Keep it to 20 characters or fewer");
  expect(handleProblem("liam.murphy!")).toBe("Use only letters, numbers and underscores");
  expect(handleProblem("@Aoife_M")).toBe("@aoife_m is taken");
});

test("with nothing typed the search suggests only people who are not friends yet, and each person once", () => {
  const suggested = findRoamers("  ", START_FRIENDS);
  expect(suggested.length).toBeGreaterThan(0);
  for (const p of suggested) expect(START_FRIENDS).not.toContain(p.id);
  expect(new Set(PEOPLE.map((p) => p.id)).size).toBe(PEOPLE.length);
});

test("an added friend joins the board and the feed, and a removed one leaves both", () => {
  const evening = new Date(2026, 11, 19, 23, 0);
  const withSaoirse = [...START_FRIENDS, "saoirse"];
  expect(friendsOf(withSaoirse).map((f) => f.id)).toContain("saoirse");
  expect(friendRank(1240, friendsOf(withSaoirse))).toBe(3);
  expect(friendsToday(evening, false, withSaoirse).some((i) => i.friend.id === "saoirse")).toBe(true);
  const withoutAoife = START_FRIENDS.filter((id) => id !== "aoife");
  expect(friendRank(1240, friendsOf(withoutAoife))).toBe(1);
  expect(friendsToday(evening, false, withoutAoife).some((i) => i.friend.id === "aoife")).toBe(false);
  expect(friendsOf(["nobody"])).toEqual([]);
});

test("a missed day spends a streak freeze, and the streak ends only when there are too few", () => {
  const played = { streak: 5, freezes: 1, streakDay: "2026-12-19" };
  // The same day and the next day: nothing has been missed yet.
  expect(settleStreak(played, "2026-12-19")).toMatchObject({ streak: 5, freezes: 1, note: null });
  expect(settleStreak(played, "2026-12-20")).toMatchObject({ streak: 5, freezes: 1, note: null });
  // One day missed: the freeze covers it and the streak stands.
  const frozen = settleStreak(played, "2026-12-21");
  expect(frozen).toMatchObject({ streak: 5, freezes: 0, streakDay: "2026-12-20" });
  expect(frozen.note).toEqual({ kind: "frozen", used: 1, streak: 5, day: "2026-12-21" });
  // Settling again the same day changes nothing more.
  expect(settleStreak(frozen, "2026-12-21")).toMatchObject({ streak: 5, freezes: 0, note: null });
  // Two days missed with one freeze: the streak ends and the freeze is kept.
  const lost = settleStreak(played, "2026-12-22");
  expect(lost).toMatchObject({ streak: 0, freezes: 1 });
  expect(lost.note).toEqual({ kind: "lost", streak: 5, day: "2026-12-22" });
  // Two freezes cover two days, across a month end.
  expect(settleStreak({ streak: 9, freezes: 2, streakDay: "2026-12-30" }, "2027-01-02")).toMatchObject({ streak: 9, freezes: 0, streakDay: "2027-01-01" });
  // No freeze, one day missed: the streak ends.
  expect(settleStreak({ streak: 5, freezes: 0, streakDay: "2026-12-19" }, "2026-12-21").streak).toBe(0);
  // A streak that has never been played is left alone.
  expect(settleStreak({ streak: 5, freezes: 1, streakDay: null }, "2026-12-21")).toMatchObject({ streak: 5, freezes: 1 });
});

test("a freeze is earned every 7 days or bought for 200 XP, and two is the most you can hold", () => {
  expect(freezeEarned(6, 0)).toBe(0);
  expect(freezeEarned(7, 0)).toBe(1);
  expect(freezeEarned(14, 1)).toBe(1);
  expect(freezeEarned(14, 2)).toBe(0);
  expect(freezeEarned(0, 0)).toBe(0);
  expect(nextFreezeIn(5)).toBe(2);
  expect(nextFreezeIn(7)).toBe(7);
  expect(FREEZE_COST).toBe(200);
  expect(canBuyFreeze(200, 1)).toBe(true);
  expect(canBuyFreeze(199, 1)).toBe(false);
  expect(canBuyFreeze(5000, 2)).toBe(false);
});

test("Bua's evening warning says a freeze will cover the day when you hold one", () => {
  const you = { streak: 5, quizPlayed: false, stamps: 9 };
  const evening = new Date(2026, 11, 19, 19, 0);
  expect(finnQuip(evening, you).text).toContain("ends at midnight. 6 questions");
  expect(finnQuip(evening, { ...you, freezes: 1 }).text).toContain("streak freeze will cover today");
});

test("a friend request makes nobody a friend until it is accepted, and one you send stays pending", () => {
  const start = { friends: ["aoife"], sent: [], incoming: ["saoirse", "conor"] };
  const asked = requestFriend(start, "emer");
  expect(asked.friends).toEqual(["aoife"]);
  expect(friendStatus(asked, "emer")).toBe("sent");
  // Asking twice, asking a friend or asking nobody changes nothing.
  expect(requestFriend(asked, "emer")).toBe(asked);
  expect(requestFriend(asked, "aoife")).toBe(asked);
  expect(requestFriend(asked, "nobody")).toBe(asked);
  // Taking it back leaves no trace.
  expect(friendStatus(cancelRequest(asked, "emer"), "emer")).toBe("none");
});

test("accepting a request makes you friends, declining does not, and asking someone who asked you accepts", () => {
  const start = { friends: ["aoife"], sent: [], incoming: ["saoirse", "conor"] };
  const accepted = acceptRequest(start, "saoirse");
  expect(accepted.friends).toEqual(["aoife", "saoirse"]);
  expect(accepted.incoming).toEqual(["conor"]);
  const declined = declineRequest(start, "conor");
  expect(declined.friends).toEqual(["aoife"]);
  expect(friendStatus(declined, "conor")).toBe("none");
  // Someone who never asked can't be accepted.
  expect(acceptRequest(start, "emer")).toBe(start);
  const mutual = requestFriend(start, "conor");
  expect(friendStatus(mutual, "conor")).toBe("friend");
  expect(mutual.sent).toEqual([]);
});

test("saved friendships keep each person in one list only and drop people who no longer exist", () => {
  expect(tidyFriendships({})).toEqual({ friends: START_FRIENDS, sent: [], incoming: START_INCOMING });
  expect(tidyFriendships({ friends: ["aoife", "saoirse", "ghost"], sent: ["emer", "aoife", "emer"], incoming: ["saoirse", "emer", "conor"] })).toEqual({
    friends: ["aoife", "saoirse"],
    sent: ["emer"],
    incoming: ["conor"],
  });
  for (const id of START_INCOMING) expect(START_FRIENDS).not.toContain(id);
});

test("the welcome tour stamps your home county and gives the First Steps badge with 50 XP, once each", () => {
  const first = tourRewards("Wexford", START_STAMPED, []);
  expect(first).toEqual({ county: "Wexford", newStamp: true, newBadge: true, xp: 50 });
  // A home county already in the passport is not stamped twice, and the badge still comes.
  expect(tourRewards("Cork", START_STAMPED, [])).toEqual({ county: "Cork", newStamp: false, newBadge: true, xp: 50 });
  // Taking the tour again earns nothing more.
  expect(tourRewards("Wexford", [...START_STAMPED, "Wexford"], ["first-steps"])).toEqual({ county: "Wexford", newStamp: false, newBadge: false, xp: 0 });
  expect(tourRewards("Atlantis", START_STAMPED, []).newStamp).toBe(false);
  expect(badgeStep(badge("first-steps")!)).toBe("tour");
  expect(stampWhere(county("Wexford")!, [...START_STAMPED, "Wexford"], { Wexford: TOUR_WHERE })).toBe(TOUR_WHERE);
});

test("a finished quiz gives Seanchaí, Swift Puffin for three speed bonuses and High King for six right, each once", () => {
  const slow = { results: [true, false, true, true, false, true], seconds: [12, 9, 8, 14, 3, 7], xp: 80, day: "2026-12-22" };
  expect(quizBadges(slow, [])).toEqual(["seanchai"]);
  // An answer earns the speed bonus with 10 or more of the 15 seconds left, so in 5 seconds or fewer.
  const quick = { results: [true, true, true, false, true, true], seconds: [4, 5, 3, 2, 9, 11], xp: 130, day: "2026-12-22" };
  expect(quizBadges(quick, [])).toEqual(["seanchai", "swift-puffin"]);
  const perfect = { results: [true, true, true, true, true, true], seconds: [4, 5, 3, 12, 9, 11], xp: 150, day: "2026-12-22" };
  expect(quizBadges(perfect, ["seanchai"])).toEqual(["swift-puffin", "high-king"]);
  expect(quizBadges(perfect, ["seanchai", "swift-puffin", "high-king"])).toEqual([]);
});

test("every board starts again from zero on Monday: example roamers build up their week day by day", () => {
  const monday = new Date(2026, 11, 14);
  const sunday = new Date(2026, 11, 20);
  expect(weekXpOf(1480, monday)).toBe(55);
  expect(weekXpOf(1480, sunday)).toBe(370);
  expect(weekXpOf(1480, "end")).toBe(370);
  // The people stay who they are; only the XP the board counts changes.
  const week = thisWeek(FRIENDS, monday);
  expect(week.map((f) => f.id)).toEqual(FRIENDS.map((f) => f.id));
  expect(week.every((f, i) => f.xp < FRIENDS[i].xp)).toBe(true);
  // A roamer who earned 60 XP on Monday is already ahead of all of them; total XP plays no part.
  expect(friendRank(60, week)).toBe(1);
  expect(friendRank(60, thisWeek(FRIENDS, sunday))).toBe(FRIENDS.length + 1);
  // A circle's board counts the week too.
  const club: Circle = { id: "c", name: "Club", code: "ABC123", members: ["aoife", "cian"], owner: false };
  expect(circleRank(club, { xp: 60 }, (p) => thisWeek(p, monday))).toBe(1);
  expect(circleRank(club, { xp: 60 }, (p) => thisWeek(p, sunday))).toBe(3);
});

test("Monday's ceremony sums up the week that finished: places, medals, XP earned and the gap to bronze", () => {
  const friends = [{ xp: 900 }, { xp: 700 }, { xp: 500 }, { xp: 100 }];
  const second = weekRecap({ week: "2026-12-14", xp: 800, quizzes: 4, friends, home: "Wexford" });
  expect(second).toMatchObject({ week: "2026-12-14", place: 2, of: 5, earned: 800, quizzes: 4, toThird: 0, county: "Wexford" });
  expect(second.badges).toEqual(["weekly-silver", "ireland-gold"]);
  // Outside the top three no medal is given, and the gap to third place is told.
  const fifth = weekRecap({ week: "2026-12-14", xp: 320, quizzes: 1, friends: [...friends, { xp: 450 }], home: "Wexford" });
  expect(fifth).toMatchObject({ place: 5, of: 6, toThird: 181, earned: 320 });
  expect(fifth.badges).toEqual([]);
  // All-Ireland is judged on the week too: its leaders finish on a quarter of their totals, a tie going to them.
  expect(weekRecap({ week: "2026-12-14", xp: 370, quizzes: 7, friends, home: "Kerry" }).ireland).toBe(42);
  expect(weekRecap({ week: "2026-12-14", xp: 371, quizzes: 7, friends, home: "Kerry" }).ireland).toBe(3);
  // The home county's place comes from the county board; a county short of players has none.
  expect(weekRecap({ week: "2026-12-14", xp: 0, quizzes: 0, friends, home: "Monaghan" }).countyPlace).toBeNull();
  expect(second.countyPlace).toBe(countyBoard("Wexford", 800).find((r) => r.home)!.rank);
  expect(weekSpan("2026-12-14")).toBe("14 – 20 Dec");
  expect(weekSpan("2026-12-28")).toBe("28 Dec – 3 Jan");
});

test("a name is 2 to 30 characters with some letters, and gives the greeting, the initials and a handle to suggest", () => {
  expect(tidyName("  Aoife   Ní  Bhriain ")).toBe("Aoife Ní Bhriain");
  expect(nameProblem("Aoife Ní Bhriain")).toBeNull();
  expect(nameProblem("A")).not.toBeNull();
  expect(nameProblem("x".repeat(31))).not.toBeNull();
  expect(nameProblem("1234")).not.toBeNull();
  expect(firstName("Aoife Ní Bhriain")).toBe("Aoife");
  expect(initialsOf("Aoife Ní Bhriain")).toBe("AB");
  expect(initialsOf("órla")).toBe("Ó");
  expect(handleFrom("Seán O'Brien")).toBe("seanobrien");
  // Your own row on a circle's board carries your name and county.
  const mine = circleBoard({ id: "c", name: "Us", code: "ABC123", members: [], owner: true }, { xp: 10, name: "Aoife Ní Bhriain", county: "Clare" });
  expect(mine[0]).toMatchObject({ name: "Aoife (You)", initials: "AB", county: "Clare" });
});

test("Scholar comes at a 3 day streak, Gaeilgeoir at 5 words and Celtic Sage at 50 right answers, each once", () => {
  expect(tallyBadges({ streak: 2, words: 4, right: 49 }, [])).toEqual([]);
  expect(tallyBadges({ streak: 3, words: 4, right: 49 }, [])).toEqual(["scholar"]);
  expect(tallyBadges({ streak: 9, words: 5, right: 50 }, ["scholar"])).toEqual(["gaeilgeoir", "celtic-sage"]);
  expect(tallyBadges({ streak: 9, words: 5, right: 50 }, ["scholar", "gaeilgeoir", "celtic-sage"])).toEqual([]);
  expect(badgeProgress("scholar", { streak: 2, words: 0, right: 0 })).toBe("2 / 3 days");
  expect(badgeProgress("scholar", { streak: 8, words: 0, right: 0 })).toBe("3 / 3 days");
  expect(badgeProgress("gaeilgeoir", { streak: 0, words: 3, right: 0 })).toBe("3 / 5 words");
  expect(badgeProgress("celtic-sage", { streak: 0, words: 0, right: 28 })).toBe("28 / 50 right");
  expect(badgeProgress("high-king", { streak: 0, words: 0, right: 0 })).toBeUndefined();
  expect(badgeStep(badge("scholar")!)).toBe("quiz");
  expect(badgeStep(badge("gaeilgeoir")!)).toBe("word");
});
