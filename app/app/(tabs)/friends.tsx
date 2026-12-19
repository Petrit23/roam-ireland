import { router } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Pressable, ScrollView, Share, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";

import { Glyph } from "@/components/roam/Glyph";
import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { Avatar, finnCelebrate, initialsOf, Panel, PillButton, SectionTitle, toneClasses as tones, TopBar, useTabInsets } from "@/components/roam/ui";
import { useToast } from "@/components/ui/Toast";
import * as api from "@/lib/api";
import { formatNumber, summarize, type Tone } from "@/lib/game";
import { describeError } from "@/lib/messages";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useRoam } from "@/lib/store";
import { type as typeScale } from "@/components/roam/T";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Row = { id: string; rank: number; initials: string; name: string; short: string; meta: string; quiz: string; xp: number; tone: Tone; you: boolean };

export default function FriendsScreen() {
  const c = useThemeColors();
  const pad = useTabInsets();
  const roam = useRoam();
  const toast = useToast();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [requests, setRequests] = useState<{ requester: string; display_name: string }[]>([]);

  const { refresh, signedIn } = roam;
  const loadRequests = useCallback(() => {
    if (!signedIn) return;
    api.incomingRequests().then(setRequests).catch(() => setRequests([]));
  }, [signedIn]);
  useFocusEffect(
    useCallback(() => {
      loadRequests();
      refresh();
    }, [loadRequests, refresh]),
  );

  const quiz = roam.lastQuiz ? summarize(roam.lastQuiz) : null;
  const palette: Tone[] = ["gold", "info", "mint", "goldSoft", "pine"];
  const rows: Row[] = roam.board.map((b, i) => {
    const short = b.is_me ? `${b.display_name.split(" ")[0]} (You)` : b.display_name;
    return {
      id: b.user_id,
      rank: i + 1,
      initials: initialsOf(b.display_name),
      name: b.is_me ? `${b.display_name} (You)` : b.display_name,
      short,
      meta: `${b.counties} ${b.counties === 1 ? "county" : "counties"} · ${b.places} ${b.places === 1 ? "place" : "places"}`,
      quiz: b.is_me && quiz ? `${quiz.score}/${quiz.total} · ${roam.streak}d` : "",
      xp: Number(b.xp),
      tone: b.is_me ? "primary" : palette[i % palette.length],
      you: b.is_me,
    };
  });
  const me = rows.find((r) => r.you);
  const podium = [rows[1], rows[0], rows[2]].filter((r): r is Row => Boolean(r));

  const open = (r: Row) => router.push(r.you ? "/profile" : `/friend/${r.id}`);

  const invite = async () => {
    try {
      await Share.share({ message: `Join me on Irish Roam and add my friend code: ${roam.friendCode}` });
    } catch {
      toast.show({ message: `Your code is ${roam.friendCode}` });
    }
  };

  const add = async () => {
    if (!code.trim()) return;
    setBusy(true);
    try {
      const r = await api.addFriend(code.trim());
      toast.show({ message: r === "accepted" ? "You're now friends" : "Friend request sent" });
      setCode("");
      await refresh();
    } catch (e) {
      Alert.alert("Add friend", describeError((e as Error).message));
    } finally {
      setBusy(false);
    }
  };

  const respond = async (requester: string, accept: boolean) => {
    try {
      await api.respondToRequest(requester, accept);
      loadRequests();
      await refresh();
    } catch (e) {
      Alert.alert("Friends", describeError((e as Error).message));
    }
  };

  if (!roam.signedIn) {
    return (
      <ScrollView
        className="flex-1 bg-background"
        contentContainerStyle={[readable, { padding: 16, paddingTop: pad.top + 8, paddingBottom: pad.bottom + 16, gap: 24 }]}
      >
        <TopBar />
        <Panel className="items-center gap-3 py-6">
          <Avatar source={finnCelebrate} size={72} />
          <T v="headline" className="text-center">
            Emerald League
          </T>
          <T className="text-center text-muted-foreground">Sign in to add friends with a code and race them around the 32 counties.</T>
          <PillButton size="md" label="Sign in or create account" onPress={() => router.push("/sign-in")} />
        </Panel>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[readable, { padding: 16, paddingTop: pad.top + 8, paddingBottom: pad.bottom + 16, gap: 24 }]}
    >
      <View className="gap-4">
        <TopBar />
        <Panel className="flex-row items-center gap-3">
          <Avatar source={finnCelebrate} size={60} />
          <View className="flex-1">
            <View className="flex-row items-center gap-1.5">
              <Glyph name="shamrock" size={14} color={c.primary} />
              <T v="label" className="text-primary">
                Sraith na gCairde
              </T>
            </View>
            <T v="headline">Emerald League</T>
            <T v="italic" className="text-muted-foreground" style={{ fontSize: 12, lineHeight: 16 }}>
              You and your friends · All-time XP
            </T>
          </View>
          <View className="flex-row items-center gap-1 rounded-full border border-gold/30 bg-gold-container px-2.5 py-1">
            <Icon name="auto_awesome" size={14} color={c.gold} filled />
            <T v="mono" className="text-gold">
              #{me?.rank ?? "–"}
            </T>
          </View>
        </Panel>
      </View>

      <View className="flex-row items-end gap-2">
        {podium.map((r, i) => {
          const first = i === 1;
          return (
            <Pressable
              key={r.id}
              accessibilityRole="link"
              accessibilityLabel={`Number ${r.rank}: ${r.short}, ${formatNumber(r.xp)} XP. Open profile`}
              onPress={() => open(r)}
              className={cn(
                "flex-1 items-center gap-1 rounded-hero border bg-card px-2 active:bg-surface-high",
                first ? "border-gold/50 bg-surface-high py-5" : r.you ? "border-primary/40 py-3" : "border-info/40 py-3",
              )}
            >
              {first ? (
                <View className="absolute right-3 top-3">
                  <Glyph name="spark" size={9} color={c.gold} />
                </View>
              ) : null}
              <View className={cn("h-[48px] w-[48px] items-center justify-center rounded-full", first ? "bg-gold" : tones[r.tone][0])}>
                {first ? (
                  <Glyph name="crown" size={24} color={c.goldForeground} />
                ) : (
                  <T v="titleMd" className={tones[r.tone][1]}>
                    {r.initials}
                  </T>
                )}
              </View>
              <T v="labelLg" className="text-center">
                {r.short}
              </T>
              <T v="mono" className={first ? "text-gold" : "text-primary"}>
                {formatNumber(r.xp)} XP
              </T>
              <T v="label" className="text-muted-foreground" style={{ fontFamily: "Inter_400Regular" }}>
                {r.meta.split(" · ")[0]}
              </T>
            </Pressable>
          );
        })}
      </View>

      <Panel className="flex-row items-center gap-3 p-3">
        <View className="h-[44px] w-[44px] items-center justify-center rounded-full border border-gold/40 bg-gold-container">
          <Icon name="quiz" size={20} color={c.gold} filled />
        </View>
        <View className="flex-1 gap-0.5">
          <View className="flex-row flex-wrap items-center gap-1.5">
            <T v="labelLg">Tráth na gCeist</T>
            <View className="rounded-full border border-primary/40 bg-primary-container px-1.5 py-0.5">
              <T v="monoSm" className="text-primary">
                {quiz ? `${quiz.score}/${quiz.total} ${roam.quizPlayed ? "today" : "last"}` : "New"}
              </T>
            </View>
          </View>
          <T v="label" className="text-muted-foreground">
            {roam.streak}d streak · {roam.quizPlayed ? "Played today" : "Today's quiz is open"}
          </T>
        </View>
        {roam.quizPlayed ? (
          <PillButton size="md" tone="quiet" className="gap-1 px-3" label="Summary" trailingIcon="arrow_forward" onPress={() => router.push("/trivia-summary")} />
        ) : (
          <PillButton size="md" tone="quiet" className="gap-1 px-3" label="Play" trailingIcon="arrow_forward" onPress={() => router.navigate("/trivia")} />
        )}
      </Panel>

      <View className="gap-3">
        <SectionTitle
          title="Standings"
          trailing={
            <T v="mono" className="text-gold">
              All-time XP
            </T>
          }
        />
        <Panel className="gap-2 p-3">
          <View className="flex-row items-center justify-between border-b border-border px-1 pb-2">
            <View className="flex-row items-center gap-1.5">
              <Glyph name="shamrock" size={16} color={c.primary} />
              <T v="label">Clár na gCairde</T>
            </View>
            <T v="italic" className="text-muted-foreground" style={{ fontSize: 12, lineHeight: 16 }}>
              Tap a name for their profile
            </T>
          </View>
          {rows.map((r) => {
            const cheered = roam.cheered.includes(r.id);
            return (
              <Pressable
                key={r.id}
                accessibilityRole="link"
                accessibilityLabel={r.you ? "See your profile" : `See ${r.name}'s profile`}
                onPress={() => open(r)}
                className={cn(
                  "min-h-[60px] flex-row items-center gap-2 rounded-card border px-2.5 py-2 active:bg-surface-highest",
                  r.you ? "border-primary/50 bg-surface-high" : "border-border bg-surface-low",
                )}
              >
                <T v="monoSm" className="w-[24px] text-muted-foreground" style={{ fontSize: 12 }}>
                  #{r.rank}
                </T>
                <View className={cn("h-[36px] w-[36px] items-center justify-center rounded-full", tones[r.tone][0])}>
                  <T v="label" className={tones[r.tone][1]}>
                    {r.initials}
                  </T>
                </View>
                <View className="flex-1 gap-0.5">
                  <T v="labelLg">{r.name}</T>
                  <View className="flex-row items-center gap-1.5">
                    <T v="label" numberOfLines={1} className="shrink text-muted-foreground" style={{ fontFamily: "Inter_400Regular" }}>
                      {r.meta}
                    </T>
                    {r.quiz ? (
                      <View className="rounded-full border border-gold/30 bg-gold-container px-1.5 py-0.5">
                        <T v="monoSm" className="text-gold">
                          {r.quiz}
                        </T>
                      </View>
                    ) : null}
                  </View>
                </View>
                <T v="monoSm" style={{ fontSize: 12, lineHeight: 16 }}>{formatNumber(r.xp)} XP</T>
                {r.you ? null : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={cheered ? `Cheered ${r.name}` : `Cheer ${r.name}`}
                    hitSlop={{ top: 8, bottom: 8 }}
                    onPress={() => {
                      tick();
                      roam.cheer(r.id);
                    }}
                    className={cn(
                      "min-h-[32px] min-w-[50px] items-center justify-center rounded-full border px-1.5",
                      cheered ? "border-gold bg-gold" : "border-border bg-surface-high active:bg-surface-highest",
                    )}
                  >
                    <T v="label" className={cheered ? "text-gold-foreground" : ""} style={cheered ? { fontSize: 11, letterSpacing: 0 } : undefined}>
                      {cheered ? "Maith thú!" : "Cheer"}
                    </T>
                  </Pressable>
                )}
              </Pressable>
            );
          })}
        </Panel>
      </View>

      {requests.length ? (
        <Panel className="gap-2">
          <T v="titleLg">Friend requests</T>
          {requests.map((r) => (
            <View key={r.requester} className="flex-row items-center gap-2 border-t border-border pt-2">
              <T v="labelLg" className="flex-1">
                {r.display_name}
              </T>
              <PillButton size="md" label="Accept" onPress={() => respond(r.requester, true)} />
              <PillButton size="md" tone="quiet" label="Decline" onPress={() => respond(r.requester, false)} />
            </View>
          ))}
        </Panel>
      ) : null}

      <Panel className="gap-3">
        <View className="flex-row items-center gap-3">
          <View className="flex-1">
            <T v="titleLg">Bring the Craic</T>
            <T v="label" className="text-muted-foreground">
              Your friend code ·{" "}
              <T v="mono" className="text-gold" selectable>
                {roam.friendCode || "…"}
              </T>
            </T>
          </View>
          <PillButton size="md" label="Share code" onPress={invite} />
        </View>
        <View className="flex-row items-center gap-2 border-t border-border pt-3">
          <View className="min-h-[44px] flex-1 flex-row items-center rounded-full border border-border bg-surface-low px-4">
            <TextInput
              value={code}
              onChangeText={setCode}
              placeholder="Friend's code"
              placeholderTextColor={c.mutedForeground}
              autoCapitalize="characters"
              autoCorrect={false}
              accessibilityLabel="Friend code"
              returnKeyType="done"
              onSubmitEditing={add}
              style={[typeScale.body, { flex: 1, minWidth: 0, color: c.foreground, paddingVertical: 8, lineHeight: undefined }]}
            />
          </View>
          <PillButton size="md" label={busy ? "Adding…" : "Add"} disabled={busy || !code.trim()} onPress={add} />
        </View>
      </Panel>
    </ScrollView>
  );
}
