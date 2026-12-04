import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { todayKey, type DateKey } from '@/lib/date';

/**
 * Today's date, kept current at midnight while the app is open and when the app comes back from
 * the background (often the next morning). Works outside the navigator too.
 */
export function useCurrentDay(): DateKey {
  return useDay()[0];
}

/** useCurrentDay, also refreshed when the screen is shown again. */
export function useToday(): DateKey {
  const [today, setToday] = useDay();
  useFocusEffect(useCallback(() => setToday(todayKey()), [setToday]));
  return today;
}

function useDay() {
  const [today, setToday] = useState(todayKey);

  useEffect(() => {
    const refresh = () => setToday(todayKey());
    let timer: ReturnType<typeof setTimeout>;
    const scheduleMidnight = () => {
      const next = new Date();
      next.setHours(24, 0, 1, 0);
      timer = setTimeout(() => {
        refresh();
        scheduleMidnight();
      }, next.getTime() - Date.now());
    };
    scheduleMidnight();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);

  return [today, setToday] as const;
}
