// ============================================
// LifeOS — Local User
// LifeOS is a personal app with no accounts. Everything is saved in this browser.
// ============================================

import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';
import { connectSupabase } from '../services/supabase';
import { useSettingsStore } from './settingsStore';
import type { User } from '../types';

interface AuthState {
  user: User | null;
  /** From connecting Google in Settings. It proves who is asking for the server's Notion key, and never changes where data is saved. */
  session: Session | null;
  isGuest: boolean;
  initialized: boolean;
  /** Follows the Google connection. Returns a function that stops it. */
  watchConnection: () => () => void;
  updateUserXp: (level: number, xp: number) => Promise<void>;
}

const localUser: User = {
  id: 'guest',
  name: 'My LifeOS',
  email: '',
  level: 1,
  xp: 0,
  totalXp: 0,
  createdAt: new Date().toISOString(),
};

export const useAuthStore = create<AuthState>((set) => ({
  user: localUser,
  session: null,
  isGuest: true,
  initialized: true,

  watchConnection: () => {
    let stopped = false;
    let stop = () => {};
    connectSupabase().then(
      (client) => {
        if (!client || stopped) return;
        const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
          set({ session });
          // Only present right after returning from Google.
          if (session?.provider_token) {
            useSettingsStore.getState().setGoogleSession(session.provider_token, session.user.email ?? '');
          }
        });
        stop = () => subscription.unsubscribe();
      },
      (e) => console.warn('Could not load the Google connection:', e)
    );
    return () => {
      stopped = true;
      stop();
    };
  },

  updateUserXp: async (level, xp) => set((s) => (s.user ? { user: { ...s.user, level, xp } } : {})),
}));
