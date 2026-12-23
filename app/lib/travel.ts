/** What a change of screen is: opening a new screen, changing tab, going back, or no change at all. */
export type Move = "open" | "tab" | "back" | "none";

const TRAIL_MAX = 30;

/**
 * Follows the screens opened so far and says what the next change is. Moving between two tabs is a change of tab;
 * returning to a screen already on the trail is going back; anything else opens a new screen.
 */
export function travel(trail: string[], next: string, tabPaths: string[]): { trail: string[]; move: Move } {
  const here = trail[trail.length - 1];
  if (here === undefined) return { trail: [next], move: "none" };
  if (here === next) return { trail, move: "none" };
  if (tabPaths.includes(here) && tabPaths.includes(next)) return { trail: [...trail.slice(0, -1), next], move: "tab" };
  const seen = trail.lastIndexOf(next);
  if (seen >= 0) return { trail: trail.slice(0, seen + 1), move: "back" };
  return { trail: [...trail, next].slice(-TRAIL_MAX), move: "open" };
}

/** How long a screen may take to arrive before Bua's loading screen comes up, in ms. Quicker than this shows nothing. */
export const LOADING_AFTER_MS = 250;
/** Once up, the loading screen stays at least this long, so it never flickers past unread. */
export const LOADING_MIN_MS = 700;

/**
 * Whether Bua should stand by for a change of screen: only when opening a screen or changing tab, and only while
 * that screen has not arrived yet. Going back never waits.
 */
export function finnWaits(move: Move, arrived: string | null, next: string): boolean {
  return (move === "open" || move === "tab") && arrived !== next;
}
