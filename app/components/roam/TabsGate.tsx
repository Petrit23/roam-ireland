import { Redirect } from "expo-router";
import { type ReactNode, useRef } from "react";

import { useRoam } from "@/lib/store";

/**
 * Sends a newcomer to sign-in or the welcome tour before the tab bar is built. The tab bar starts loading every tab as
 * soon as it appears, so building it only to leave at once made those loads fail with a warning each.
 * Once the tabs have been on show they stay up; signing out leaves through its own navigation.
 */
export function TabsGate({ children }: { children: ReactNode }) {
  const { signedIn, onboarded } = useRoam();
  const entered = useRef(false);
  if (signedIn && onboarded) entered.current = true;
  if (!entered.current) return <Redirect href={signedIn ? "/onboarding" : "/login"} />;
  return children;
}
