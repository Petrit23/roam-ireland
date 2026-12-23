import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, Share, View } from "react-native";

import { CountyFlag } from "@/components/roam/CountyFlag";
import { CheerButton } from "@/components/roam/CheerButton";
import { FriendRequests } from "@/components/roam/FriendRequests";
import { Glyph } from "@/components/roam/Glyph";
import { Icon } from "@/components/roam/Icon";
import { T } from "@/components/roam/T";
import { Avatar, Chip, finnCelebrate, Panel, PillButton, SectionTitle, ShowAll, toneClasses as tones, TopBar, useTabInsets } from "@/components/roam/ui";
import { useToast } from "@/components/ui/Toast";
import { useNow } from "@/components/native/useNow";
import {
  ALL_IRELAND,
  circleRank,
  COUNTY_MIN_PLAYERS,
  countyBoard,
  daysLeftInWeek,
  formatNumber,
  firstName,
  friendRank,
  IRELAND_BADGES,
  irelandRank,
  ordinal,
  PREVIEW_SIZE,
  WEEKLY_BADGES,
  summarize,
  type Tone,
} from "@/lib/game";
import { readable } from "@/lib/layout";
import { useLang, useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Row = { id: string; rank: number; initials: string; name: string; short: string; county: string; stamps: number; quiz: string; xp: number; tone: Tone; you: boolean };

export default function FriendsScreen() {
  const c = useThemeColors();
  const pad = useTabInsets();
  const roam = useRoam();
  const lang = useLang();
  const toast = useToast();
  const [scope, setScope] = useState<"friends" | "ireland" | "counties">("friends");
  // The row last cheered sits above its neighbours, so its sparks fly over them.
  const [lit, setLit] = useState<string | null>(null);

  // Friends' check-ins and requests may have come in since the app opened.
  const { refresh, hasAccount } = roam;
  useFocusEffect(
    useCallback(() => {
      if (hasAccount) refresh();
    }, [hasAccount, refresh]),
  );

  const quiz = summarize(roam.lastQuiz);
  const me: Row = {
    id: "you",
    rank: friendRank(roam.leagueXp, roam.boardFriends),
    initials: "You",
    name: `${firstName(roam.name)} (You)`,
    short: `${firstName(roam.name)} (You)`,
    county: roam.county,
    stamps: roam.stamped.length,
    quiz: roam.quizDay ? `${quiz.score}/${quiz.total} · ${roam.streak}d` : `No quiz yet · ${roam.streak}d`,
    xp: roam.weekXp,
    tone: "primary",
    you: true,
  };
  // The All-Ireland and county boards are previews: the design's sample players, until the server ranks real ones.
  const leaders = roam.weekly(ALL_IRELAND);
  const myIreland = irelandRank(roam.weekXp, leaders);
  const friendRows: Row[] = [
    ...roam.boardFriends.map((f) => ({ ...f, rank: 0, you: false })),
    // Friends race on GPS check-ins, which the server confirms; quiz XP is only on your own phone.
    { ...me, xp: roam.leagueXp },
  ]
    .sort((a, b) => b.xp - a.xp || Number(a.you) - Number(b.you))
    .map((r, i) => ({ ...r, rank: i + 1 }));
  const irelandRows: Row[] = [
    ...leaders.map((f) => ({ ...f, rank: 0, you: false })),
    { ...me, rank: 0 },
  ]
    .sort((x, y) => y.xp - x.xp || Number(x.you) - Number(y.you))
    // Outside the named leaders your place is the sample one, not the next number down.
    .map((r, i) => ({ ...r, rank: r.you ? myIreland : i + 1 }));
  const rows = scope === "friends" ? friendRows : irelandRows;

  const daysLeft = daysLeftInWeek(useNow("hour"));
  const myRank = friendRows.find((r) => r.you)?.rank ?? me.rank;
  const friendsView = scope === "friends";
  const countiesView = scope === "counties";
  const counties = countyBoard(roam.county, roam.weekXp);
  const home = counties.find((r) => r.home);
  const ranked = counties.filter((r) => r.rank !== null).length;
  // The top panel follows the board picked below: your place among friends, or across All-Ireland.
  const shownRank = countiesView ? (home?.rank ?? 0) : friendsView ? myRank : myIreland;
  const prizes = friendsView ? WEEKLY_BADGES : IRELAND_BADGES;
  const prizeIcon = friendsView ? "military_tech" : "emoji_events";
  const ahead = friendRows[myRank - 2];
  const short = COUNTY_MIN_PLAYERS - (home?.players ?? 0);
  const countyOutlook = !home
    ? "Pick your home county on your profile"
    : home.rank === null
      ? `Co. ${home.county} needs ${short} more ${short === 1 ? "player" : "players"} to be ranked`
      : home.rank <= 3
        ? `Co. ${home.county} is ${ordinal(home.rank)} of ${ranked} counties, in the top 3 this week`
        : `Co. ${home.county} is ${ordinal(home.rank)} of ${ranked} counties · ${formatNumber(Math.max(counties[2].average - home.average, 0) + 1)} XP a player more reaches the top 3`;
  const outlook = countiesView
    ? `Preview · ${countyOutlook}`
    : !friendsView
      ? "Preview · sample players, not real people yet"
      : roam.boardFriends.length === 0
        ? "Add a friend to start a race"
        : ahead
          ? `You're ${ordinal(myRank)} · ${formatNumber(ahead.xp - roam.leagueXp + 1)} XP more puts you ahead of ${firstName(ahead.name)}`
          : "You're top of the board. Hold on to it!";
  const medalInk = { gold: c.gold, silver: c.silver, bronze: c.bronze };

  const open = (r: Row) => router.push(r.you ? "/profile" : `/friend/${r.id}`);

  const cheer = (r: Row) => {
    const xp = roam.cheer(r.id);
    if (!xp) return;
    setLit(r.id);
    toast.show({ message: `You cheered ${r.name.split(" ")[0]}. +${xp} XP` });
  };

  const invite = async () => {
    if (!roam.friendCode) {
      router.push("/add-friend");
      return;
    }
    try {
      await Share.share({ message: `Join me on Bua and add my friend code: ${roam.friendCode}` });
    } catch {
      toast.show({ message: `Your code is ${roam.friendCode}` });
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[readable, { padding: 16, paddingTop: pad.top + 8, paddingBottom: pad.bottom + 16, gap: 24 }]}
    >
      <View className="gap-4">
        <TopBar />
        <Panel className="gap-3">
         <View className="flex-row items-center gap-3">
          <Avatar source={finnCelebrate} size={60} />
          <View className="flex-1">
            <View className="flex-row items-center gap-1.5">
              <Glyph name="shamrock" size={14} color={c.primary} />
              <T v="label" className="text-primary">
                {friendsView ? lang.ga("Clár na gCairde", "Friends' Board") : lang.ga("Clár na Seachtaine", "This Week")}
              </T>
            </View>
            <T v="headline">{friendsView ? "Friends league" : "Weekly leaderboard"}</T>
            <T v="italic" className="text-muted-foreground" style={{ fontSize: 12, lineHeight: 16 }}>
              {friendsView ? "All-time XP from check-ins" : `${daysLeft === 1 ? "Last day" : `${daysLeft} days left`} · ${countiesView ? "Counties by average XP" : "All-Ireland by weekly XP"}`}
            </T>
          </View>
          <View className="flex-row items-center gap-1 rounded-full border border-gold/30 bg-gold-container px-2.5 py-1">
            <Icon name="auto_awesome" size={14} color={c.gold} filled />
            <T v="mono" className="text-gold">
              {shownRank ? `#${shownRank}` : "–"}
            </T>
          </View>
         </View>
          <View className="flex-row items-center gap-2">
            {countiesView && home ? (
              <CountyFlag county={home.county} />
            ) : (
              <Icon name="trending_up" size={14} color={c.mutedForeground} />
            )}
            <T v="label" className="flex-1 text-muted-foreground">
              {outlook}
            </T>
          </View>
          {roam.recap ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Last week you finished ${ordinal(roam.recap.place)} among friends. See how the week went`}
              onPress={() => router.push("/week")}
              className="min-h-[44px] flex-row items-center gap-2 border-t border-border pt-2 active:opacity-70"
            >
              <Icon name="military_tech" size={14} color={c.mutedForeground} />
              <T v="label" className="flex-1 text-foreground">
                Last week: {ordinal(roam.recap.place)} among friends
              </T>
              <Icon name="chevron_right" size={16} color={c.mutedForeground} />
            </Pressable>
          ) : null}
        </Panel>
      </View>

      <Panel className="flex-row items-center gap-3 p-3">
        <View className="h-[44px] w-[44px] items-center justify-center rounded-full border border-gold/40 bg-gold-container">
          <Icon name="quiz" size={20} color={c.gold} filled />
        </View>
        <View className="flex-1 gap-0.5">
          <View className="flex-row flex-wrap items-center gap-1.5">
            <T v="labelLg">{lang.ga("Tráth na gCeist", "Daily Trivia")}</T>
            <View className="rounded-full border border-primary/40 bg-primary-container px-1.5 py-0.5">
              <T v="monoSm" className="text-primary">
                {roam.quizDay ? `${quiz.score}/${quiz.total} ${roam.quizPlayed ? "today" : "last"}` : "Not played yet"}
              </T>
            </View>
          </View>
          <T v="label" className="text-muted-foreground">
            {roam.streak}d streak
          </T>
        </View>
        {roam.quizPlayed ? (
          <PillButton size="md" tone="quiet" className="gap-1 px-3" label="Summary" trailingIcon="arrow_forward" onPress={() => router.push("/trivia-summary")} />
        ) : (
          <PillButton size="md" tone="quiet" className="gap-1 px-3" label="Play" trailingIcon="arrow_forward" onPress={() => router.navigate("/trivia")} />
        )}
      </Panel>

      <FriendRequests />

      <View className="gap-3">
        <SectionTitle
          title="Standings"
          trailing={
            <T v="mono" className="text-gold">
              {countiesView ? "XP per player" : friendsView ? "Check-in XP" : "Weekly XP"}
            </T>
          }
        />
        <View className="flex-row gap-2">
          <Chip label={`Friends (${friendRows.length})`} selected={scope === "friends"} onPress={() => setScope("friends")} />
          <Chip label="All-Ireland" selected={scope === "ireland"} onPress={() => setScope("ireland")} />
          <Chip label="Counties" selected={countiesView} onPress={() => setScope("counties")} />
        </View>
        <T v="label" className="px-1 text-muted-foreground">
          {countiesView
            ? `Preview with sample numbers. A county is ranked once ${COUNTY_MIN_PLAYERS} of its players have been active this week`
            : !friendsView
              ? "Preview with sample players. Real rankings aren't switched on yet"
            : roam.cheersLeft === 0
              ? "No cheers left today"
              : `${roam.cheersLeft} ${roam.cheersLeft === 1 ? "cheer" : "cheers"} left today`}
        </T>
        <Panel className="gap-2 p-3">
          <View className="flex-row items-center justify-between border-b border-border px-1 pb-2">
            <View className="flex-row items-center gap-1.5">
              <Glyph name="shamrock" size={16} color={c.primary} />
              <T v="label">{countiesView ? lang.ga("Clár na gContaetha", "Counties' Board") : lang.ga("Clár na gCairde", "Friends' Board")}</T>
            </View>
            <T v="italic" className="text-muted-foreground" style={{ fontSize: 12, lineHeight: 16 }}>
              {countiesView ? "All 32 counties" : "Tap a name for their profile"}
            </T>
          </View>
          {countiesView ? (
            <ShowAll key="counties" items={counties} size={PREVIEW_SIZE.standings} label="counties" keep={(r) => r.home}>
              {(shown) =>
                shown.map((r) => {
                  const medal = WEEKLY_BADGES.find((w) => w.place === r.rank)?.medal;
                  return (
                    <View
                      key={r.county}
                      accessible
                      accessibilityLabel={`${r.rank ? ordinal(r.rank) : "Not ranked yet"}, County ${r.county}, ${r.province}${r.home ? ", your county" : ""}. ${formatNumber(r.average)} XP per player, ${r.players} ${r.players === 1 ? "player" : "players"}, ${formatNumber(r.xp)} XP in total${r.captain ? `, led by ${r.captain}` : ""}`}
                      className={cn(
                        "min-h-[60px] flex-row items-center gap-2.5 rounded-card border px-2.5 py-2",
                        r.home ? "border-primary/50 bg-surface-high" : "border-border bg-surface-low",
                        r.rank === null && "opacity-70",
                      )}
                    >
                      {medal ? (
                        <View className="w-[24px] items-center">
                          <Icon name="workspace_premium" size={20} color={medalInk[medal]} />
                        </View>
                      ) : (
                        <T v="monoSm" className="w-[24px] text-muted-foreground" style={{ fontSize: 12 }}>
                          {r.rank ? `#${r.rank}` : "–"}
                        </T>
                      )}
                      <CountyFlag county={r.county} width={36} />
                      <View className="flex-1 gap-0.5">
                        <View className="flex-row flex-wrap items-center gap-1.5">
                          <T v="labelLg">{r.county}</T>
                          {r.home ? (
                            <View className="rounded-full border border-primary/40 bg-primary-container px-1.5 py-0.5">
                              <T v="monoSm" className="text-primary">
                                Your county
                              </T>
                            </View>
                          ) : null}
                        </View>
                        <T v="label" className="text-muted-foreground" style={{ fontFamily: "Inter_400Regular" }}>
                          {r.province} · {formatNumber(r.players)} {r.players === 1 ? "player" : "players"}
                        </T>
                        <T v="label" className="text-muted-foreground" style={{ fontFamily: "Inter_400Regular" }}>
                          {r.rank === null
                            ? `Needs ${COUNTY_MIN_PLAYERS - r.players} more to be ranked`
                            : r.captain
                              ? `Led by ${r.captain} · ${formatNumber(r.xp)} XP`
                              : `${formatNumber(r.xp)} XP`}
                        </T>
                      </View>
                      <View className="items-end">
                        <T v="figure" className={r.rank === null ? "text-muted-foreground" : "text-foreground"} style={{ fontSize: 15 }}>
                          {formatNumber(r.average)}
                        </T>
                        <T v="monoSm" className="text-muted-foreground">
                          XP avg
                        </T>
                      </View>
                    </View>
                  );
                })
              }
            </ShowAll>
          ) : (
          <ShowAll key={scope} items={rows} size={PREVIEW_SIZE.standings} label={scope === "friends" ? "friends" : "roamers"} keep={(r) => r.you}>
            {(shown) =>
              shown.map((r) => {
            const cheered = roam.cheered.includes(r.id);
            const medal = prizes.find((w) => w.place === r.rank);
            return (
              <Pressable
                key={r.id}
                accessibilityRole="link"
                accessibilityLabel={r.you ? "See your profile" : `See ${r.name}'s profile`}
                onPress={() => open(r)}
                style={{ zIndex: lit === r.id ? 1 : 0 }}
                className={cn(
                  "min-h-[60px] flex-row items-center gap-2 rounded-card border px-2.5 py-2 active:bg-surface-highest",
                  r.you ? "border-primary/50 bg-surface-high" : "border-border bg-surface-low",
                )}
              >
                {medal ? (
                  <View className="w-[24px] items-center" accessibilityLabel={ordinal(r.rank)}>
                    <Icon name={prizeIcon} size={20} color={medalInk[medal.medal]} filled />
                  </View>
                ) : (
                  <T v="monoSm" className="w-[24px] text-muted-foreground" style={{ fontSize: 12 }}>
                    #{r.rank}
                  </T>
                )}
                <View className={cn("h-[36px] w-[36px] items-center justify-center rounded-full", tones[r.tone][0])}>
                  <T v="label" className={tones[r.tone][1]}>
                    {r.initials}
                  </T>
                </View>
                <View className="flex-1 gap-1">
                  <T v="labelLg">{r.name}</T>
                  {r.quiz ? (
                    <View className="self-start rounded-full border border-gold/30 bg-gold-container px-1.5 py-0.5">
                      <T v="monoSm" className="text-gold">
                        {r.quiz}
                      </T>
                    </View>
                  ) : null}
                  <View className="flex-row items-center gap-1.5">
                    {r.county ? <CountyFlag county={r.county} /> : null}
                    <T v="label" className="flex-1 text-muted-foreground" style={{ fontFamily: "Inter_400Regular" }}>
                      {r.county ? `${r.county} · ` : ""}{r.stamps} {r.stamps === 1 ? "stamp" : "stamps"}
                    </T>
                  </View>
                </View>
                <T v="monoSm" style={{ fontSize: 12, lineHeight: 16 }}>{formatNumber(r.xp)} XP</T>
                {r.you || !friendsView ? null : (
                  <CheerButton name={r.name} cheered={cheered} spent={roam.cheersLeft === 0} onPress={() => cheer(r)} />
                )}
              </Pressable>
            );
              })
            }
          </ShowAll>
          )}
          {friendsView ? (
            <>
              {roam.boardFriends.length === 0 ? (
                <T className="px-1 text-muted-foreground">It's just you here so far. Add a friend with their code to race them.</T>
              ) : null}
              <PillButton size="md" icon="person_add" label="Add a friend" onPress={() => router.push("/add-friend")} />
            </>
          ) : null}
        </Panel>
      </View>

      <View className="gap-3">
        <SectionTitle
          title="Your circles"
          trailing={
            <T v="mono" className="text-gold">
              Preview
            </T>
          }
        />
        <T v="label" className="px-1 text-muted-foreground">
          Circles are only on this phone for now, so friends can't join yours with a code yet.
        </T>
        <Panel className="gap-2 p-3">
          {roam.circles.length === 0 ? (
            <T className="px-1 py-1 text-muted-foreground">Private boards for your family, club or friend group. Start one, or join with a code or link.</T>
          ) : (
            roam.circles.map((circle) => {
              const count = circle.members.length + 1;
              return (
                <Pressable
                  key={circle.id}
                  accessibilityRole="link"
                  accessibilityLabel={`Open ${circle.name}`}
                  onPress={() => router.push(`/circle/${circle.id}`)}
                  className="min-h-[60px] flex-row items-center gap-3 rounded-card border border-border bg-surface-low px-3 py-2 active:bg-surface-highest"
                >
                  <View className="h-[36px] w-[36px] items-center justify-center rounded-full bg-primary-container">
                    <Icon name="group" size={18} color={c.primary} filled />
                  </View>
                  <View className="flex-1 gap-0.5">
                    <T v="labelLg">{circle.name}</T>
                    <T v="label" className="text-muted-foreground" style={{ fontFamily: "Inter_400Regular" }}>
                      {count === 1 ? "Just you so far" : `${count} members`}
                    </T>
                  </View>
                  {count > 1 ? (
                    <T v="mono" className="text-gold">
                      {ordinal(circleRank(circle, { xp: roam.weekXp, name: roam.name, county: roam.county }, roam.weekly))}
                    </T>
                  ) : null}
                  <Icon name="chevron_right" size={16} color={c.mutedForeground} />
                </Pressable>
              );
            })
          )}
          <View className="flex-row gap-2 pt-1">
            <PillButton size="md" className="flex-1 px-3" icon="add" label="Create" onPress={() => router.push("/circle/new")} />
            <PillButton size="md" tone="quiet" className="flex-1 px-3" label="Join with code" onPress={() => router.push("/circle/join")} />
          </View>
        </Panel>
      </View>

      <Panel className="flex-row items-center gap-3">
        <View className="flex-1">
          <T v="titleLg">Bring the Craic</T>
          <T v="label" className="text-muted-foreground">
            {roam.friendCode ? `Your friend code · ${roam.friendCode}` : "Create an account to get a friend code"}
          </T>
        </View>
        <PillButton size="md" label={roam.friendCode ? "Share code" : "Get a code"} onPress={invite} />
      </Panel>
    </ScrollView>
  );
}
