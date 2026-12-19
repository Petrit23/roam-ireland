import { router, useIsFocused } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { Glyph } from "@/components/roam/Glyph";
import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { Panel, PillButton, TopBar, useTabInsets } from "@/components/roam/ui";
import { answerXp, QUESTION_SECONDS, QUESTIONS, summarize } from "@/lib/game";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const letters = ["A", "B", "C", "D"];

export default function TriviaScreen() {
  const c = useThemeColors();
  const pad = useTabInsets();
  const roam = useRoam();
  const focused = useIsFocused();

  const [index, setIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(QUESTION_SECONDS);
  // null while the question is open; the chosen option, or -1 when the time ran out.
  const [picked, setPicked] = useState<number | null>(null);
  const [earned, setEarned] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [seconds, setSeconds] = useState<number[]>([]);
  const [sessionXp, setSessionXp] = useState(0);

  const q = QUESTIONS[index];
  const last = index === QUESTIONS.length - 1;
  const open = picked === null;

  const answer = (choice: number) => {
    if (!open) return;
    const correct = choice === q.answer;
    const xp = answerXp(correct, timeLeft);
    if (correct) success();
    else tick();
    setPicked(choice);
    setEarned(xp);
    setResults((r) => [...r, correct]);
    setSeconds((s) => [...s, QUESTION_SECONDS - Math.max(0, timeLeft)]);
    setSessionXp((x) => x + xp);
    if (xp > 0) roam.addXp(xp);
  };

  // The clock only runs while this tab is in front and the question is still open.
  useEffect(() => {
    if (!focused || !open || roam.quizPlayed) return;
    const id = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearInterval(id);
  }, [focused, open, index, roam.quizPlayed]);

  useEffect(() => {
    if (timeLeft <= 0 && open && !roam.quizPlayed) answer(-1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft]);

  const next = () => {
    if (last) {
      roam.finishQuiz({ results, seconds, xp: sessionXp });
      router.push("/trivia-summary");
      setResults([]);
      setSeconds([]);
      setSessionXp(0);
      setIndex(0);
    } else {
      setIndex((i) => i + 1);
    }
    setPicked(null);
    setTimeLeft(QUESTION_SECONDS);
  };

  const urgent = timeLeft <= 5;
  const barTint = urgent ? "bg-destructive" : timeLeft <= 9 ? "bg-gold" : "bg-primary";
  const correct = picked !== null && picked === q.answer;
  const done = roam.quizPlayed;
  const prev = roam.lastQuiz ?? { results: [], seconds: [], xp: 0 };
  const score = summarize(prev);

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[readable, { padding: 16, paddingTop: pad.top + 8, paddingBottom: pad.bottom + 16, gap: 16 }]}
    >
      <TopBar />

      <Panel className="gap-3">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-1 gap-0.5">
            <View className="flex-row items-center gap-1.5">
              <Glyph name="harp" size={16} color={c.gold} />
              <T v="label" className="text-primary">
                Tráth na gCeist · Daily Challenge
              </T>
            </View>
            <T v="headline">Éire Lore Quiz</T>
            <T v="label" className="text-muted-foreground">
              10 timed questions · Earn XP & badges
            </T>
          </View>
          <View className="flex-row items-center gap-1 rounded-full border border-gold/30 bg-gold-container px-2.5 py-1">
            <Icon name="auto_awesome" size={14} color={c.gold} filled />
            <T v="mono" className="text-gold">
              +{done ? prev.xp : sessionXp} XP
            </T>
          </View>
        </View>
      </Panel>

      {done ? (
        <Panel className="gap-4">
          <View className="flex-row items-center gap-3">
            <View className="h-[52px] w-[52px] items-center justify-center rounded-full border border-primary/40 bg-primary-container">
              <Icon name="check" size={24} color={c.primary} />
            </View>
            <View className="flex-1 gap-0.5">
              <T v="titleLg">Today's quiz is done</T>
              <T className="text-muted-foreground">
                You scored {score.score}/{score.total}. A fresh quiz arrives tomorrow.
              </T>
            </View>
          </View>
          <PillButton size="md" label="See your results" trailingIcon="arrow_forward" onPress={() => router.push("/trivia-summary")} />
        </Panel>
      ) : (
      <Panel className="gap-3">
        <View className="flex-row items-center justify-between">
          <T v="mono">
            Question {index + 1} / {QUESTIONS.length}
          </T>
          <View
            className={cn(
              "flex-row items-center gap-1 rounded-full border px-2.5 py-1",
              urgent ? "border-destructive/40 bg-danger-container" : "border-gold/30 bg-gold-container",
            )}
            accessibilityLabel={`${Math.max(0, timeLeft)} seconds left`}
          >
            <Icon name="timer" size={14} color={urgent ? c.dangerSoft : c.gold} />
            <T v="mono" className={urgent ? "text-danger-soft" : "text-gold"}>
              {Math.max(0, timeLeft)}s
            </T>
          </View>
        </View>
        <View className="h-[8px] overflow-hidden rounded-full bg-surface-highest">
          <View
            className={cn("h-full rounded-full", barTint)}
            style={{ width: `${Math.max(0, (timeLeft / QUESTION_SECONDS) * 100)}%` }}
          />
        </View>
        <View className="flex-row gap-1">
          {QUESTIONS.map((item, i) => (
            <View
              key={item.question}
              className={cn(
                "h-[6px] flex-1 rounded-full",
                results[i] === true
                  ? "bg-primary"
                  : results[i] === false
                    ? "bg-destructive"
                    : i === index
                      ? "bg-gold"
                      : "bg-surface-highest",
              )}
            />
          ))}
        </View>

        <View className="gap-1 pt-1">
          <T v="label" className="text-primary">
            {q.category}
          </T>
          <T v="titleLg">{q.question}</T>
        </View>

        <View className="gap-2">
          {q.options.map((option, i) => {
            const isAnswer = !open && i === q.answer;
            const isMiss = !open && i === picked && !correct;
            return (
              <Pressable
                key={option}
                accessibilityRole="button"
                accessibilityLabel={`${letters[i]}. ${option}`}
                disabled={!open}
                onPress={() => answer(i)}
                className={cn(
                  "min-h-[52px] flex-row items-center gap-3 rounded-card border px-3 py-2",
                  isAnswer
                    ? "border-primary bg-primary"
                    : isMiss
                      ? "border-destructive bg-danger-container"
                      : "border-border bg-surface-high active:border-primary",
                )}
              >
                <View
                  className={cn(
                    "h-[28px] w-[28px] items-center justify-center rounded-full border",
                    isAnswer ? "border-primary-foreground/30" : "border-border bg-card",
                  )}
                >
                  <T v="mono" className={isAnswer ? "text-primary-foreground" : isMiss ? "text-danger-soft" : "text-primary"}>
                    {letters[i]}
                  </T>
                </View>
                <T v="labelLg" className={cn("flex-1", isAnswer ? "text-primary-foreground" : isMiss ? "text-danger-soft" : "")}>
                  {option}
                </T>
              </Pressable>
            );
          })}
        </View>

        {open ? null : (
          <View className="gap-2 rounded-card border border-border bg-surface-low p-3">
            <View className="flex-row items-center justify-between gap-2">
              <T v="titleMd" className={correct ? "text-primary" : "text-destructive"}>
                {correct ? `Maith thú! +${earned} XP` : picked === -1 ? "Time's up!" : "Not quite!"}
              </T>
              <T v="label" className="text-muted-foreground">
                {correct ? (earned > 20 ? "Speed bonus +10" : "Correct") : "0 XP"}
              </T>
            </View>
            <T className="text-muted-foreground">{q.fact}</T>
            <PillButton
              size="md"
              label={last ? "See Results & Badge" : "Next Question"}
              trailingIcon="arrow_forward"
              onPress={next}
            />
          </View>
        )}
      </Panel>
      )}
    </ScrollView>
  );
}
