// ============================================
// LifeOS — Achievement check from live store data
// ============================================

import { useGamificationStore } from '../stores/gamificationStore';
import { usePomodoroStore } from '../stores/pomodoroStore';
import { useTaskStore } from '../stores/taskStore';
import { useHabitStore } from '../stores/habitStore';
import { usePrayerStore } from '../stores/prayerStore';
import { toLocalDateKey } from '../utils/activityDates';

/** Award XP for something the user just did, then unlock whatever that earned. */
export async function awardProgress(xp: number): Promise<void> {
  try {
    const gamification = useGamificationStore.getState();
    await gamification.addXP(xp);

    const today = toLocalDateKey(new Date())!;
    const { sessions } = usePomodoroStore.getState();
    const { tasks } = useTaskStore.getState();
    const { habits, getStreak, getHabitCompletionForDate } = useHabitStore.getState();
    const { logs: prayerLogs, getStreak: getPrayerStreak } = usePrayerStore.getState();
    const activeHabits = habits.filter((h) => !h.archived);

    await gamification.checkAchievements({
      pomodoros: sessions.length,
      tasks: tasks.filter((t) => t.status === 'completed').length,
      streak: Math.max(0, getPrayerStreak(), ...activeHabits.map((h) => getStreak(h.id))),
      focusHours: sessions.reduce((sum, s) => sum + s.duration, 0) / 60,
      dailyPrayers: prayerLogs.filter((l) => l.date === today && l.completed).length,
      dailyHabits: activeHabits.filter((h) => getHabitCompletionForDate(h.id, today)).length,
      totalHabits: activeHabits.length,
    });
  } catch (err) {
    console.error('Could not update XP or achievements:', err);
  }
}
