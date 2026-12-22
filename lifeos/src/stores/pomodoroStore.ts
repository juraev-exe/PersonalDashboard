// ============================================
// LifeOS — Pomodoro Store
// ============================================

import { create } from 'zustand';
import type { PomodoroSession } from '../types';
import { PomodoroCategory, TimerMode } from '../types';
import * as storage from '../services/storage';
import { supabase, isSupabaseConfigured } from '../services/supabase';
import { useAuthStore } from './authStore';
import { useSettingsStore } from './settingsStore';
import { mapPomodoroFromDB, mapPomodoroToDB } from '../services/dbMapper';

const COLLECTION = 'pomodoro_sessions';
const TIMER_KEY = 'focus_timer';
/** Sessions finished while the cloud was unreachable, waiting to be uploaded. */
const pendingKey = (userId: string) => `pomodoro_pending_${userId}`;

interface TimerSnapshot {
  isRunning: boolean;
  isPaused: boolean;
  mode: TimerMode;
  /** Epoch ms when the running phase ends. Null while paused or idle. */
  endsAt: number | null;
  timeRemaining: number; // seconds
  totalTime: number; // seconds
  currentCategory: PomodoroCategory;
  currentNotes: string;
  sessionCount: number; // sessions completed in current batch
  currentSessionStart: string | null;
}

interface PomodoroState extends TimerSnapshot {
  sessions: PomodoroSession[];
  loaded: boolean;

  // Actions
  loadSessions: () => Promise<void>;
  addSession: (session: PomodoroSession) => Promise<void>;
  setCategory: (category: PomodoroCategory) => void;
  setNotes: (notes: string) => void;
  startTimer: (totalSeconds: number) => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  stopTimer: () => void;
  /** Recompute the time left from the clock. */
  tick: () => void;
  setMode: (mode: TimerMode) => void;
  setTimeRemaining: (seconds: number) => void;
  /** Move to the next focus or break phase, starting it when `autoStart` is on. */
  beginPhase: (mode: TimerMode, seconds: number, autoStart: boolean, sessionCount: number) => void;
  /** Adopt the timer another tab saved. */
  syncTimerFromStorage: () => void;
}

const focusSeconds = () => useSettingsStore.getState().pomodoroPreset.focusMinutes * 60;
const secondsUntil = (endsAt: number) => Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));

function idleTimer(): TimerSnapshot {
  return {
    isRunning: false,
    isPaused: false,
    mode: TimerMode.FOCUS,
    endsAt: null,
    timeRemaining: focusSeconds(),
    totalTime: focusSeconds(),
    currentCategory: PomodoroCategory.PROGRAMMING,
    currentNotes: '',
    sessionCount: 0,
    currentSessionStart: null,
  };
}

export function readSavedTimer(): TimerSnapshot | null {
  const saved = storage.getValue<TimerSnapshot | null>(TIMER_KEY, null);
  if (!saved || typeof saved.totalTime !== 'number') return null;
  if (saved.isRunning && typeof saved.endsAt !== 'number') return null;
  return saved.isRunning ? { ...saved, timeRemaining: secondsUntil(saved.endsAt!) } : saved;
}

export const usePomodoroStore = create<PomodoroState>((set, get) => {
  /** Update the timer and save it, so a reload or another tab picks it up. */
  const setTimer = (patch: Partial<TimerSnapshot>) => {
    set(patch);
    const s = get();
    storage.setValue<TimerSnapshot>(TIMER_KEY, {
      isRunning: s.isRunning,
      isPaused: s.isPaused,
      mode: s.mode,
      endsAt: s.endsAt,
      timeRemaining: s.timeRemaining,
      totalTime: s.totalTime,
      currentCategory: s.currentCategory,
      currentNotes: s.currentNotes,
      sessionCount: s.sessionCount,
      currentSessionStart: s.currentSessionStart,
    });
  };

  return {
    sessions: [],
    loaded: false,
    ...(readSavedTimer() ?? idleTimer()),

    loadSessions: async () => {
      const { user, isGuest } = useAuthStore.getState();
      if (isSupabaseConfigured && !isGuest && user) {
        const pending = storage.getAll<PomodoroSession>(pendingKey(user.id));
        if (pending.length > 0) {
          const { error } = await supabase!
            .from('pomodoro_sessions')
            .upsert(pending.map((s) => mapPomodoroToDB(s, user.id)));
          if (!error) storage.setAll(pendingKey(user.id), []);
        }
        const stillPending = storage.getAll<PomodoroSession>(pendingKey(user.id));

        try {
          const { data, error } = await supabase!
            .from('pomodoro_sessions')
            .select('*')
            .eq('user_id', user.id);
          if (!error && data) {
            set({ sessions: [...data.map(mapPomodoroFromDB), ...stillPending], loaded: true });
            return;
          }
        } catch (e) {
          console.error('Error loading pomodoro sessions from Supabase:', e);
        }
        set((s) => ({ sessions: s.sessions.length ? s.sessions : stillPending, loaded: true }));
        return;
      }
      const sessions = storage.getAll<PomodoroSession>(COLLECTION);
      set({ sessions, loaded: true });
    },

    addSession: async (session) => {
      const { user, isGuest } = useAuthStore.getState();
      if (isSupabaseConfigured && !isGuest && user) {
        try {
          const { error } = await supabase!
            .from('pomodoro_sessions')
            .insert(mapPomodoroToDB(session, user.id));
          if (error) throw error;
        } catch (e) {
          // A finished session cannot be redone, so keep it and upload it on the next load.
          console.warn('Saved the focus session on this device until the cloud is reachable:', e);
          storage.create(pendingKey(user.id), session);
        }
      } else {
        storage.create(COLLECTION, session);
      }
      set((s) => ({ sessions: [...s.sessions, session] }));
    },

    setCategory: (currentCategory) => setTimer({ currentCategory }),
    setNotes: (currentNotes) => setTimer({ currentNotes }),

    startTimer: (totalSeconds) =>
      setTimer({
        isRunning: true,
        isPaused: false,
        endsAt: Date.now() + totalSeconds * 1000,
        timeRemaining: totalSeconds,
        totalTime: totalSeconds,
        currentSessionStart: new Date().toISOString(),
      }),

    pauseTimer: () => {
      const { endsAt, timeRemaining } = get();
      setTimer({
        isRunning: false,
        isPaused: true,
        endsAt: null,
        timeRemaining: endsAt ? secondsUntil(endsAt) : timeRemaining,
      });
    },

    resumeTimer: () =>
      setTimer({
        isRunning: true,
        isPaused: false,
        endsAt: Date.now() + get().timeRemaining * 1000,
      }),

    stopTimer: () =>
      setTimer({
        isRunning: false,
        isPaused: false,
        endsAt: null,
        timeRemaining: focusSeconds(),
        totalTime: focusSeconds(),
        mode: TimerMode.FOCUS,
        currentSessionStart: null,
      }),

    tick: () => {
      const { isRunning, endsAt, timeRemaining } = get();
      if (!isRunning || !endsAt) return;
      const next = secondsUntil(endsAt);
      if (next !== timeRemaining) set({ timeRemaining: next });
    },

    setMode: (mode) => setTimer({ mode }),

    setTimeRemaining: (seconds) => {
      const { isRunning, isPaused } = get();
      setTimer({
        timeRemaining: seconds,
        // Picking a duration while idle sets the whole length, so the ring starts full.
        ...(isRunning || isPaused ? {} : { totalTime: seconds }),
        ...(isRunning ? { endsAt: Date.now() + seconds * 1000 } : {}),
      });
    },

    beginPhase: (mode, seconds, autoStart, sessionCount) =>
      setTimer({
        mode,
        sessionCount,
        isRunning: autoStart,
        isPaused: false,
        endsAt: autoStart ? Date.now() + seconds * 1000 : null,
        timeRemaining: seconds,
        totalTime: seconds,
        currentSessionStart: autoStart ? new Date().toISOString() : null,
      }),

    syncTimerFromStorage: () => set(readSavedTimer() ?? idleTimer()),
  };
});
