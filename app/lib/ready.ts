import { useFocusEffect, usePathname } from "expo-router";
import { useCallback } from "react";

// The address of the screen that last finished arriving, and who wants to hear about the next one.
let arrived: string | null = null;
const listeners = new Set<(path: string) => void>();

export const arrivedPath = () => arrived;

export function onArrived(listener: (path: string) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Called by every screen (the shared top bar does it for most): says the screen is on show and ready to use.
 * Bua's loading screen waits for this, and appears only when it is slow to come.
 */
export function useScreenReady() {
  const path = usePathname();
  useFocusEffect(
    useCallback(() => {
      arrived = path;
      for (const tell of listeners) tell(path);
    }, [path]),
  );
}
