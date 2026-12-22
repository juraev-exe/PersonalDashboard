// ============================================
// LifeOS — Prayer Store
// ============================================

import { create } from 'zustand';
import type { PrayerLog } from '../types';
import { PrayerName } from '../types';
import * as storage from '../services/storage';
import { supabase, isSupabaseConfigured } from '../services/supabase';
import { useAuthStore } from './authStore';
import { mapPrayerLogFromDB, mapPrayerLogToDB } from '../services/dbMapper';
import { v4 as uuid } from 'uuid';
import { awardProgress } from '../services/achievements';
import { countDayStreak } from '../utils/activityDates';

const COLLECTION = 'prayer_logs';

interface PrayerState {
  logs: PrayerLog[];
  loadPrayers: () => Promise<void>;
  togglePrayer: (prayer: PrayerName, date: string) => Promise<void>;
  isPrayerCompleted: (prayer: PrayerName, date: string) => boolean;
  getDailyCompletion: (date: string) => number;
  getStreak: () => number;
}

export const usePrayerStore = create<PrayerState>((set, get) => ({
  logs: [],

  loadPrayers: async () => {
    const { user, isGuest } = useAuthStore.getState();
    if (isSupabaseConfigured && !isGuest && user) {
      try {
        const { data, error } = await supabase!
          .from('prayer_logs')
          .select('*')
          .eq('user_id', user.id);
        if (!error && data) {
          set({ logs: data.map(mapPrayerLogFromDB) });
          return;
        }
      } catch (e) {
        console.error('Error loading prayer logs from Supabase:', e);
      }
    }
    const logs = storage.getAll<PrayerLog>(COLLECTION);
    set({ logs });
  },

  togglePrayer: async (prayer, date) => {
    const { user, isGuest } = useAuthStore.getState();
    const { logs } = get();
    const existing = logs.find((l) => l.prayer === prayer && l.date === date);
    let isCompletedNow = false;
    let nextLog: PrayerLog;

    if (existing) {
      isCompletedNow = !existing.completed;
      nextLog = { ...existing, completed: isCompletedNow };
      
      if (isSupabaseConfigured && !isGuest && user) {
        try {
          const { error } = await supabase!
            .from('prayer_logs')
            .update(mapPrayerLogToDB(nextLog, user.id))
            .eq('id', existing.id);
          if (error) throw error;
        } catch (e) {
          console.error('Error updating prayer log in Supabase:', e);
          throw e;
        }
      } else {
        storage.update<PrayerLog>(COLLECTION, existing.id, nextLog);
      }
      
      set((s) => ({ logs: s.logs.map((l) => (l.id === existing.id ? nextLog : l)) }));
    } else {
      isCompletedNow = true;
      nextLog = { id: uuid(), date, prayer, completed: true, time: new Date().toISOString() };
      
      if (isSupabaseConfigured && !isGuest && user) {
        try {
          const { error } = await supabase!
            .from('prayer_logs')
            .insert(mapPrayerLogToDB(nextLog, user.id));
          if (error) throw error;
        } catch (e) {
          console.error('Error inserting prayer log in Supabase:', e);
          throw e;
        }
      } else {
        storage.create(COLLECTION, nextLog);
      }
      
      set((s) => ({ logs: [...s.logs, nextLog] }));
    }

    if (isCompletedNow) void awardProgress(5);
  },

  isPrayerCompleted: (prayer, date) => {
    return get().logs.some((l) => l.prayer === prayer && l.date === date && l.completed);
  },

  getDailyCompletion: (date) => {
    const prayers = Object.values(PrayerName);
    const completed = prayers.filter((p) =>
      get().logs.some((l) => l.prayer === p && l.date === date && l.completed)
    ).length;
    return Math.round((completed / prayers.length) * 100);
  },

  getStreak: () => {
    const prayers = Object.values(PrayerName);
    const doneByDate = new Map<string, Set<PrayerName>>();
    for (const log of get().logs) {
      if (!log.completed) continue;
      if (!doneByDate.has(log.date)) doneByDate.set(log.date, new Set());
      doneByDate.get(log.date)!.add(log.prayer);
    }
    return countDayStreak(
      new Set([...doneByDate].filter(([, done]) => done.size === prayers.length).map(([date]) => date))
    );
  },
}));
