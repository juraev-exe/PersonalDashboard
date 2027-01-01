// ============================================
// LifeOS — Device sync: linking, and syncing in the background
// ============================================

import { create } from 'zustand';
import { connectSupabase, isSupabaseConfigured } from '../services/supabase';
import { getValue, setValue } from '../services/storage';
import { createSyncCode, deriveKeys, type SyncKeys } from '../services/syncCrypto';
import {
  forgetSync,
  NoSharedDataError,
  noteLocalChanges,
  syncOnce,
  SYNCED_SETTINGS,
  type Collection,
  type Remote,
} from '../services/deviceSync';
import type { AppSettings } from '../types';
import { useCalendarStore } from './calendarStore';
import { useDayStore } from './dayStore';
import { useDetoxStore } from './detoxStore';
import { useFinanceStore } from './financeStore';
import { useGamificationStore } from './gamificationStore';
import { useGoalStore } from './goalStore';
import { useHabitStore } from './habitStore';
import { useJournalStore } from './journalStore';
import { useNoteStore } from './noteStore';
import { usePomodoroStore } from './pomodoroStore';
import { usePrayerStore } from './prayerStore';
import { useProjectStore } from './projectStore';
import { useSettingsStore } from './settingsStore';
import { useTaskStore } from './taskStore';
import { useUpkeepStore } from './upkeepStore';

const CODE_KEY = 'sync_code';
/** A new code that did not finish linking. The server may know it already, so the next try uses it again. */
const NEW_CODE_KEY = 'sync_new_code';
const LAST_KEY = 'sync_last';
/** Tells other tabs which collections changed. */
const CHANGED_KEY = 'sync_changed';
const LOOK_EVERY_MS = 4_000;
const PULL_EVERY_MS = 30_000;
/** Fired after changes from another device were put in place, for the few parts that keep no store. */
export const SYNCED_EVENT = 'lifeos:synced';

interface DeviceSyncState {
  code: string | null;
  syncing: boolean;
  lastSyncedAt: number | null;
  error: string;
  /** Starts sharing this device's data under a new code. */
  start: () => Promise<boolean>;
  /** Joins the devices that use this code. */
  join: (code: string) => Promise<boolean>;
  /** Stops syncing here. Everything stays on this device. */
  stop: () => void;
  syncNow: () => Promise<void>;
}

const loadDetox = () => useDetoxStore.getState().loadDetoxData();
const loadHabits = () => useHabitStore.getState().loadHabits();
const loadGamification = () => useGamificationStore.getState().loadGamification();
const RELOAD: Partial<Record<Collection, () => unknown>> = {
  daily_checkin_v1: () => window.dispatchEvent(new Event('lifeos:checkin-updated')),
  tasks: () => useTaskStore.getState().loadTasks(),
  habits: loadHabits,
  habit_logs: loadHabits,
  prayer_logs: () => usePrayerStore.getState().loadPrayers(),
  day_entries_guest: () => useDayStore.getState().load(),
  notes: () => useNoteStore.getState().loadNotes(),
  projects: () => useProjectStore.getState().loadProjects(),
  goals: () => useGoalStore.getState().loadGoals(),
  journal_entries: () => useJournalStore.getState().loadEntries(),
  calendar_events: () => useCalendarStore.getState().loadEvents(),
  transactions: () => useFinanceStore.getState().loadTransactions(),
  upkeep: () => useUpkeepStore.getState().load(),
  bad_habits: loadDetox,
  bad_habit_logs: loadDetox,
  screentime_logs: loadDetox,
  pomodoro_sessions: () => usePomodoroStore.getState().loadSessions(),
  achievements: loadGamification,
  xp: loadGamification,
  settings: () => {
    const saved = getValue<Partial<AppSettings>>('settings', {});
    useSettingsStore.setState(Object.fromEntries(SYNCED_SETTINGS.filter((k) => k in saved).map((k) => [k, saved[k]])));
  },
};

function reload(changed: Iterable<Collection>): void {
  for (const load of new Set([...changed].map((c) => RELOAD[c]))) void load?.();
  window.dispatchEvent(new Event(SYNCED_EVENT));
}

const remote = (keys: SyncKeys): Remote => ({
  pull: async (since) => {
    const { data, error } = await (await connectSupabase())!.rpc('lifeos_sync_pull', { p_secret: keys.secret, p_since: since });
    if (error) throw error;
    return data;
  },
  push: async (rows) => {
    const { error } = await (await connectSupabase())!.rpc('lifeos_sync_push', { p_secret: keys.secret, p_rows: rows });
    if (error) throw error;
  },
});

function explain(e: unknown): string {
  if (e instanceof NoSharedDataError) return 'No data was found for this code. Check it and try again.';
  if (!navigator.onLine) return "You're offline. LifeOS will sync when you're back online.";
  const { code, message } = (e ?? {}) as { code?: string; message?: string };
  if (code === 'PGRST202') return "Sync isn't set up on the server yet.";
  if (message?.includes('space is full')) return 'The shared storage is full.';
  if (message?.includes('no more spaces')) {
    return 'The server takes no new codes. Enter the code from a device that already syncs.';
  }
  return 'Could not sync. LifeOS will try again.';
}

/** One round at a time, also across tabs. */
const exclusively = <T,>(work: () => Promise<T>): Promise<T> =>
  navigator.locks ? (navigator.locks.request('lifeos-sync', work) as Promise<T>) : work();

let keys: { code: string; ready: Promise<SyncKeys> } | null = null;
function keysFor(code: string): Promise<SyncKeys> {
  if (keys?.code !== code) keys = { code, ready: deriveKeys(code) };
  return keys.ready;
}

let running: Promise<void> | null = null;

export const useDeviceSyncStore = create<DeviceSyncState>((set, get) => {
  const round = async (code: string, mustExist: boolean) => {
    const changed = await exclusively(async () => syncOnce(await keysFor(code), remote(await keysFor(code)), { mustExist }));
    if (changed.size > 0) {
      reload(changed);
      setValue(CHANGED_KEY, { at: Date.now(), collections: [...changed] });
    }
    const lastSyncedAt = Date.now();
    setValue(LAST_KEY, lastSyncedAt);
    set({ lastSyncedAt, error: '' });
  };

  const link = async (code: string, mustExist: boolean): Promise<boolean> => {
    if (get().syncing) return false;
    if (!isSupabaseConfigured) {
      set({ error: 'This copy of LifeOS has no sync server.' });
      return false;
    }
    set({ syncing: true, error: '' });
    try {
      forgetSync();
      await round(code, mustExist);
      setValue(CODE_KEY, code);
      set({ code });
      return true;
    } catch (e) {
      console.error('Could not link this device:', e);
      forgetSync();
      set({ error: explain(e) });
      return false;
    } finally {
      set({ syncing: false });
    }
  };

  return {
    code: getValue<string | null>(CODE_KEY, null),
    syncing: false,
    lastSyncedAt: getValue<number | null>(LAST_KEY, null),
    error: '',
    start: async () => {
      const code = getValue<string | null>(NEW_CODE_KEY, null) ?? createSyncCode();
      setValue(NEW_CODE_KEY, code);
      const linked = await link(code, false);
      if (linked) localStorage.removeItem(`lifeos_${NEW_CODE_KEY}`);
      return linked;
    },
    join: (code) => link(code, true),
    stop: () => {
      localStorage.removeItem(`lifeos_${CODE_KEY}`);
      localStorage.removeItem(`lifeos_${LAST_KEY}`);
      forgetSync();
      keys = null;
      set({ code: null, lastSyncedAt: null, error: '' });
    },
    syncNow: () => {
      const { code } = get();
      if (!code || !isSupabaseConfigured || get().syncing) return running ?? Promise.resolve();
      set({ syncing: true });
      running = round(code, false)
        .catch((e) => {
          console.warn('Could not sync:', e);
          set({ error: explain(e) });
        })
        .finally(() => {
          running = null;
          set({ syncing: false });
          // Stopped while a round was running: leave nothing of it behind.
          if (!get().code) forgetSync();
        });
      return running;
    },
  };
});

/** Sends changes soon after they are made and looks for others' while the app is open. */
export function keepDevicesInSync(): () => void {
  let lastTry = 0;
  const run = () => {
    lastTry = Date.now();
    void useDeviceSyncStore.getState().syncNow();
  };
  const look = () => {
    const { code, syncing, error } = useDeviceSyncStore.getState();
    if (!code || syncing) return;
    const waiting = noteLocalChanges();
    if (!navigator.onLine) return;
    const since = Date.now() - lastTry;
    if ((waiting && !error) || (!document.hidden && since > PULL_EVERY_MS)) run();
  };
  const onVisibility = () => {
    if (!useDeviceSyncStore.getState().code) return;
    if (document.hidden) look();
    else run();
  };
  const onLeave = () => {
    if (useDeviceSyncStore.getState().code) noteLocalChanges();
  };
  const onOtherTab = (e: StorageEvent) => {
    if (e.key === `lifeos_${CHANGED_KEY}` && e.newValue) reload(JSON.parse(e.newValue).collections);
    if (e.key === `lifeos_${CODE_KEY}`) useDeviceSyncStore.setState({ code: getValue<string | null>(CODE_KEY, null) });
  };

  if (useDeviceSyncStore.getState().code) run();
  const timer = setInterval(look, LOOK_EVERY_MS);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onLeave);
  window.addEventListener('online', run);
  window.addEventListener('storage', onOtherTab);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onLeave);
    window.removeEventListener('online', run);
    window.removeEventListener('storage', onOtherTab);
  };
}
