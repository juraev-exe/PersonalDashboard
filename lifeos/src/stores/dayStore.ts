// ============================================
// LifeOS — My Day Store (water, food, sleep, exercise, daily plan)
// ============================================
// Every change is saved on this device first and then sent to the account, so
// logging works offline. Entries that did not arrive are sent again later.

import { create } from 'zustand';
import { format, subDays } from 'date-fns';
import { v4 as uuid } from 'uuid';
import type { DayEntry } from '../types';
import * as storage from '../services/storage';
import { supabase, isSupabaseConfigured } from '../services/supabase';
import { mapDayEntryFromDB, mapDayEntryToDB } from '../services/dbMapper';
import { useAuthStore } from './authStore';

/** How far back My Day goes. */
export const HISTORY_DAYS = 90;
const PAGE = 1000;
const PULL_AGAIN_AFTER_MS = 5 * 60 * 1000;

type NewEntry = Pick<DayEntry, 'kind' | 'date'> & Partial<Pick<DayEntry, 'amount' | 'title' | 'startTime' | 'endTime' | 'taskId' | 'done'>>;
type EntryPatch = Partial<Pick<DayEntry, 'amount' | 'title' | 'startTime' | 'endTime' | 'done' | 'deleted'>>;

interface DayState {
  /** Includes removed entries, marked `deleted`. */
  entries: DayEntry[];
  /** The collection `entries` came from. */
  owner: string;
  /** The account could not be reached, or has no table for this yet. */
  syncFailed: boolean;
  /** This browser refused to save. The latest entries exist only until the page closes. */
  saveFailed: boolean;
  /** Tries to save everything on screen again. */
  saveAgain: () => void;
  load: () => Promise<void>;
  addEntries: (entries: NewEntry[]) => DayEntry[];
  updateEntry: (id: string, patch: EntryPatch) => void;
}

/** Signed-in account to sync with. Null for guests and without Supabase. */
function cloudUser(): string | null {
  const { user, isGuest } = useAuthStore.getState();
  return isSupabaseConfigured && !isGuest && user ? user.id : null;
}

/** Separate per account, so two people on one computer never see or upload each other's day. */
function collection(): string {
  const { user, isGuest } = useAuthStore.getState();
  return `day_entries_${isGuest || !user ? 'guest' : user.id}`;
}

/** Every entry once, in its latest version. */
export function mergeEntries(...lists: DayEntry[][]): DayEntry[] {
  const byId = new Map<string, DayEntry>();
  for (const entry of lists.flat()) {
    const known = byId.get(entry.id);
    if (!known || entry.updatedAt > known.updatedAt || (entry.updatedAt === known.updatedAt && entry.synced)) {
      byId.set(entry.id, entry);
    }
  }
  return [...byId.values()];
}

let lastPull = 0;
let queue: Promise<void> = Promise.resolve();

export const useDayStore = create<DayState>((set, get) => {
  /** Another tab may have saved since, so its entries are merged in and not overwritten. */
  const latest = (key: string) =>
    mergeEntries(storage.getAll<DayEntry>(key), get().owner === key ? get().entries : []);

  const commit = (changed: DayEntry[], key = collection()) => {
    const entries = mergeEntries(latest(key), changed);
    let saveFailed = false;
    try {
      storage.setAll(key, entries);
    } catch (e) {
      console.error('Could not save My Day on this device:', e);
      saveFailed = true;
    }
    if (key === collection()) set({ entries, owner: key, saveFailed });
  };

  const pull = async (userId: string, key: string) => {
    const since = format(subDays(new Date(), HISTORY_DAYS), 'yyyy-MM-dd');
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase!
        .from('day_entries')
        .select('*')
        .eq('user_id', userId)
        .gte('date', since)
        .order('id')
        .range(from, from + PAGE - 1);
      if (error) throw error;
      commit(data.map(mapDayEntryFromDB), key);
      if (data.length < PAGE) return;
    }
  };

  const push = async (userId: string, key: string) => {
    const waiting = latest(key).filter((e) => !e.synced);
    for (let i = 0; i < waiting.length; i += PAGE) {
      const batch = waiting.slice(i, i + PAGE);
      const { error } = await supabase!.from('day_entries').upsert(batch.map((e) => mapDayEntryToDB(e, userId)));
      if (error) throw error;
      // An entry edited meanwhile has a later version, which stays and is sent next.
      commit(batch.map((e) => ({ ...e, synced: true })), key);
    }
  };

  /** One at a time, so an older version never arrives after a newer one. */
  const sync = (withPull: boolean): Promise<void> => {
    const userId = cloudUser();
    if (!userId) {
      // A warning left by the account that was signed in before.
      set({ syncFailed: false });
      return Promise.resolve();
    }
    const key = collection();
    queue = queue.then(async () => {
      if (key !== collection()) return;
      try {
        if (withPull) {
          await pull(userId, key);
          lastPull = Date.now();
        }
        await push(userId, key);
        if (key === collection()) set({ syncFailed: false });
      } catch (e) {
        console.warn('My Day is saved on this device but not in the account yet:', e);
        if (key === collection()) set({ syncFailed: true });
      }
    });
    return queue;
  };

  return {
    entries: [],
    owner: '',
    syncFailed: false,
    saveFailed: false,

    saveAgain: () => commit([]),

    load: async () => {
      const key = collection();
      set({ entries: latest(key), owner: key });
      await sync(true);
    },

    addEntries: (added) => {
      const now = new Date().toISOString();
      const entries = added.map(
        (e): DayEntry => ({ amount: 0, title: '', done: false, ...e, id: uuid(), createdAt: now, updatedAt: now })
      );
      commit(entries);
      void sync(false);
      return entries;
    },

    updateEntry: (id, patch) => {
      const entry = latest(collection()).find((e) => e.id === id);
      if (!entry) return;
      // Always later than the version it replaces, even within a millisecond or on a clock that is behind.
      const updatedAt = new Date(Math.max(Date.now(), Date.parse(entry.updatedAt) + 1)).toISOString();
      commit([{ ...entry, ...patch, updatedAt, synced: false }]);
      void sync(false);
    },
  };
});

/** Sends waiting entries once back online, and fetches other devices' entries on return to the tab. */
export function keepDayInSync(): () => void {
  const onOnline = () => void useDayStore.getState().load();
  const onReturn = () => {
    if (!document.hidden && Date.now() - lastPull > PULL_AGAIN_AFTER_MS) void useDayStore.getState().load();
  };
  window.addEventListener('online', onOnline);
  document.addEventListener('visibilitychange', onReturn);
  return () => {
    window.removeEventListener('online', onOnline);
    document.removeEventListener('visibilitychange', onReturn);
  };
}
