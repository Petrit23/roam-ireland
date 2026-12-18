import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { myProgress } from './api';
import { useSession } from './session';
import type { Progress } from './types';

/** The signed-in player's progress, refreshed whenever the screen comes into focus. */
export function useProgress() {
  const { session } = useSession();
  const [progress, setProgress] = useState<Progress | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!session) { setProgress(null); return; }
      myProgress().then(setProgress).catch(() => setProgress(null));
    }, [session]),
  );
  return progress;
}
