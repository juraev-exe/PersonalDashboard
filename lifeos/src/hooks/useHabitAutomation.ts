// ============================================
// LifeOS — Completes habits when their activity rule is met
// ============================================

import { useEffect } from 'react';
import { subDays } from 'date-fns';
import { useHabitStore } from '../stores/habitStore';
import { usePomodoroStore } from '../stores/pomodoroStore';
import { useTaskStore } from '../stores/taskStore';
import { usePrayerStore } from '../stores/prayerStore';
import { useJournalStore } from '../stores/journalStore';
import { useDayStore } from '../stores/dayStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useDeveloperActivityStore } from '../stores/developerActivityStore';
import { isRuleMet, type ActivitySnapshot } from '../services/habitAutomation';
import { getValue, setValue } from '../services/storage';
import { toLocalDateKey } from '../utils/activityDates';
import { useToday } from './useToday';

/** Habit-days already completed automatically. Unticking one by hand stays unticked. */
const APPLIED_KEY = 'habit_auto_applied';

let running = false;
let rerun = false;

export async function applyHabitAutomations(data: ActivitySnapshot, now = new Date()): Promise<void> {
  // Yesterday too: GitHub activity can show up late, and a session can end after midnight.
  const days = [subDays(now, 1), now].map((d) => toLocalDateKey(d)!);
  const rules = useSettingsStore.getState().habitAutomations ?? {};

  for (const habit of useHabitStore.getState().habits) {
    const rule = rules[habit.id];
    if (!rule || habit.archived) continue;

    for (const date of days) {
      const applied = getValue<Record<string, string>>(APPLIED_KEY, {});
      const key = `${habit.id}_${date}`;
      if (applied[key] || !isRuleMet(rule, date, data)) continue;

      if (!useHabitStore.getState().getHabitCompletionForDate(habit.id, date)) {
        try {
          await useHabitStore.getState().toggleHabitDay(habit.id, date);
        } catch {
          continue; // Not saved. The next activity change tries again.
        }
      }
      const recent = Object.entries({ ...applied, [key]: date }).filter(([, day]) => day >= days[0]);
      setValue(APPLIED_KEY, Object.fromEntries(recent));
    }
  }
}

export function useHabitAutomation() {
  const habits = useHabitStore((s) => s.habits);
  const rules = useSettingsStore((s) => s.habitAutomations);
  const sessions = usePomodoroStore((s) => s.sessions);
  const tasks = useTaskStore((s) => s.tasks);
  const prayerLogs = usePrayerStore((s) => s.logs);
  const journalEntries = useJournalStore((s) => s.entries);
  const dayEntries = useDayStore((s) => s.entries);
  const github = useDeveloperActivityStore((s) => s.github);
  const codeforces = useDeveloperActivityStore((s) => s.codeforces);
  const today = useToday();

  useEffect(() => {
    if (habits.length === 0 || !rules || Object.keys(rules).length === 0) return;

    const run = async () => {
      if (running) {
        rerun = true;
        return;
      }
      running = true;
      try {
        do {
          rerun = false;
          await applyHabitAutomations({
            sessions: usePomodoroStore.getState().sessions,
            tasks: useTaskStore.getState().tasks,
            prayerLogs: usePrayerStore.getState().logs,
            journalEntries: useJournalStore.getState().entries,
            dayEntries: useDayStore.getState().entries,
            github: useDeveloperActivityStore.getState().github,
            codeforces: useDeveloperActivityStore.getState().codeforces,
          });
        } while (rerun);
      } finally {
        running = false;
      }
    };
    void run();
  }, [habits, rules, sessions, tasks, prayerLogs, journalEntries, dayEntries, github, codeforces, today]);
}
