// ============================================
// LifeOS — Notion Connection
// The Notion key stays on the server. The browser only learns whether it can be used.
// ============================================

import { create } from 'zustand';
import { useAuthStore } from './authStore';
import { useSettingsStore } from './settingsStore';
import { isInstalledApp } from '../services/platform';

interface NotionConnectionState {
  /** The server holds a Notion key that this person may use. */
  serverKey: boolean;
  refresh: () => Promise<void>;
}

/** Asks our own server to use its key. The sign-in token proves who is asking. */
export function serverKeyHeaders(): Record<string, string> {
  const session = useAuthStore.getState().session?.access_token;
  return { 'X-LifeOS-Notion': 'server', ...(session ? { 'X-LifeOS-Session': session } : {}) };
}

export const useNotionConnectionStore = create<NotionConnectionState>((set) => ({
  serverKey: false,
  refresh: async () => {
    // The server shares its key with the website only. The apps need one of their own.
    if (isInstalledApp) return;
    const storedKey = useSettingsStore.getState().notionApiKey;
    try {
      const response = await fetch('/api/notion/connection', {
        headers: { ...serverKeyHeaders(), ...(storedKey ? { Authorization: `Bearer ${storedKey}` } : {}) },
        signal: AbortSignal.timeout(15_000),
      });
      const status = response.ok ? await response.json() : null;
      if (status?.connected !== true) return set({ serverKey: false });

      const { notionDatabaseId, notionTasksDatabaseId, updateSettings } = useSettingsStore.getState();
      const patch: Parameters<typeof updateSettings>[0] = {};
      // Earlier versions copied the server's key into this browser. Remove that copy.
      if (status.sameKey) patch.notionApiKey = '';
      if (status.databaseId && !notionDatabaseId) patch.notionDatabaseId = status.databaseId;
      if (status.databaseId && !notionTasksDatabaseId) patch.notionTasksDatabaseId = status.databaseId;
      if (Object.keys(patch).length > 0) updateSettings(patch);
      set({ serverKey: true });
    } catch {
      set({ serverKey: false });
    }
  },
}));

/** Notion can be used: with a key typed into Settings, or with the server's key. */
export const isNotionReady = () =>
  Boolean(useSettingsStore.getState().notionApiKey || useNotionConnectionStore.getState().serverKey);

export function useNotionReady(): boolean {
  const ownKey = useSettingsStore((s) => Boolean(s.notionApiKey));
  const serverKey = useNotionConnectionStore((s) => s.serverKey);
  return ownKey || serverKey;
}
