// Gavin's useRoam() store, backed by Supabase. Screens read one object; underneath:
//  - from the server (the only source of truth for the friends league): account, name, places, GPS check-ins and their
//    XP, county stamps, check-in badges, friends and friend requests.
//  - on this phone only: the welcome tour, quiz, streak and freezes, word of the day, cheers, circles, handle, home
//    county and settings, with the XP they earn. That XP counts toward your level but not the friends league.
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Session } from "@supabase/supabase-js";
import { colorScheme } from "nativewind";
import { Alert, AppState } from "react-native";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import {
  cheerReward,
  cheersLeft,
  type CheckIn,
  type Circle,
  CIRCLE_LIMIT,
  joinCircle as tryJoin,
  type JoinResult,
  newCircle,
  dayKey,
  type Friend,
  inEnglish,
  dailyBonus,
  nextStop,
  todayTicks,
  type QuizRun,
  quizOpen,
  quizBadges,
  canBuyFreeze,
  freezeEarned,
  FREEZE_COST,
  settleStreak,
  type StreakNote,
  runFits,
  SAMPLE_RUN,
  weekKey,
  thisWeek,
  type WeekRecap,
  WORD_XP,
  county,
  HOME_COUNTY,
  handleProblem,
  MY_HANDLE,
  tidyHandle,
  MY_NAME,
  nameProblem,
  tidyName,
  tallyBadges,
  summarize,
  TOUR_BADGE,
  TOUR_WHERE,
  type TourReward,
  tourRewards,
} from "./game";
import * as api from "./api";
import { quietFix } from "./geo";
import { countyNameOf, mapBadges, person, publishBadges, publishPlaces, toFriend } from "./live";
import { getFix } from "./location";
import { describeError } from "./messages";
import { type RoamPlace, toRoamPlace } from "./places";
import { supabase } from "./supabase";
import type { CheckInResult, LeaderboardRow, Profile, Progress } from "./types";

const KEY = "bua:v1";
/** Where the app kept its phone-only progress before it was called Bua. */
const OLD_KEY = "irish-roam:v2";

type Server = {
  profile: Profile | null;
  progress: Progress | null;
  places: RoamPlace[];
  checkins: api.MyCheckin[];
  board: LeaderboardRow[];
  requests: { requester: string; display_name: string }[];
};
const emptyServer: Server = { profile: null, progress: null, places: [], checkins: [], board: [], requests: [] };

/** The last accepted check-in, for the completion screen. */
export type LastCheckIn = CheckIn & { newBadges: string[] };

export type RoamState = {
  onboarded: boolean;
  /** Whether you chose to look around without an account. */
  guest: boolean;
  /** The account this phone's progress belongs to; null while it is a guest's. */
  owner: string | null;
  interests: string[];
  /** The county you play for on the county board. */
  county: string;
  xp: number;
  streak: number;
  /** Streak freezes held; each covers one missed day. */
  freezes: number;
  /** The last day the streak accounts for: the last quiz day, or the last day a freeze covered. */
  streakDay: string | null;
  /** What last happened to the streak (a freeze spent or earned, or the streak ended) and the day it did. */
  streakNote: StreakNote | null;
  /** Whether today's quiz has been finished; worked out from `quizDay`, not saved. */
  quizPlayed: boolean;
  /** The day the quiz was last finished, as 2026-12-19. */
  quizDay: string | null;
  stamped: string[];
  /** Where a county stamped in the app was earned, by county name. */
  stampedAt: Record<string, string>;
  badges: string[];
  completed: string[];
  claimed: string[];
  /** Whether today's word has been collected; worked out from `wordDay`, not saved. */
  wordCollected: boolean;
  /** The day a word of the day was last collected. */
  wordDay: string | null;
  /** The day Bua's bonus for finishing today's list was last given. */
  bonusDay: string | null;
  /** Everyone you cheered on `cheerDay`; the provider hands out today's only, so the list starts empty each day. */
  cheered: string[];
  /** The day of your latest cheer. */
  cheerDay: string | null;
  trailFocus: string[];
  /**
   * `english` is "English only": Irish words and place names are left out across the app.
   * `light` is "Light mode": the daylight look instead of the design's dark one.
   */
  prefs: { location: boolean; reminder: boolean; english: boolean; light: boolean };
  lastQuiz: QuizRun;
  /** The day of your latest new check-in, so Home can tick it off today's list. */
  checkInDay: string | null;
  /** The leaderboard week last closed, named by its Monday. */
  week: string | null;
  /** Where you finished last week; null until a week has closed. */
  lastPlace: number | null;
  /** How the last finished week went, for Monday's ceremony; null until a week has closed. */
  recap: WeekRecap | null;
  /** Whether that ceremony has been shown. */
  recapSeen: boolean;
  /** The XP you earned this week, which is what every board ranks by, and the quizzes finished in it. */
  weekXp: number;
  weekQuizzes: number;
  /** The private circles you created or joined, newest first. */
  circles: Circle[];
  /** Your own @name, kept without the @; nobody else has the same one. */
  handle: string;
  /** The name shown on your profile and boards; unlike the handle, others may share it. */
  name: string;
  /** How many words of the day you have collected, and how many quiz answers you have got right, ever. */
  words: number;
  rightAnswers: number;
};

const initial: RoamState = {
  onboarded: false,
  guest: false,
  owner: null,
  interests: ["Coastal trails", "Hidden gems"],
  county: HOME_COUNTY,
  // A new roamer starts from nothing: level 1, an empty passport and no streak. The welcome tour gives the first stamp and badge.
  xp: 0,
  streak: 0,
  freezes: 1,
  streakDay: null,
  streakNote: null,
  quizPlayed: false,
  quizDay: null,
  stamped: [],
  stampedAt: {},
  badges: [],
  completed: [],
  claimed: [],
  wordCollected: false,
  wordDay: null,
  bonusDay: null,
  cheered: [],
  cheerDay: null,
  trailFocus: ["Coastal Beacons", "Ancient Stones", "Wild Atlantic"],
  prefs: { location: true, reminder: true, english: false, light: false },
  lastQuiz: SAMPLE_RUN,
  checkInDay: null,
  week: null,
  lastPlace: null,
  recap: null,
  recapSeen: true,
  weekXp: 0,
  weekQuizzes: 0,
  circles: [],
  handle: MY_HANDLE,
  name: MY_NAME,
  words: 0,
  rightAnswers: 0,
};

/**
 * A new week starts your weekly XP again from zero. No medals or Monday ceremony yet: the server doesn't keep weekly
 * scores, so there is nobody real to be ranked against.
 */
function turnWeek(s: RoamState, now: Date): RoamState {
  const week = weekKey(now);
  return s.week === week ? s : { ...s, week, weekXp: 0, weekQuizzes: 0, recap: null, recapSeen: true };
}

function toggle(list: string[], item: string): string[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export type Roam = RoamState & {
  /** In the app, with an account or as a guest. */
  signedIn: boolean;
  /** Signed in to a real account; check-ins and friends need one. */
  hasAccount: boolean;
  session: Session | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  places: RoamPlace[];
  place: (id: string) => RoamPlace | undefined;
  lastCheckIn: LastCheckIn | null;
  /** The code friends add you with; empty without an account. */
  friendCode: string;
  /** Your XP from check-ins, which is what the friends league ranks by. */
  leagueXp: number;
  /** Leaves the welcome tour without finishing it; nothing is earned. */
  finishOnboarding: () => void;
  /** Finishes the welcome tour for a home county and gives what it earned: the county's stamp and the First Steps badge, once each. */
  finishTour: (home: string) => TourReward;
  toggleInterest: (name: string) => void;
  toggleFocus: (name: string) => void;
  setPref: (key: keyof RoamState["prefs"], value: boolean) => void;
  addXp: (amount: number) => void;
  /** Picks the county you play for. */
  setCounty: (name: string) => void;
  /** Marks Monday's ceremony as shown, so it opens by itself only once. */
  seeRecap: () => void;
  signOut: () => Promise<void>;
  /** Carries on without an account. */
  continueAsGuest: () => void;
  /** Deletes your account on the server and everything saved about you on this phone. It cannot be undone. Throws when the server can't be reached. */
  deleteAccount: () => Promise<void>;
  /** Collects today's word and gives the badges it earned, if any. */
  collectWord: () => string[];
  claimDaily: () => void;
  /** How many cheers you have left today. */
  cheersLeft: number;
  /** Cheers someone and gives the XP it paid; nothing happens when they were cheered today or today's cheers are spent. */
  cheer: (id: string) => number;
  finishQuiz: (run: QuizRun) => void;
  /** Buys a streak freeze with XP; false when you hold the most or are short of XP. */
  buyFreeze: () => boolean;
  /** GPS check-in through the server. Throws on network or permission problems; gives the server's verdict. */
  checkIn: (p: RoamPlace) => Promise<CheckInResult>;
  /** Starts a circle of your own; null when the name is too short or you are in as many as you can be. */
  createCircle: (name: string) => Circle | null;
  joinCircle: (codeOrLink: string) => JoinResult;
  leaveCircle: (id: string) => void;
  /** Puts back a circle you just left, for Undo. */
  rejoinCircle: (circle: Circle) => void;
  /** Your real friends, strongest first, with their check-in XP; rank against `leagueXp`. */
  boardFriends: Friend[];
  /** Turns the sample people of the preview boards into this week's figures. */
  weekly: (people: Friend[]) => Friend[];
  /** The people who asked to be your friend. */
  incomingList: Friend[];
  /** Adds a friend by their code. Throws with a reason in plain words. */
  addFriend: (code: string) => Promise<"accepted" | "sent">;
  answerRequest: (id: string, accept: boolean) => Promise<void>;
  removeFriend: (id: string) => Promise<void>;
  /** Takes a new handle; gives the reason when it can't be yours, null when it is saved. */
  setHandle: (text: string) => string | null;
  /** Takes a new name; gives the reason when it can't be saved, null when it is. */
  setName: (text: string) => string | null;
};

const RoamContext = createContext<Roam | null>(null);

export function RoamProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<RoamState>(initial);
  const [ready, setReady] = useState(false);
  const latest = useRef(state);
  latest.current = state;
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [server, setServer] = useState<Server>(emptyServer);
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastCheckIn, setLastCheckIn] = useState<LastCheckIn | null>(null);
  const sessionRef = useRef<Session | null>(null);
  sessionRef.current = session;
  const userId = session?.user.id ?? null;

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .catch(() => {})
      .finally(() => setAuthReady(true));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const refresh = useCallback(async () => {
    const uid = sessionRef.current?.user.id ?? null;
    setLoading(true);
    quietFix().then((fix) => fix && setHere(fix));
    try {
      const [rows, badgeList] = await Promise.all([api.fetchPlaces(), api.fetchBadges()]);
      publishBadges(badgeList);
      const places = rows.map(toRoamPlace);
      let next: Server = { ...emptyServer, places };
      if (uid) {
        const [profile, progress, checkins, board, requests] = await Promise.all([
          api.myProfile(uid),
          api.myProgress(),
          api.myCheckins(),
          api.leaderboard(),
          api.incomingRequests(),
        ]);
        next = { profile, progress, places, checkins, board, requests };
      }
      // Signed out or switched account while this was loading: a newer refresh is on its way.
      if ((sessionRef.current?.user.id ?? null) !== uid) return;
      setServer(next);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    // Nothing of the last account may show while the next one loads.
    setServer((s) => ({ ...emptyServer, places: s.places }));
    setLastCheckIn(null);
    refresh();
  }, [authReady, userId, refresh]);

  // A guest's progress is kept when they make an account; someone else's account starts clean on this phone.
  useEffect(() => {
    if (!ready || !userId) return;
    setState((s) => {
      if (s.owner === userId) return s;
      if (s.owner === null) return { ...s, owner: userId, guest: false };
      return { ...initial, owner: userId, week: s.week, prefs: { ...initial.prefs, light: s.prefs.light } };
    });
  }, [ready, userId]);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then(async (raw) => {
        let kept = (raw ? JSON.parse(raw) : {}) as Partial<RoamState>;
        if (!raw) {
          // First start since the app became Bua: the streak and quiz XP earned before carry over.
          const old = JSON.parse((await AsyncStorage.getItem(OLD_KEY)) ?? "{}") as { streak?: number; quizDay?: string | null; quizXp?: number; interests?: string[] };
          kept = {
            ...(old.streak && old.quizDay ? { streak: old.streak, streakDay: old.quizDay } : {}),
            ...(old.quizXp ? { xp: old.quizXp } : {}),
            ...(old.interests?.length ? { interests: old.interests } : {}),
          };
        }
        const saved = { ...initial, ...kept };
        // The Swift Hare badge became Swift Puffin with the mascot; journeys saved before then keep it under the new name.
        const held = saved.badges.map((b) => (b === "swift-hare" ? "swift-puffin" : b));
        // "English only" replaced the old Irish place names switch: a journey that had that switched off starts in English.
        const old = (kept.prefs ?? {}) as Partial<RoamState["prefs"]> & { gaeilge?: boolean };
        const prefs = {
          location: old.location ?? initial.prefs.location,
          reminder: old.reminder ?? initial.prefs.reminder,
          english: old.english ?? old.gaeilge === false,
          light: old.light ?? initial.prefs.light,
        };
        // A journey saved before streak freezes counts its streak from the last quiz day. Days missed while the app
        // was closed are settled now: a freeze covers each one, or the streak ends.
        const settled = settleStreak(
          { streak: saved.streak, freezes: saved.freezes, streakDay: kept.streakDay === undefined ? saved.quizDay : saved.streakDay },
          dayKey(new Date()),
        );
        const loaded: RoamState = {
          ...saved,
          streak: settled.streak,
          freezes: settled.freezes,
          streakDay: settled.streakDay,
          streakNote: settled.note ?? saved.streakNote,
          handle: typeof saved.handle === "string" && !handleProblem(saved.handle) ? tidyHandle(saved.handle) : initial.handle,
          name: typeof saved.name === "string" && !nameProblem(saved.name) ? tidyName(saved.name) : initial.name,
          // A journey saved before words and right answers were counted starts from what it can still show.
          words: typeof kept.words === "number" ? kept.words : saved.wordDay ? 1 : 0,
          rightAnswers: typeof kept.rightAnswers === "number" ? kept.rightAnswers : runFits(saved.lastQuiz) && saved.quizDay ? summarize(saved.lastQuiz).score : 0,
          county: county(saved.county) ? saved.county : initial.county,
          // A result saved before the questions changed daily doesn't say which questions it answered: the day opens again.
          lastQuiz: runFits(saved.lastQuiz) ? saved.lastQuiz : initial.lastQuiz,
          quizDay: runFits(saved.lastQuiz) ? saved.quizDay : null,
          prefs,
          badges: held,
        };
        const due = tallyBadges({ streak: loaded.streak, words: loaded.words, right: loaded.rightAnswers }, loaded.badges);
        setState(turnWeek({ ...loaded, badges: [...loaded.badges, ...due] }, new Date()));
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, [ready, state]);

  // The look follows the saved choice from the first frame the app draws, and at once when the switch is pressed.
  const light = state.prefs.light;
  useLayoutEffect(() => {
    if (ready) colorScheme.set(light ? "light" : "dark");
  }, [ready, light]);

  // Whatever earns XP also counts toward this week's boards; spending XP takes nothing off the week.
  const update = useCallback(
    (change: (s: RoamState) => RoamState) =>
      setState((s) => {
        const next = change(s);
        return next.xp > s.xp ? { ...next, weekXp: next.weekXp + next.xp - s.xp } : next;
      }),
    [],
  );

  // Real places, in the order the app offers them. Published before any screen below draws.
  const places = useMemo(() => publishPlaces(server.places, here, state.county), [server.places, here, state.county]);

  // What the server knows and what the phone knows, as the one journey the screens show.
  const journey = useMemo(() => {
    const byId = new Map(places.map((p) => [p.id, p]));
    const visitedAt: Record<string, string> = {};
    const visited: string[] = [];
    for (const c of server.checkins) {
      const name = countyNameOf(c.county_code);
      if (visitedAt[name]) continue;
      visitedAt[name] = byId.get(c.place_id)?.title ?? "a check-in";
      visited.push(name);
    }
    for (const code of server.progress?.counties ?? []) if (!visited.includes(countyNameOf(code))) visited.push(countyNameOf(code));
    const completed = [...new Set(server.checkins.map((c) => c.place_id))];
    const lore = completed.filter((id) => byId.get(id)?.category === "lore").length;
    const last = server.checkins[server.checkins.length - 1];
    const others = server.board.filter((r) => !r.is_me);
    const leagueXp = server.progress?.xp ?? 0;
    return {
      place: (id: string) => byId.get(id),
      completed,
      checkInDay: last ? dayKey(new Date(last.created_at)) : null,
      stamped: [...state.stamped.filter((n) => !visited.includes(n)), ...visited],
      stampedAt: { ...state.stampedAt, ...visitedAt },
      badges: [...new Set([...state.badges, ...(server.progress?.badges ?? []), ...mapBadges(visited, lore)])],
      leagueXp,
      xp: Math.max(0, leagueXp + state.xp),
      name: server.profile?.display_name ?? (session?.user.user_metadata?.display_name as string | undefined) ?? state.name,
      friendCode: server.profile?.friend_code ?? "",
      boardFriends: others.map(toFriend),
      incomingList: server.requests.map((r, i) => person(r.requester, r.display_name, i)),
    };
  }, [places, server, session, state.stamped, state.stampedAt, state.badges, state.xp, state.name]);
  const view = useRef(journey);
  view.current = journey;

  const actions = useMemo(
    () => ({
      finishOnboarding: () => update((s) => ({ ...s, onboarded: true })),
      finishTour: (home: string) => {
        const reward = tourRewards(home, view.current.stamped, view.current.badges);
        update((s) => {
          const r = tourRewards(home, [...view.current.stamped, ...s.stamped], s.badges);
          return {
            ...s,
            onboarded: true,
            county: county(home) ? home : s.county,
            xp: s.xp + r.xp,
            stamped: r.newStamp ? [...s.stamped, home] : s.stamped,
            stampedAt: r.newStamp ? { ...s.stampedAt, [home]: TOUR_WHERE } : s.stampedAt,
            badges: r.newBadge ? [...s.badges, TOUR_BADGE] : s.badges,
          };
        });
        return reward;
      },
      seeRecap: () => update((s) => (s.recapSeen ? s : { ...s, recapSeen: true })),
      continueAsGuest: () => update((s) => ({ ...s, guest: true })),
      signOut: async () => {
        // "local" ends the session on this phone even with no signal.
        await supabase.auth.signOut({ scope: "local" });
        update((s) => ({ ...s, guest: false }));
      },
      // Only the look of the app stays, since it belongs to the phone and not to the account.
      deleteAccount: async () => {
        const uid = sessionRef.current?.user.id;
        if (uid) await api.deleteAccount(uid);
        await AsyncStorage.multiRemove([KEY, OLD_KEY]).catch(() => {});
        setState((s) => ({ ...initial, week: s.week, prefs: { ...initial.prefs, light: s.prefs.light } }));
      },
      toggleInterest: (name: string) => update((s) => ({ ...s, interests: toggle(s.interests, name) })),
      toggleFocus: (name: string) => update((s) => ({ ...s, trailFocus: toggle(s.trailFocus, name) })),
      setPref: (key: keyof RoamState["prefs"], value: boolean) =>
        update((s) => ({ ...s, prefs: { ...s.prefs, [key]: value } })),
      addXp: (amount: number) => update((s) => ({ ...s, xp: s.xp + amount })),
      setCounty: (name: string) => update((s) => (county(name) ? { ...s, county: name } : s)),
      // A new word arrives each day, and each is collected once.
      collectWord: () => {
        const today = dayKey(new Date());
        const gain = (s: RoamState) =>
          s.wordDay === today ? [] : tallyBadges({ streak: s.streak, words: s.words + 1, right: s.rightAnswers }, s.badges);
        const earned = gain(latest.current);
        update((s) =>
          s.wordDay === today ? s : { ...s, wordDay: today, xp: s.xp + WORD_XP, words: s.words + 1, badges: [...s.badges, ...gain(s)] },
        );
        return earned;
      },
      // Bua's bonus for a finished list: the store checks the list itself, so it is paid once a day and only when earned.
      claimDaily: () =>
        update((s) => {
          const today = dayKey(new Date());
          const ticks = todayTicks({
            quizPlayed: !quizOpen(s.quizDay, today),
            hasStop: !!nextStop(view.current.completed),
            visitedToday: view.current.checkInDay === today,
            english: s.prefs.english,
            wordCollected: s.wordDay === today,
          });
          const bonus = dailyBonus(ticks, s.bonusDay, today);
          return bonus ? { ...s, bonusDay: today, xp: s.xp + bonus } : s;
        }),
      cheer: (id: string) => {
        const today = dayKey(new Date());
        const given = (s: RoamState) => (s.cheerDay === today ? s.cheered : []);
        const paid = cheerReward(given(latest.current), id);
        update((s) => {
          const xp = cheerReward(given(s), id);
          return xp ? { ...s, cheered: [...given(s), id], cheerDay: today, xp: s.xp + xp } : s;
        });
        return paid;
      },
      // XP is added answer by answer while playing; finishing records the run and counts today toward the streak.
      // The quiz is played once a day, so a second finish on the same day changes nothing.
      finishQuiz: (run: QuizRun) =>
        update((s) => {
          const today = dayKey(new Date());
          if (!quizOpen(s.quizDay, today)) return s;
          // Days missed while the app stayed open are settled first, then today counts.
          const settled = settleStreak(s, today);
          const streak = settled.streak + 1;
          const earned = freezeEarned(streak, settled.freezes);
          const rightAnswers = s.rightAnswers + run.results.filter(Boolean).length;
          const held = [...s.badges, ...quizBadges(run, s.badges)];
          return {
            ...s,
            lastQuiz: run,
            weekQuizzes: s.weekQuizzes + 1,
            quizDay: today,
            streak,
            freezes: settled.freezes + earned,
            streakDay: today,
            streakNote: earned ? { kind: "earned", streak, day: today } : (settled.note ?? s.streakNote),
            rightAnswers,
            badges: [...held, ...tallyBadges({ streak, words: s.words, right: rightAnswers }, held)],
          };
        }),
      buyFreeze: () => {
        // Paid from all your XP; the server's part never goes down, so the phone's part carries the cost.
        const league = view.current.leagueXp;
        const ok = canBuyFreeze(league + latest.current.xp, latest.current.freezes);
        update((s) => (canBuyFreeze(league + s.xp, s.freezes) ? { ...s, freezes: s.freezes + 1, xp: s.xp - FREEZE_COST } : s));
        return ok;
      },
      createCircle: (name: string) => {
        if (latest.current.circles.length >= CIRCLE_LIMIT) return null;
        const circle = newCircle(name, Date.now());
        if (circle) update((s) => (s.circles.some((c) => c.id === circle.id) ? s : { ...s, circles: [circle, ...s.circles] }));
        return circle;
      },
      joinCircle: (codeOrLink: string) => {
        const result = tryJoin(latest.current.circles, codeOrLink);
        if (result.ok) update((s) => (s.circles.some((c) => c.id === result.circle.id) ? s : { ...s, circles: [result.circle, ...s.circles] }));
        return result;
      },
      addFriend: async (code: string) => {
        try {
          const result = await api.addFriend(code.trim());
          await refresh();
          return result === "accepted" ? ("accepted" as const) : ("sent" as const);
        } catch (e) {
          throw new Error(describeError((e as Error).message));
        }
      },
      answerRequest: async (id: string, accept: boolean) => {
        await api.respondToRequest(id, accept);
        await refresh();
      },
      removeFriend: async (id: string) => {
        const { error: problem } = await supabase.rpc("remove_friend", { p_other: id });
        if (problem) throw new Error(problem.message);
        await refresh();
      },
      setHandle: (text: string) => {
        const problem = handleProblem(text);
        if (!problem) update((s) => ({ ...s, handle: tidyHandle(text) }));
        return problem;
      },
      setName: (text: string) => {
        const problem = nameProblem(text);
        if (problem) return problem;
        const name = tidyName(text);
        update((s) => ({ ...s, name }));
        const uid = sessionRef.current?.user.id;
        if (uid && view.current.name !== name) {
          setServer((s) => (s.profile ? { ...s, profile: { ...s.profile, display_name: name } } : s));
          api.updateProfile(uid, { display_name: name }).catch((e: Error) => {
            Alert.alert("Your name wasn't saved", describeError(e.message));
            refresh();
          });
        }
        return null;
      },
      leaveCircle: (id: string) => update((s) => ({ ...s, circles: s.circles.filter((c) => c.id !== id) })),
      rejoinCircle: (circle: Circle) =>
        update((s) => (s.circles.some((c) => c.id === circle.id) ? s : { ...s, circles: [circle, ...s.circles] })),
      checkIn: async (p: RoamPlace) => {
        const challenge = (await api.fetchChallenges(p.id))[0];
        if (!challenge) throw new Error("This place has no live challenge right now.");
        const fix = await getFix();
        const result = await api.checkIn({ challengeId: challenge.id, ...fix });
        if (result.status !== "accepted") return result;
        const newStamp = result.new_county && !view.current.stamped.includes(p.county);
        setLastCheckIn({ placeId: p.id, newStamp, stampXp: result.xp_awarded, badgeXp: 0, total: result.xp_awarded, newBadges: result.new_badges });
        setState((s) => ({ ...s, weekXp: s.weekXp + result.xp_awarded }));
        await refresh();
        return result;
      },
    }),
    [update, refresh],
  );

  const today = dayKey(new Date());
  // The app left open past midnight: a missed day is settled as soon as the new day is seen.
  useEffect(() => {
    if (!ready) return;
    update((s) => {
      const settled = settleStreak(s, today);
      return settled.note ? { ...s, streak: settled.streak, freezes: settled.freezes, streakDay: settled.streakDay, streakNote: settled.note } : s;
    });
  }, [ready, today, update]);
  // The app left open past Sunday midnight, or brought back after it: the week closes as soon as the new one is seen.
  useEffect(() => {
    if (!ready) return;
    const check = () => update((s) => turnWeek(s, new Date()));
    check();
    const timer = setInterval(check, 60_000);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [ready, update]);
  const value = useMemo<Roam>(
    () => {
      const cheered = state.cheerDay === today ? state.cheered : [];
      const boardDay = new Date();
      const weekly = (people: Friend[]) => thisWeek(people, boardDay);
      return {
        ...state,
        ...journey,
        ...actions,
        places,
        session,
        hasAccount: !!session,
        signedIn: !!session || state.guest,
        loading,
        error,
        refresh,
        lastCheckIn,
        quizPlayed: !quizOpen(state.quizDay, today),
        wordCollected: state.wordDay === today,
        cheered,
        cheersLeft: cheersLeft(cheered),
        weekly,
      };
    },
    [state, journey, actions, places, session, loading, error, refresh, lastCheckIn, today],
  );
  // The first frame waits for the saved journey, so a returning roamer never sees the welcome screen flash.
  if (!ready || !authReady) return null;
  return <RoamContext.Provider value={value}>{children}</RoamContext.Provider>;
}

export function useRoam(): Roam {
  const roam = useContext(RoamContext);
  if (!roam) throw new Error("useRoam needs RoamProvider above it");
  return roam;
}

/**
 * How the app's text should read. `ga(irish, plain)` gives the Irish wording, or with "English only" on the plain
 * one (nothing when there is none); `plain(text)` passes game text through, taking the Irish out when it is on.
 */
export function useLang() {
  const english = useRoam().prefs.english;
  return useMemo(
    () => ({
      english,
      ga: (irish: string, plain = "") => (english ? plain : irish),
      plain: (text: string) => (english ? inEnglish(text) : text),
    }),
    [english],
  );
}
