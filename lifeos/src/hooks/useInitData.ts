// ============================================
// LifeOS — Data Initialization Hook
// ============================================

import { useEffect, useRef } from 'react';
import { usePomodoroStore } from '../stores/pomodoroStore';
import { useTaskStore } from '../stores/taskStore';
import { useHabitStore } from '../stores/habitStore';
import { usePrayerStore } from '../stores/prayerStore';
import { useProjectStore } from '../stores/projectStore';
import { useNoteStore } from '../stores/noteStore';
import { useCalendarStore } from '../stores/calendarStore';
import { useGamificationStore } from '../stores/gamificationStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useAuthStore } from '../stores/authStore';
import { useJournalStore } from '../stores/journalStore';
import { useGoalStore } from '../stores/goalStore';
import { useFinanceStore } from '../stores/financeStore';
import { useDetoxStore } from '../stores/detoxStore';
import { keepDayInSync, useDayStore } from '../stores/dayStore';
import { useUpkeepStore } from '../stores/upkeepStore';
import * as storage from '../services/storage';
import { createStarterHabits, achievementDefinitions } from '../data/seed';

export function useInitData() {
  const initialized = useRef(false);
  const authInitialized = useAuthStore((s) => s.initialized);
  const accountId = useAuthStore((s) => s.user?.id);

  const loadSessions = usePomodoroStore((s) => s.loadSessions);
  const loadTasks = useTaskStore((s) => s.loadTasks);
  const loadHabits = useHabitStore((s) => s.loadHabits);
  const loadPrayers = usePrayerStore((s) => s.loadPrayers);
  const loadProjects = useProjectStore((s) => s.loadProjects);
  const loadNotes = useNoteStore((s) => s.loadNotes);
  const loadEntries = useJournalStore((s) => s.loadEntries);
  const loadGoals = useGoalStore((s) => s.loadGoals);
  const loadEvents = useCalendarStore((s) => s.loadEvents);
  const loadGamification = useGamificationStore((s) => s.loadGamification);
  const loadTransactions = useFinanceStore((s) => s.loadTransactions);
  const loadDetoxData = useDetoxStore((s) => s.loadDetoxData);
  const theme = useSettingsStore((s) => s.theme);

  useEffect(() => {
    if (!authInitialized || initialized.current) return;
    initialized.current = true;

    // Apply theme
    document.documentElement.setAttribute('data-theme', theme);

    // First launch: starter habits and the achievement list, never invented
    // history. Signed-in accounts get no starter habits, because loadHabits
    // uploads local habits and would bring back ones deleted on another device.
    if (!storage.getValue<boolean>('seeded', false)) {
      const { user, isGuest } = useAuthStore.getState();
      const isGuestSession = isGuest || !user;
      if (isGuestSession && storage.getAll('habits').length === 0) {
        storage.setAll('habits', createStarterHabits());
      }
      if (storage.getAll('achievements').length === 0) {
        storage.setAll('achievements', achievementDefinitions);
      }
      // Leave the flag unset for accounts so a later guest session still starts with habits.
      if (isGuestSession) storage.setValue('seeded', true);
    }

    // Load all data into stores
    loadSessions();
    loadTasks();
    loadHabits();
    loadPrayers();
    loadProjects();
    loadNotes();
    loadEntries();
    loadGoals();
    loadEvents();
    loadGamification();
    loadTransactions();
    loadDetoxData();
    useUpkeepStore.getState().load();
  }, [authInitialized, loadSessions, loadTasks, loadHabits, loadPrayers, loadProjects, loadNotes, loadEntries, loadGoals, loadEvents, loadGamification, loadTransactions, loadDetoxData, theme]);

  // Each account has its own My Day, so it loads again when someone else signs in.
  useEffect(() => {
    if (!authInitialized) return;
    void useDayStore.getState().load();
    return keepDayInSync();
  }, [authInitialized, accountId]);
}
