// ============================================
// LifeOS — Background Sync Status
// ============================================

import { create } from 'zustand';
import { getValue, setValue } from '../services/storage';

export type SyncSource = 'Notion' | 'Microsoft To Do' | 'Google Calendar';

interface SyncState {
  isSyncing: boolean;
  lastSyncAt: number | null;
  /** What went wrong in the latest run, by source. */
  errors: Partial<Record<SyncSource, string>>;
  start: () => void;
  finish: (errors: SyncState['errors'], anySucceeded: boolean) => void;
}

const LAST_SYNC_KEY = 'last_sync_at';

export const useSyncStore = create<SyncState>((set, get) => ({
  isSyncing: false,
  lastSyncAt: getValue<number | null>(LAST_SYNC_KEY, null),
  errors: {},
  start: () => set({ isSyncing: true }),
  finish: (errors, anySucceeded) => {
    const lastSyncAt = anySucceeded ? Date.now() : get().lastSyncAt;
    if (anySucceeded) setValue(LAST_SYNC_KEY, lastSyncAt);
    set({ isSyncing: false, errors, lastSyncAt });
  },
}));
