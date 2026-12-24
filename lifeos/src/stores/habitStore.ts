// ============================================
// LifeOS — Habits Store
// ============================================

import { create } from 'zustand';
import type { Habit, HabitLog } from '../types';
import * as storage from '../services/storage';
import { supabase, isSupabaseConfigured } from '../services/supabase';
import { useAuthStore } from './authStore';
import { mapHabitFromDB, mapHabitToDB, mapHabitLogFromDB, mapHabitLogToDB } from '../services/dbMapper';
import { v4 as uuid } from 'uuid';
import { warnUnsaved } from '../services/unsaved';
import { awardProgress } from '../services/achievements';
import { countDayStreak } from '../utils/activityDates';
import { useSettingsStore } from './settingsStore';
import { isNotionReady } from './notionConnectionStore';
import { fetchNotionHabits } from '../services/notionSync';

const HABITS_COLLECTION = 'habits';
const LOGS_COLLECTION = 'habit_logs';

interface HabitState {
  habits: Habit[];
  logs: HabitLog[];
  loadHabits: () => Promise<void>;
  addHabit: (habit: Omit<Habit, 'id' | 'createdAt' | 'archived'>) => Promise<Habit>;
  updateHabit: (id: string, updates: Partial<Habit>) => Promise<void>;
  deleteHabit: (id: string) => Promise<void>;
  toggleHabitDay: (habitId: string, date: string) => Promise<void>;
  getHabitCompletionForDate: (habitId: string, date: string) => boolean;
  getCompletionPercentage: (date: string) => number;
  getStreak: (habitId: string) => number;
  /** Pull the configured Notion habits database in, upserting by Notion page id. */
  syncFromNotion: () => Promise<{ imported: number; updated: number }>;
}

export const useHabitStore = create<HabitState>((set, get) => ({
  habits: [],
  logs: [],

  loadHabits: async () => {
    const localHabits = storage.getAll<Habit>(HABITS_COLLECTION);
    const localLogs = storage.getAll<HabitLog>(LOGS_COLLECTION);
    const { user, isGuest } = useAuthStore.getState();

    if (isSupabaseConfigured && !isGuest && user) {
      try {
        const habitsRes = await supabase!
          .from('habits')
          .select('*')
          .eq('user_id', user.id);
          
        if (!habitsRes.error && habitsRes.data) {
          const remoteHabits = habitsRes.data.map(mapHabitFromDB);
          const remoteIds = new Set(remoteHabits.map((h) => h.id));
          const remoteNames = new Set(remoteHabits.map((h) => h.name.toLowerCase().trim()));

          // Auto-backup local habits not yet in Supabase
          const unsyncedHabits = localHabits.filter(
            (lh) => !remoteIds.has(lh.id) && !remoteNames.has(lh.name.toLowerCase().trim())
          );

          for (const localHabit of unsyncedHabits) {
            try {
              const { error } = await supabase!.from('habits').insert(mapHabitToDB(localHabit, user.id));
              if (error) throw error;
            } catch (err) {
              console.warn('Could not auto-backup local habit:', err);
            }
          }

          const mergedHabits = [...remoteHabits, ...unsyncedHabits];
          const habitIds = mergedHabits.map((h) => h.id);
          
          let logs: HabitLog[] = [...localLogs];
          if (habitIds.length > 0) {
            const logsRes = await supabase!
              .from('habit_logs')
              .select('*')
              .in('habit_id', habitIds);
            if (!logsRes.error && logsRes.data) {
              const remoteLogs = logsRes.data.map(mapHabitLogFromDB);
              const logKeys = new Set(remoteLogs.map((l) => `${l.habitId}_${l.date}`));
              const unsyncedLogs = localLogs.filter((l) => !logKeys.has(`${l.habitId}_${l.date}`));
              logs = [...remoteLogs, ...unsyncedLogs];
            }
          }
          
          storage.setAll(HABITS_COLLECTION, mergedHabits);
          storage.setAll(LOGS_COLLECTION, logs);
          set({ habits: mergedHabits, logs });
          return;
        }
      } catch (e) {
        console.error('Error loading habits/logs from Supabase:', e);
      }
    }
    set({ habits: localHabits, logs: localLogs });
  },

  addHabit: async (habitData) => {
    const { user, isGuest } = useAuthStore.getState();
    const habit: Habit = { ...habitData, id: uuid(), createdAt: new Date().toISOString(), archived: false };

    storage.create(HABITS_COLLECTION, habit);
    
    if (isSupabaseConfigured && !isGuest && user) {
      try {
        const { error } = await supabase!.from('habits').insert(mapHabitToDB(habit, user.id));
        if (error) throw error;
      } catch (e) {
        // loadHabits sends it again the next time the app opens.
        console.warn('Could not save a habit to Supabase (kept on this device):', e);
        warnUnsaved(1, 'habit');
      }
    }
    
    set((s) => ({ habits: [...s.habits, habit] }));
    return habit;
  },

  updateHabit: async (id, updates) => {
    const { user, isGuest } = useAuthStore.getState();
    
    if (isSupabaseConfigured && !isGuest && user) {
      try {
        const dbUpdates: any = {};
        if (updates.name !== undefined) dbUpdates.name = updates.name;
        if (updates.icon !== undefined) dbUpdates.icon = updates.icon;
        if (updates.frequency !== undefined) dbUpdates.frequency = updates.frequency;
        if (updates.dailyTarget !== undefined) dbUpdates.daily_target = updates.dailyTarget;
        if (updates.color !== undefined) dbUpdates.color = updates.color;
        if (updates.archived !== undefined) dbUpdates.archived = updates.archived;
        if (updates.notionId !== undefined) dbUpdates.notion_id = updates.notionId || null;

        const { error } = await supabase!
          .from('habits')
          .update(dbUpdates)
          .eq('id', id);
        if (error) throw error;
      } catch (e) {
        console.error('Error updating habit in Supabase:', e);
        throw e;
      }
    } else {
      storage.update<Habit>(HABITS_COLLECTION, id, updates);
    }
    
    set((s) => ({
      habits: s.habits.map((h) => (h.id === id ? { ...h, ...updates } : h)),
    }));
  },

  deleteHabit: async (id) => {
    const { user, isGuest } = useAuthStore.getState();
    
    if (isSupabaseConfigured && !isGuest && user) {
      try {
        const { error } = await supabase!
          .from('habits')
          .delete()
          .eq('id', id);
        if (error) throw error;
      } catch (e) {
        console.error('Error deleting habit in Supabase:', e);
        throw e;
      }
    }
    // Always drop the local copy too: loadHabits uploads any local habit that is
    // missing from the cloud, which used to bring deleted habits back.
    storage.remove<Habit>(HABITS_COLLECTION, id);
    
    set((s) => ({
      habits: s.habits.filter((h) => h.id !== id),
      logs: s.logs.filter((l) => l.habitId !== id),
    }));
  },

  toggleHabitDay: async (habitId, date) => {
    const { user, isGuest } = useAuthStore.getState();
    const { logs } = get();
    const existing = logs.find((l) => l.habitId === habitId && l.date === date);
    let isCompletedNow = false;
    let nextLog: HabitLog;

    if (existing) {
      isCompletedNow = !existing.completed;
      nextLog = { ...existing, completed: isCompletedNow, value: isCompletedNow ? 1 : 0 };
      
      if (isSupabaseConfigured && !isGuest && user) {
        try {
          const { error } = await supabase!
            .from('habit_logs')
            .update(mapHabitLogToDB(nextLog))
            .eq('id', existing.id);
          if (error) throw error;
        } catch (e) {
          console.error('Error updating habit log in Supabase:', e);
          throw e;
        }
      } else {
        storage.update<HabitLog>(LOGS_COLLECTION, existing.id, nextLog);
      }
      
      set((s) => ({
        logs: s.logs.map((l) => (l.id === existing.id ? nextLog : l)),
      }));
    } else {
      isCompletedNow = true;
      nextLog = { id: uuid(), habitId, date, completed: true, value: 1 };
      
      if (isSupabaseConfigured && !isGuest && user) {
        try {
          const { error } = await supabase!
            .from('habit_logs')
            .insert(mapHabitLogToDB(nextLog));
          if (error) throw error;
        } catch (e) {
          console.error('Error inserting habit log in Supabase:', e);
          throw e;
        }
      } else {
        storage.create(LOGS_COLLECTION, nextLog);
      }
      
      set((s) => ({ logs: [...s.logs, nextLog] }));
    }

    if (isCompletedNow) void awardProgress(5);
  },

  getHabitCompletionForDate: (habitId, date) => {
    return get().logs.some((l) => l.habitId === habitId && l.date === date && l.completed);
  },

  getCompletionPercentage: (date) => {
    const { habits, logs } = get();
    const activeHabits = habits.filter((h) => !h.archived);
    if (activeHabits.length === 0) return 0;
    const completed = activeHabits.filter((h) =>
      logs.some((l) => l.habitId === h.id && l.date === date && l.completed)
    ).length;
    return Math.round((completed / activeHabits.length) * 100);
  },

  getStreak: (habitId) =>
    countDayStreak(
      new Set(get().logs.filter((l) => l.habitId === habitId && l.completed).map((l) => l.date))
    ),

  syncFromNotion: async () => {
    const { notionHabitsDatabaseId } = useSettingsStore.getState();
    if (!isNotionReady()) throw new Error('Add your Notion API key in Settings first');
    if (!notionHabitsDatabaseId) throw new Error('Add your Notion habits database ID in Settings first');

    const drafts = await fetchNotionHabits(notionHabitsDatabaseId);
    let imported = 0;
    let updated = 0;

    for (const draft of drafts) {
      const existing = get().habits.find((h) => h.notionId === draft.notionId);
      if (existing) {
        const changed =
          existing.name !== draft.name ||
          existing.frequency !== draft.frequency ||
          existing.dailyTarget !== draft.dailyTarget;
        if (!changed) continue;
        await get().updateHabit(existing.id, {
          name: draft.name,
          frequency: draft.frequency,
          dailyTarget: draft.dailyTarget,
        });
        updated++;
      } else {
        await get().addHabit(draft);
        imported++;
      }
    }

    return { imported, updated };
  },
}));
