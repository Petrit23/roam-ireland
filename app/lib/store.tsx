// Gavin's useRoam() store, now backed by Supabase. Screens keep reading one object; underneath:
//  - from the server (the only source of truth for scores): account, places, check-ins, XP, level,
//    county stamps, badges, friends league. Check-ins go through the check_in() database function (GPS).
//  - on this phone only (AsyncStorage): onboarding, interests, settings, daily trivia + streak, word of
//    the day, cheers. Trivia XP is shown in the quiz but isn't part of the league until the server records it.
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Session } from "@supabase/supabase-js";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import * as api from "./api";
import { COUNTIES, dayKey, type QuizRun, quizOpen } from "./game";
import { getFix } from "./location";
import { type RoamPlace, toRoamPlace } from "./places";
import { supabase } from "./supabase";
import type { Badge, CheckInResult, LeaderboardRow, Profile, Progress } from "./types";

const KEY = "irish-roam:v2";

type Local = {
  onboarded: boolean;
  interests: string[];
  trailFocus: string[];
  prefs: { location: boolean; reminder: boolean; gaeilge: boolean };
  /** The day the quiz was last finished, as 2026-12-19. */
  quizDay: string | null;
  streak: number;
  lastQuiz: QuizRun | null;
  /** XP won in trivia, kept on the phone until the server records quiz results. */
  quizXp: number;
  wordDay: string | null;
  cheered: string[];
};

const initialLocal: Local = {
  onboarded: false,
  interests: [],
  trailFocus: ["Coastal Beacons", "Ancient Stones", "Wild Atlantic"],
  prefs: { location: true, reminder: false, gaeilge: true },
  quizDay: null,
  streak: 0,
  lastQuiz: null,
  quizXp: 0,
  wordDay: null,
  cheered: [],
};

/** What the completion screen shows for the last accepted check-in. */
export type LastCheckIn = {
  placeId: string;
  newStamp: boolean;
  stampXp: number;
  badgeXp: number;
  total: number;
  newBadges: string[];
};

type Server = {
  profile: Profile | null;
  progress: Progress | null;
  places: RoamPlace[];
  checkins: api.MyCheckin[];
  board: LeaderboardRow[];
  badgeList: Badge[];
};

const emptyServer: Server = { profile: null, progress: null, places: [], checkins: [], board: [], badgeList: [] };

export type Roam = Omit<Local, "wordDay" | "lastQuiz"> & {
  ready: boolean;
  loading: boolean;
  error: string | null;
  session: Session | null;
  signedIn: boolean;
  name: string;
  firstName: string;
  friendCode: string;
  xp: number;
  level: number;
  /** County names stamped in the passport, in the order they were first stamped. */
  stamped: string[];
  /** County name → the place where it was first stamped. */
  stampedAt: Record<string, string>;
  /** County name → date it was first stamped (ISO). */
  stampedOn: Record<string, string>;
  badges: string[];
  badgeList: Badge[];
  completed: string[];
  places: RoamPlace[];
  place: (id: string) => RoamPlace | undefined;
  /** The county with the most check-ins, or null before the first one. */
  homeCounty: string | null;
  board: LeaderboardRow[];
  lastQuiz: QuizRun | null;
  quizPlayed: boolean;
  wordCollected: boolean;
  lastCheckIn: LastCheckIn | null;
  refresh: () => Promise<void>;
  finishOnboarding: () => void;
  toggleInterest: (name: string) => void;
  toggleFocus: (name: string) => void;
  setPref: (key: keyof Local["prefs"], value: boolean) => void;
  addXp: (amount: number) => void;
  collectWord: () => void;
  cheer: (id: string) => void;
  finishQuiz: (run: QuizRun) => void;
  /** GPS check-in through the server. Throws on network/permission problems; returns the server's verdict. */
  checkIn: (p: RoamPlace) => Promise<CheckInResult>;
  setName: (name: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const RoamContext = createContext<Roam | null>(null);

function toggle(list: string[], item: string): string[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

function yesterday(today: string): string {
  const d = new Date(`${today}T12:00:00`);
  d.setDate(d.getDate() - 1);
  return dayKey(d);
}

const countyName = (code: string) => COUNTIES.find((c) => c.name.toLowerCase() === code)?.name ?? code;

export function RoamProvider({ children }: { children: ReactNode }) {
  const [local, setLocal] = useState<Local>(initialLocal);
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [server, setServer] = useState<Server>(emptyServer);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastCheckIn, setLastCheckIn] = useState<LastCheckIn | null>(null);
  const sessionRef = useRef<Session | null>(null);
  sessionRef.current = session;

  // Phone-only state.
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setLocal({ ...initialLocal, ...(JSON.parse(raw) as Partial<Local>) });
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(local)).catch(() => {});
  }, [ready, local]);

  // Account.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const refresh = useCallback(async () => {
    const s = sessionRef.current;
    setLoading(true);
    try {
      const [rows, badgeList] = await Promise.all([api.fetchPlaces(), api.fetchBadges()]);
      const places = rows.map(toRoamPlace);
      if (!s) {
        setServer({ ...emptyServer, places, badgeList });
      } else {
        const [profile, progress, checkins, board] = await Promise.all([
          api.myProfile(s.user.id),
          api.myProgress(),
          api.myCheckins(),
          api.leaderboard(),
        ]);
        setServer({ profile, progress, places, checkins, board, badgeList });
      }
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const userId = session?.user.id ?? null;
  useEffect(() => {
    if (authReady) refresh();
  }, [authReady, userId, refresh]);

  const update = useCallback((change: (s: Local) => Local) => setLocal(change), []);

  const derived = useMemo(() => {
    const { profile, progress, places, checkins } = server;
    const byId = new Map(places.map((p) => [p.id, p]));
    const stampedAt: Record<string, string> = {};
    const stampedOn: Record<string, string> = {};
    const order: string[] = [];
    const visitsByCounty = new Map<string, number>();
    for (const c of checkins) {
      const name = countyName(c.county_code);
      visitsByCounty.set(name, (visitsByCounty.get(name) ?? 0) + 1);
      if (!stampedAt[name]) {
        stampedAt[name] = byId.get(c.place_id)?.title ?? "a check-in";
        stampedOn[name] = c.created_at;
        order.push(name);
      }
    }
    // Server counties are authoritative; the check-in order just sorts them.
    const serverCounties = (progress?.counties ?? []).map(countyName);
    const stamped = [...order.filter((n) => serverCounties.includes(n)), ...serverCounties.filter((n) => !order.includes(n))];
    let homeCounty: string | null = null;
    let most = 0;
    for (const [name, n] of visitsByCounty) if (n > most) [homeCounty, most] = [name, n];
    const name = profile?.display_name ?? "Explorer";
    return {
      name,
      firstName: name.split(" ")[0],
      friendCode: profile?.friend_code ?? "",
      xp: progress?.xp ?? 0,
      level: progress?.level ?? 1,
      stamped,
      stampedAt,
      stampedOn,
      badges: progress?.badges ?? [],
      completed: Array.from(new Set(checkins.map((c) => c.place_id))),
      homeCounty,
      place: (id: string) => byId.get(id),
    };
  }, [server]);

  const actions = useMemo(
    () => ({
      finishOnboarding: () => update((s) => ({ ...s, onboarded: true })),
      toggleInterest: (name: string) => update((s) => ({ ...s, interests: toggle(s.interests, name) })),
      toggleFocus: (name: string) => update((s) => ({ ...s, trailFocus: toggle(s.trailFocus, name) })),
      setPref: (key: keyof Local["prefs"], value: boolean) => update((s) => ({ ...s, prefs: { ...s.prefs, [key]: value } })),
      addXp: (amount: number) => update((s) => ({ ...s, quizXp: s.quizXp + amount })),
      collectWord: () => update((s) => ({ ...s, wordDay: dayKey(new Date()) })),
      cheer: (id: string) => update((s) => ({ ...s, cheered: toggle(s.cheered, id) })),
      // Played once a day; a second finish on the same day changes nothing.
      finishQuiz: (run: QuizRun) =>
        update((s) => {
          const today = dayKey(new Date());
          if (!quizOpen(s.quizDay, today)) return s;
          const streak = s.quizDay === yesterday(today) ? s.streak + 1 : 1;
          return { ...s, lastQuiz: run, quizDay: today, streak };
        }),
      checkIn: async (p: RoamPlace): Promise<CheckInResult> => {
        const challenges = await api.fetchChallenges(p.id);
        const challenge = challenges[0];
        if (!challenge) throw new Error("This place has no live challenge right now.");
        const fix = await getFix();
        const result = await api.checkIn({ challengeId: challenge.id, ...fix });
        if (result.status === "accepted") {
          setLastCheckIn({
            placeId: p.id,
            newStamp: result.new_county,
            stampXp: result.xp_awarded,
            badgeXp: 0,
            total: result.xp_awarded,
            newBadges: result.new_badges,
          });
          await refresh();
        }
        return result;
      },
      setName: async (name: string) => {
        const s = sessionRef.current;
        if (!s) return;
        await api.updateProfile(s.user.id, { display_name: name });
        await refresh();
      },
      signOut: async () => {
        await supabase.auth.signOut();
        setLastCheckIn(null);
      },
    }),
    [update, refresh],
  );

  const today = dayKey(new Date());
  const value = useMemo<Roam>(
    () => ({
      ...local,
      ...derived,
      ...actions,
      ready,
      loading,
      error,
      session,
      signedIn: Boolean(session),
      places: server.places,
      board: server.board,
      badgeList: server.badgeList,
      quizPlayed: !quizOpen(local.quizDay, today),
      wordCollected: local.wordDay === today,
      lastCheckIn,
      refresh,
    }),
    [local, derived, actions, ready, loading, error, session, server, today, lastCheckIn, refresh],
  );

  // The first frame waits for saved settings and the account, so nobody sees the welcome screen flash.
  if (!ready || !authReady) return null;
  return <RoamContext.Provider value={value}>{children}</RoamContext.Provider>;
}

export function useRoam(): Roam {
  const roam = useContext(RoamContext);
  if (!roam) throw new Error("useRoam needs RoamProvider above it");
  return roam;
}
