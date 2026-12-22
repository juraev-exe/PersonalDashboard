// ============================================
// LifeOS — Settings Store (Theme + App Config)
// ============================================

import { create } from 'zustand';
import type { AppSettings, PomodoroPreset } from '../types';
import { getValue, setValue } from '../services/storage';
import { pomodoroPresets } from '../data/seed';

interface SettingsState extends AppSettings {
  setTheme: (theme: 'dark' | 'light') => void;
  toggleTheme: (origin?: { x: number; y: number }) => void;
  setPomodoroPreset: (preset: PomodoroPreset) => void;
  setAutoStartBreaks: (v: boolean) => void;
  setAutoStartFocus: (v: boolean) => void;
  setSoundEnabled: (v: boolean) => void;
  setNotificationsEnabled: (v: boolean) => void;
  setSidebarCollapsed: (v: boolean) => void;
  toggleSidebar: () => void;
  toggleSidebarAutoHide: () => void;
  setSidebarAutoHide: (v: boolean) => void;
  setIntegrationKey: (key: keyof AppSettings, value: string) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  integrationsModalOpen: boolean;
  openIntegrationsModal: () => void;
  closeIntegrationsModal: () => void;
  /** Called after OAuth redirect — stores the provider token + email */
  setGoogleSession: (token: string, email: string) => void;
  clearGoogleSession: () => void;
}


const defaultSettings: AppSettings = {
  theme: 'light',
  pomodoroPreset: pomodoroPresets[0],
  autoStartBreaks: false,
  autoStartFocus: false,
  soundEnabled: true,
  notificationsEnabled: true,
  sidebarCollapsed: false,
  githubUsername: 'juraev-exe',
  codeforcesHandle: 'AbubakrJ',
  // Only a key typed in by hand. The shared one stays on the server, see notionConnectionStore.
  notionApiKey: '',
  notionDatabaseId: '',
  notionParentType: 'database',
  notionTasksDatabaseId: '',
  notionHabitsDatabaseId: '',
  microsoftAccessToken: '',
  microsoftTodoListId: '',
  spotifyPlaylistUrl: 'https://open.spotify.com/playlist/37i9dQZF1DX8UebgpwzvUh',
  sidebarAutoHide: false,
  location: { name: 'Dushanbe', latitude: 38.5598, longitude: 68.787 },
  prayerMethod: 'MuslimWorldLeague',
  asrMethod: 'hanafi',
  prayerReminders: true,
  eveningReview: true,
  weeklyFocusGoalHours: 14,
  habitAutomations: {},
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
};

const loadSettings = (): AppSettings => {
  const loaded = getValue<AppSettings>('settings', defaultSettings);
  return {
    ...defaultSettings,
    ...loaded,
    // `??`, not `||`: a cleared handle turns that panel off and must stay cleared.
    githubUsername: loaded.githubUsername ?? defaultSettings.githubUsername,
    codeforcesHandle: loaded.codeforcesHandle ?? defaultSettings.codeforcesHandle,
    supabaseUrl: loaded.supabaseUrl || import.meta.env.VITE_SUPABASE_URL || defaultSettings.supabaseUrl,
    supabaseAnonKey: loaded.supabaseAnonKey || import.meta.env.VITE_SUPABASE_ANON_KEY || defaultSettings.supabaseAnonKey,
  };
};

const applyThemeToDom = (theme: 'dark' | 'light') => {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme === 'dark' ? '#0E130F' : '#F6F4EE');
  }
};

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...loadSettings(),

  setTheme: (theme) => set((s) => {
    const next = { ...s, theme };
    setValue('settings', next);
    applyThemeToDom(theme);
    return { theme };
  }),

  toggleTheme: (origin) => {
    const current = get().theme;
    const nextTheme: 'dark' | 'light' = current === 'dark' ? 'light' : 'dark';
    const commit = () => {
      set((s) => {
        const next = { ...s, theme: nextTheme };
        setValue('settings', next);
        applyThemeToDom(nextTheme);
        return { theme: nextTheme };
      });
    };

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };

    if (!reduceMotion && typeof doc.startViewTransition === 'function') {
      const x = origin?.x ?? window.innerWidth - 64;
      const y = origin?.y ?? 28;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );
      const transition = doc.startViewTransition(commit);
      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 520,
              easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
              pseudoElement: '::view-transition-new(root)',
            }
          );
        })
        .catch(() => {});
      return;
    }

    commit();
  },

  setPomodoroPreset: (pomodoroPreset) => set((s) => {
    const next = { ...s, pomodoroPreset };
    setValue('settings', next);
    return { pomodoroPreset };
  }),

  setAutoStartBreaks: (autoStartBreaks) => set((s) => {
    const next = { ...s, autoStartBreaks };
    setValue('settings', next);
    return { autoStartBreaks };
  }),

  setAutoStartFocus: (autoStartFocus) => set((s) => {
    const next = { ...s, autoStartFocus };
    setValue('settings', next);
    return { autoStartFocus };
  }),

  setSoundEnabled: (soundEnabled) => set((s) => {
    const next = { ...s, soundEnabled };
    setValue('settings', next);
    return { soundEnabled };
  }),

  setNotificationsEnabled: (notificationsEnabled) => set((s) => {
    const next = { ...s, notificationsEnabled };
    setValue('settings', next);
    return { notificationsEnabled };
  }),

  setSidebarCollapsed: (sidebarCollapsed) => set((s) => {
    const next = { ...s, sidebarCollapsed };
    setValue('settings', next);
    return { sidebarCollapsed };
  }),

  toggleSidebar: () => set((s) => {
    const sidebarCollapsed = !s.sidebarCollapsed;
    const next = { ...s, sidebarCollapsed };
    setValue('settings', next);
    return { sidebarCollapsed };
  }),

  toggleSidebarAutoHide: () => set((s) => {
    const sidebarAutoHide = !s.sidebarAutoHide;
    const next = { ...s, sidebarAutoHide };
    setValue('settings', next);
    return { sidebarAutoHide };
  }),

  setSidebarAutoHide: (sidebarAutoHide) => set((s) => {
    const next = { ...s, sidebarAutoHide };
    setValue('settings', next);
    return { sidebarAutoHide };
  }),

  setIntegrationKey: (key, value) => set((s) => {
    const next = { ...s, [key]: value };
    setValue('settings', next);
    return { [key]: value } as Partial<SettingsState>;
  }),

  updateSettings: (patch) => set((s) => {
    setValue('settings', { ...s, ...patch });
    return patch;
  }),

  integrationsModalOpen: false,
  openIntegrationsModal: () => set({ integrationsModalOpen: true }),
  closeIntegrationsModal: () => set({ integrationsModalOpen: false }),

  setGoogleSession: (token, email) => set((s) => {
    const next = { ...s, googleCalendarToken: token, googleUserEmail: email };
    setValue('settings', next);
    return { googleCalendarToken: token, googleUserEmail: email };
  }),

  clearGoogleSession: () => set((s) => {
    const next = { ...s, googleCalendarToken: '', googleUserEmail: '' };
    setValue('settings', next);
    return { googleCalendarToken: '', googleUserEmail: '' };
  }),
}));
