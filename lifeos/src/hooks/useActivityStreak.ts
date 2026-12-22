import { useEffect, useMemo, useState } from 'react';
import { parseISO } from 'date-fns';
import { useHabitStore } from '../stores/habitStore';
import { useJournalStore } from '../stores/journalStore';
import { usePomodoroStore } from '../stores/pomodoroStore';
import { usePrayerStore } from '../stores/prayerStore';
import { useTaskStore } from '../stores/taskStore';
import { loadCheckins, onCheckinsChange } from '../services/checkins';
import { countDayStreak, longestDayStreak, toLocalDateKey } from '../utils/activityDates';
import { useToday } from './useToday';

/**
 * Days on which anything real was logged, and the streaks they form. The one
 * definition shared by the dashboard and the top bar, so they always agree.
 */
export function useActivityStreak() {
  const today = useToday();
  const habitLogs = useHabitStore((s) => s.logs);
  const sessions = usePomodoroStore((s) => s.sessions);
  const tasks = useTaskStore((s) => s.tasks);
  const prayerLogs = usePrayerStore((s) => s.logs);
  const journalEntries = useJournalStore((s) => s.entries);

  const [checkins, setCheckins] = useState(loadCheckins);
  useEffect(() => onCheckinsChange(() => setCheckins(loadCheckins())), []);

  return useMemo(() => {
    const activeDays = new Set<string>([
      ...Object.keys(checkins),
      ...habitLogs.filter((l) => l.completed).map((l) => l.date),
      ...sessions.map((s) => s.date),
      ...prayerLogs.filter((l) => l.completed).map((l) => l.date),
      ...journalEntries.map((e) => e.date),
    ]);
    for (const task of tasks) {
      const day = task.status === 'completed' && toLocalDateKey(task.completedAt);
      if (day) activeDays.add(day);
    }
    return {
      today,
      checkins,
      activeDays,
      current: countDayStreak(activeDays, parseISO(today)),
      best: longestDayStreak(activeDays),
    };
  }, [today, checkins, habitLogs, sessions, tasks, prayerLogs, journalEntries]);
}
