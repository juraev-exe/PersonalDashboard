import { useMemo } from 'react';
import { DEFAULT_DAY_GOALS } from '../services/dayLog';
import { useSettingsStore } from '../stores/settingsStore';
import type { DayGoals } from '../types';

export function useDayGoals(): DayGoals {
  const saved = useSettingsStore((s) => s.dayGoals);
  return useMemo(() => ({ ...DEFAULT_DAY_GOALS, ...saved }), [saved]);
}
