import { type Href, router } from "expo-router";
import { Pressable, View } from "react-native";

import { type FeedItem, type FeedKind, timeAgo } from "@/lib/game";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { Icon } from "./Icon";
import { T } from "./T";
import { Initials } from "./ui";

const FEED_ICON: Record<FeedKind, string> = { stamp: "verified", badge: "military_tech", quiz: "quiz" };

/** One thing a friend did: who, what and how long ago. Tapping it opens the activity itself. */
export function FeedRow({ item, divided, className }: { item: FeedItem; divided?: boolean; className?: string }) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${item.text}, ${timeAgo(item.minutesAgo)}. ${item.opens}`}
      onPress={() => router.push(item.href as Href)}
      className={cn("min-h-[60px] flex-row items-center gap-3 px-3 py-2.5 active:bg-surface-high", divided && "border-t border-border", className)}
    >
      <Initials text={item.friend.initials} tone={item.friend.tone} size={36} />
      <View className="flex-1">
        <T v="label">{item.text}</T>
        <T v="label" className="text-muted-foreground">
          {item.detail} · {timeAgo(item.minutesAgo)}
        </T>
      </View>
      <Icon name={FEED_ICON[item.kind]} size={18} color={item.kind === "badge" ? c.gold : c.primary} filled />
    </Pressable>
  );
}
