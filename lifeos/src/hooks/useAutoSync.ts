// ============================================
// LifeOS — Automatic Background Refresh
// Tasks (Notion, Microsoft To Do), Google Calendar, weather, developer activity
// ============================================

import { useEffect } from 'react';
import { useTaskStore } from '../stores/taskStore';
import { useCalendarStore } from '../stores/calendarStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useAuthStore } from '../stores/authStore';
import { isNotionReady, useNotionConnectionStore, useNotionReady } from '../stores/notionConnectionStore';
import { useWeatherStore } from '../stores/weatherStore';
import { useDeveloperActivityStore } from '../stores/developerActivityStore';
import { useSyncStore, type SyncSource } from '../stores/syncStore';

const SYNC_EVERY_MS = 10 * 60 * 1000;
/** Returning to the tab syncs again only if the last run is older than this. */
const STALE_AFTER_MS = 5 * 60 * 1000;
const CHECK_EVERY_MS = 60 * 1000;

let lastAttempt = 0;

/**
 * Sync every connected service. One failing never blocks the others.
 * Resolves to false when there was nothing to run.
 */
export async function syncConnectedServices(): Promise<boolean> {
  // Before tasks have loaded, everything remote looks new and would be duplicated.
  if (!useTaskStore.getState().loaded || useSyncStore.getState().isSyncing || !navigator.onLine) {
    return false;
  }

  const { notionTasksDatabaseId, microsoftAccessToken, googleCalendarToken } =
    useSettingsStore.getState();
  const jobs: [SyncSource, () => Promise<unknown>][] = [];
  if (isNotionReady() && notionTasksDatabaseId) {
    jobs.push(['Notion', () => useTaskStore.getState().syncFromNotion()]);
  }
  if (microsoftAccessToken) {
    jobs.push(['Microsoft To Do', () => useTaskStore.getState().syncFromMicrosoftTodo()]);
  }
  if (googleCalendarToken) {
    jobs.push(['Google Calendar', () => useCalendarStore.getState().syncGoogleEvents()]);
  }
  if (jobs.length === 0) return false;

  lastAttempt = Date.now();
  useSyncStore.getState().start();
  const errors: Partial<Record<SyncSource, string>> = {};
  for (const [source, job] of jobs) {
    try {
      await job();
    } catch (err) {
      const timedOut = err instanceof Error && err.name === 'TimeoutError';
      errors[source] = timedOut
        ? `${source} did not answer in time`
        : err instanceof Error
          ? err.message
          : 'Sync failed';
    }
  }
  useSyncStore.getState().finish(errors, Object.keys(errors).length < jobs.length);
  return true;
}

/** Public feeds. Each store decides for itself whether its copy is still fresh. */
function refreshFeeds() {
  if (!navigator.onLine) return;
  void useWeatherStore.getState().refresh();
  void useDeveloperActivityStore.getState().loadGitHub();
  void useDeveloperActivityStore.getState().loadCodeforces();
}

export function useAutoSync() {
  const tasksLoaded = useTaskStore((s) => s.loaded);
  const notionApiKey = useSettingsStore((s) => s.notionApiKey);
  const notionReady = useNotionReady();
  const accountId = useAuthStore((s) => s.session?.user?.id as string | undefined);
  const notionTasksDatabaseId = useSettingsStore((s) => s.notionTasksDatabaseId);
  const microsoftAccessToken = useSettingsStore((s) => s.microsoftAccessToken);
  const googleCalendarToken = useSettingsStore((s) => s.googleCalendarToken);
  const location = useSettingsStore((s) => s.location);

  // Whether the server's Notion key may be used depends on who is signed in.
  useEffect(() => {
    void useNotionConnectionStore.getState().refresh();
  }, [accountId]);

  useEffect(() => {
    if (!googleCalendarToken) useCalendarStore.setState({ googleEvents: [] });
    // Connections are typed or pasted in Settings, so let the value settle first.
    const timer = setTimeout(() => void syncConnectedServices(), 1500);
    return () => clearTimeout(timer);
  }, [tasksLoaded, notionReady, notionApiKey, notionTasksDatabaseId, microsoftAccessToken, googleCalendarToken]);

  useEffect(() => {
    void useWeatherStore.getState().refresh();
  }, [location]);

  useEffect(() => {
    const runIfOlderThan = (age: number) => {
      if (document.hidden) return;
      refreshFeeds();
      if (Date.now() - lastAttempt > age) void syncConnectedServices();
    };
    const onInterval = () => runIfOlderThan(SYNC_EVERY_MS);
    const onReturn = () => runIfOlderThan(STALE_AFTER_MS);
    const onOnline = () => runIfOlderThan(0);

    refreshFeeds();
    const timer = setInterval(onInterval, CHECK_EVERY_MS);
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('online', onOnline);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('online', onOnline);
    };
  }, []);
}
