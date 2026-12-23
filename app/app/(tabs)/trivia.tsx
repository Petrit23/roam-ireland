import { router, useIsFocused } from "expo-router";
import { useEffect, useState, useMemo } from "react";
import { Platform, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";

import { Glyph } from "@/components/roam/Glyph";
import { Icon } from "@/components/roam/Icon";
import { QuizMap } from "@/components/roam/QuizMap";
import { T } from "@/components/roam/T";
import { PillButton, TopBar } from "@/components/roam/ui";
import { answerXp, dayKey, type PinResult, pinResult, QUESTION_SECONDS, questionsFor, QUIZ_LENGTH, quizOpen, quizStops, runQuestions, summarize, untilTomorrow } from "@/lib/game";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useLang, useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const BAR = 44;
/** The room kept for the card under the whole island; a longer card scrolls. */
const CARD = 264;

export default function TriviaScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const roam = useRoam();
  const lang = useLang();
  const focused = useIsFocused();
  const { height: windowHeight } = useWindowDimensions();

  // The quiz waits on its start panel until "Start quiz" is pressed, so nobody is put on the clock by opening the tab.
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(QUESTION_SECONDS);
  // null while the question is open; then whether the pin hit, missed or never came before the time ran out.
  const [outcome, setOutcome] = useState<"hit" | "miss" | "late" | null>(null);
  // Where the pin fell, and how it did.
  const [pinned, setPinned] = useState<(PinResult & { x: number; y: number }) | null>(null);
  const [earned, setEarned] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [seconds, setSeconds] = useState<number[]>([]);
  const [sessionXp, setSessionXp] = useState(0);

  // Once today's quiz is done the screen counts down to midnight, and opens tomorrow's quiz when it gets there.
  const [now, setNow] = useState(() => new Date());
  const done = !quizOpen(roam.quizDay, dayKey(now));
  useEffect(() => {
    if (!focused) return;
    setNow(new Date());
    if (!done) return;
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [focused, done]);

  // Today's six are fixed when "Start quiz" is pressed, so a quiz played across midnight keeps its own questions.
  const [playDay, setPlayDay] = useState(() => dayKey(new Date()));
  const questions = useMemo(() => questionsFor(playDay), [playDay]);
  const q = questions[index];
  const last = index === questions.length - 1;
  const open = outcome === null;

  const dropPin = (x: number, y: number) => {
    if (!open) return;
    const result = pinResult(q.county, x, y);
    setPinned({ x, y, ...result });
    answer(result.hit ? "hit" : "miss");
  };

  const answer = (how: "hit" | "miss" | "late") => {
    if (!open) return;
    const correct = how === "hit";
    const xp = answerXp(correct, timeLeft);
    if (correct) success();
    else tick();
    setOutcome(how);
    setEarned(xp);
    setResults((r) => [...r, correct]);
    setSeconds((s) => [...s, QUESTION_SECONDS - Math.max(0, timeLeft)]);
    setSessionXp((x) => x + xp);
    if (xp > 0) roam.addXp(xp);
  };

  // The clock only runs while this tab is in front and the question is still open.
  useEffect(() => {
    if (!started || !focused || !open || done) return;
    const id = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearInterval(id);
  }, [started, focused, open, index, done]);

  useEffect(() => {
    if (timeLeft <= 0 && open && !done) answer("late");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft]);

  const next = () => {
    if (last) {
      roam.finishQuiz({ results, seconds, xp: sessionXp, day: playDay });
      router.push("/trivia-summary");
      setResults([]);
      setSeconds([]);
      setSessionXp(0);
      setIndex(0);
      setStarted(false);
    } else {
      setIndex((i) => i + 1);
    }
    setOutcome(null);
    setPinned(null);
    setTimeLeft(QUESTION_SECONDS);
  };

  const urgent = timeLeft <= 5;
  const barTint = urgent ? "bg-destructive" : timeLeft <= 9 ? "bg-gold" : "bg-primary";
  const correct = outcome === "hit";
  const score = summarize(roam.lastQuiz);
  const playing = started && !done;

  // Bua waits where the last question left him (out at sea before the first) so he cannot give the answer away,
  // and flies to the county once it is answered. A finished quiz shows the whole lap at dusk, with him home asleep on his rock.
  const stops = done ? quizStops(runQuestions(roam.lastQuiz), roam.lastQuiz.results, null) : quizStops(questions, results, null);
  const at = done || !started ? -1 : open ? index - 1 : index;

  const top = insets.top + 8;
  const bottom = Platform.OS === "web" ? clearance : Platform.OS === "ios" ? insets.bottom + 64 : 8;
  // The card keeps to the lower part of the screen; the whole island fits in the map left above it.
  const cardMax = Math.round(Math.min(CARD, windowHeight * 0.6));
  const region = { top: top + BAR + 4, bottom: windowHeight - bottom - cardMax - 8 };

  return (
    <View className="flex-1 bg-background">
      <QuizMap stops={stops} at={at} region={region} round={index} pin={playing ? pinned : null} onPin={playing && open ? dropPin : undefined} resting={done} />

      <View pointerEvents="box-none" style={[readable, { paddingTop: top, paddingHorizontal: 16 }]}>
        <TopBar />
      </View>

      <View style={[readable, { position: "absolute", left: 0, right: 0, bottom, paddingHorizontal: 12 }]}>
        <View className="overflow-hidden rounded-hero border border-border bg-card/90" style={{ maxHeight: cardMax }}>
          <ScrollView alwaysBounceVertical={false} contentContainerStyle={{ padding: 16, gap: 12 }}>
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-1 flex-row items-center gap-1.5">
                <Glyph name="harp" size={14} color={c.gold} />
                <T v="label" className="flex-1 text-primary" numberOfLines={1}>
                  {playing ? `Question ${index + 1} of ${QUIZ_LENGTH}` : lang.ga("Tráth na gCeist", "Daily quiz")}
                </T>
              </View>
              <View className="flex-row items-center gap-1 rounded-full border border-gold/30 bg-gold-container px-2.5 py-1">
                <Icon name="auto_awesome" size={14} color={c.gold} filled />
                <T v="mono" className="text-gold">
                  +{done ? roam.lastQuiz.xp : sessionXp} XP
                </T>
              </View>
              {playing ? (
                <View
                  className={cn(
                    "flex-row items-center gap-1 rounded-full border px-2.5 py-1",
                    urgent ? "border-destructive/40 bg-danger-container" : "border-gold/30 bg-gold-container",
                  )}
                  accessible
                  accessibilityLabel={`${Math.max(0, timeLeft)} seconds left`}
                >
                  <Icon name="timer" size={14} color={urgent ? c.dangerSoft : c.gold} />
                  <T v="mono" className={urgent ? "text-danger-soft" : "text-gold"}>
                    {Math.max(0, timeLeft)}s
                  </T>
                </View>
              ) : null}
            </View>

            {done ? (
              <>
                <View className="flex-row items-center gap-3">
                  <View
                    className="min-h-[64px] w-[64px] items-center justify-center rounded-full border-2 border-gold bg-gold-container"
                    accessible
                    accessibilityLabel={`Today's score: ${score.score} out of ${score.total}`}
                  >
                    <T v="titleLg" className="text-gold">
                      {score.score}
                    </T>
                    <T v="label" className="text-gold">
                      of {score.total}
                    </T>
                  </View>
                  <View className="flex-1 gap-0.5">
                    <T v="titleLg">Bua is resting</T>
                    <T className="text-muted-foreground">Today's journey is done. He's back on his rock until morning.</T>
                  </View>
                </View>
                <View className="flex-row items-center gap-2 rounded-2xl border border-border bg-surface-low px-4 py-3" accessible>
                  <Icon name="timer" size={18} color={c.gold} />
                  <T v="labelLg" className="flex-1">
                    Tomorrow's journey in
                  </T>
                  <T v="mono" className="text-gold">
                    {untilTomorrow(now)}
                  </T>
                </View>
                <PillButton size="md" label="See your results" trailingIcon="arrow_forward" onPress={() => router.push("/trivia-summary")} />
              </>
            ) : !started ? (
              <>
                <View className="flex-row items-center gap-3">
                  <View className="h-[52px] w-[52px] items-center justify-center rounded-full border border-gold/30 bg-gold-container">
                    <Icon name="timer" size={24} color={c.gold} />
                  </View>
                  <View className="flex-1 gap-0.5">
                    <T v="titleLg">Ready when you are</T>
                    <T className="text-muted-foreground">
                      {QUIZ_LENGTH} questions, {QUESTION_SECONDS} seconds each. Tap the right county on the map and Bua flies there. Pinch
                      or use + and − to zoom. One go a day.
                    </T>
                  </View>
                </View>
                <PillButton
                  size="md"
                  label="Start quiz"
                  trailingIcon="arrow_forward"
                  onPress={() => {
                    tick();
                    setPlayDay(dayKey(new Date()));
                    setTimeLeft(QUESTION_SECONDS);
                    setStarted(true);
                  }}
                />
              </>
            ) : (
              <>
                {open ? (
                  <>
                    <View className="h-[8px] overflow-hidden rounded-full bg-surface-highest">
                      <View className={cn("h-full rounded-full", barTint)} style={{ width: `${Math.max(0, (timeLeft / QUESTION_SECONDS) * 100)}%` }} />
                    </View>
                    <View className="gap-1">
                      <T v="label" className="text-primary">
                        {q.category}
                      </T>
                      <T v="titleLg">{q.question}</T>
                    </View>
                    <View className="flex-row items-center gap-2">
                      <Icon name="location_on" size={18} color={c.gold} filled />
                      <T v="labelLg" className="flex-1 text-gold">
                        Tap the county on the map to drop your pin
                      </T>
                    </View>
                  </>
                ) : null}

                {open ? null : (
                  <View className="gap-2">
                    <View className="flex-row items-center justify-between gap-2">
                      <T v="titleMd" className={cn("flex-1", correct ? "text-primary" : "text-destructive")}>
                        {correct ? `Bullseye! +${earned} XP` : pinned ? `${pinned.km} km off` : "Time's up!"}
                      </T>
                      <T v="label" className="text-muted-foreground">
                        {correct ? (earned > 20 ? "Speed bonus +10" : "Correct") : "0 XP"}
                      </T>
                    </View>
                    <T v="labelLg">
                      {correct ? `That's Co. ${q.county}.` : pinned ? `You pinned Co. ${pinned.guess}. It's Co. ${q.county}.` : `It's Co. ${q.county}.`}
                    </T>
                    <T className="text-muted-foreground">{q.fact}</T>
                    <PillButton
                      size="md"
                      label={last ? "See Results & Badge" : "Next question"}
                      trailingIcon="arrow_forward"
                      onPress={next}
                    />
                  </View>
                )}
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </View>
  );
}
