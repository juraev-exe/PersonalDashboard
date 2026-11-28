// ============================================
// LifeOS — Authentication Store
// ============================================

import { create } from 'zustand';
import { supabase, isSupabaseConfigured } from '../services/supabase';
import type { User } from '../types';
import * as storage from '../services/storage';

interface AuthState {
  user: User | null;
  session: any | null;
  isGuest: boolean;
  loading: boolean;
  initialized: boolean;
  initializeAuth: () => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<{ error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  continueAsGuest: () => void;
  updateUserXp: (level: number, xp: number) => Promise<void>;
}

const GUEST_KEY = 'auth_is_guest';
const LEGACY_GUEST_KEY = 'isGuest';

/** Read the guest flag, migrating from the legacy key name if necessary. */
function readGuestFlag(): boolean {
  const current = storage.getValue<boolean | null>(GUEST_KEY, null);
  if (current !== null) return current;
  // Migrate from the legacy key used before this rename.
  const legacy = storage.getValue<boolean | null>(LEGACY_GUEST_KEY, null);
  if (legacy !== null) {
    storage.setValue(GUEST_KEY, legacy);
    return legacy;
  }
  // First visit on a Supabase-configured instance → show login, not guest.
  return !isSupabaseConfigured;
}

const defaultGuestUser: User = {
  id: 'guest',
  name: 'Guest User',
  email: 'guest@lifeos.local',
  level: 1,
  xp: 0,
  totalXp: 0,
  createdAt: new Date().toISOString(),
};

const initialIsGuest = readGuestFlag();

export const useAuthStore = create<AuthState>((set, get) => ({
  user: initialIsGuest ? defaultGuestUser : null,
  session: null,
  isGuest: initialIsGuest,
  loading: isSupabaseConfigured && !initialIsGuest,
  initialized: !isSupabaseConfigured || initialIsGuest,

  initializeAuth: async () => {
    if (!isSupabaseConfigured) {
      // Offline mode fallback
      const isGuest = readGuestFlag();
      if (isGuest) {
        set({ user: defaultGuestUser, session: null, isGuest: true, loading: false, initialized: true });
      } else {
        set({ user: null, session: null, isGuest: false, loading: false, initialized: true });
      }
      return;
    }

    try {
      // Check current session
      const { data: { session }, error } = await supabase!.auth.getSession();
      
      if (error) throw error;

      // Extract Google provider token if available on load
      if (session?.provider_token) {
        try {
          const { useSettingsStore } = await import('./settingsStore');
          useSettingsStore.getState().setIntegrationKey('googleCalendarToken', session.provider_token);
        } catch (e) {
          console.error('Error setting provider token on init:', e);
        }
      }

      // Listen for auth state changes
      supabase!.auth.onAuthStateChange(async (event, currentSession) => {
        if (currentSession?.user) {
          if (currentSession.provider_token) {
            try {
              const { useSettingsStore } = await import('./settingsStore');
              useSettingsStore.getState().setIntegrationKey('googleCalendarToken', currentSession.provider_token);
            } catch (e) {
              console.error('Error setting provider token on auth change:', e);
            }
          }
          
          // Fetch user profile from public.users table if session changes
          const { data: profile, error: profileError } = await supabase!
            .from('users')
            .select('*')
            .eq('id', currentSession.user.id)
            .single();

          if (profileError && profileError.code === 'PGRST116') {
            const newProfile: User = {
              id: currentSession.user.id,
              name: currentSession.user.user_metadata.name || 'User',
              email: currentSession.user.email || '',
              level: 1,
              xp: 0,
              totalXp: 0,
              createdAt: new Date().toISOString(),
            };

            const { error: insertError } = await supabase!
              .from('users')
              .insert({
                id: newProfile.id,
                name: newProfile.name,
                email: newProfile.email,
                level: newProfile.level,
                xp: newProfile.xp,
                total_xp: newProfile.totalXp,
                created_at: newProfile.createdAt,
              });

            if (!insertError) {
              set({ user: newProfile, session: currentSession, isGuest: false, loading: false, initialized: true });
            }
          } else if (!profileError && profile) {
            const formattedProfile: User = {
              id: profile.id,
              name: profile.name,
              email: profile.email,
              avatar: profile.avatar || undefined,
              level: profile.level,
              xp: profile.xp,
              totalXp: profile.total_xp,
              createdAt: profile.created_at,
              plan: profile.plan || 'free',
              stripeCustomerId: profile.stripe_customer_id || undefined,
              stripeSubscriptionId: profile.stripe_subscription_id || undefined,
              planExpiresAt: profile.plan_expires_at || undefined,
            };
            set({ user: formattedProfile, session: currentSession, isGuest: false, loading: false, initialized: true });
            import('./proStore').then(({ useProStore }) => useProStore.getState().syncFromUser(formattedProfile));
          }
        } else {
          // No active Supabase session — check if guest mode is enabled
          const isGuest = readGuestFlag();
          if (isGuest) {
            set({ user: defaultGuestUser, session: null, isGuest: true, loading: false, initialized: true });
          } else {
            set({ user: null, session: null, isGuest: false, loading: false, initialized: true });
          }
        }
      });

      if (session?.user) {
        // Fetch user profile from public.users table
        const { data: profile, error: profileError } = await supabase!
          .from('users')
          .select('*')
          .eq('id', session.user.id)
          .single();

        if (profileError && profileError.code === 'PGRST116') {
          // Profile doesn't exist yet, let's create it
          const newProfile: User = {
            id: session.user.id,
            name: session.user.user_metadata.name || 'User',
            email: session.user.email || '',
            level: 1,
            xp: 0,
            totalXp: 0,
            createdAt: new Date().toISOString(),
          };

          const { error: insertError } = await supabase!
            .from('users')
            .insert({
              id: newProfile.id,
              name: newProfile.name,
              email: newProfile.email,
              level: newProfile.level,
              xp: newProfile.xp,
              total_xp: newProfile.totalXp,
              created_at: newProfile.createdAt,
            });

          if (!insertError) {
            set({ user: newProfile, session, isGuest: false, loading: false, initialized: true });
            return;
          }
        } else if (!profileError && profile) {
          // Profile exists, load it
          const formattedProfile: User = {
            id: profile.id,
            name: profile.name,
            email: profile.email,
            avatar: profile.avatar || undefined,
            level: profile.level,
            xp: profile.xp,
            totalXp: profile.total_xp,
            createdAt: profile.created_at,
            plan: profile.plan || 'free',
            stripeCustomerId: profile.stripe_customer_id || undefined,
            stripeSubscriptionId: profile.stripe_subscription_id || undefined,
            planExpiresAt: profile.plan_expires_at || undefined,
          };
          set({ user: formattedProfile, session, isGuest: false, loading: false, initialized: true });
          // Hydrate proStore
          import('./proStore').then(({ useProStore }) => useProStore.getState().syncFromUser(formattedProfile));
          return;
        }
      }

      // No session, check if we have guest flag
      const isGuest = readGuestFlag();
      if (isGuest) {
        set({ user: defaultGuestUser, session: null, isGuest: true, loading: false, initialized: true });
      } else {
        set({ user: null, session: null, isGuest: false, loading: false, initialized: true });
      }
    } catch (e) {
      console.error('Error initializing auth:', e);
      set({ user: null, session: null, isGuest: false, loading: false, initialized: true });
    }
  },

  signUp: async (email, password, name) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase is not configured. Run in guest mode.' };
    }

    set({ loading: true });
    try {
      const { data, error } = await supabase!.auth.signUp({
        email,
        password,
        options: {
          data: { name },
        },
      });

      if (error) throw error;

      if (data.user) {
        // Create user profile row
        const newProfile = {
          id: data.user.id,
          name,
          email,
          level: 1,
          xp: 0,
          total_xp: 0,
          created_at: new Date().toISOString(),
        };

        const { error: insertError } = await supabase!
          .from('users')
          .insert(newProfile);

        if (insertError) throw insertError;

        const formattedProfile: User = {
          id: newProfile.id,
          name: newProfile.name,
          email: newProfile.email,
          level: newProfile.level,
          xp: newProfile.xp,
          totalXp: newProfile.total_xp,
          createdAt: newProfile.created_at,
        };

        set({ user: formattedProfile, session: data.session, isGuest: false, loading: false });
        storage.setValue(GUEST_KEY, false);
        return { error: null };
      }

      set({ loading: false });
      return { error: 'Verification email sent. Please check your inbox.' };
    } catch (e: any) {
      set({ loading: false });
      return { error: e.message || 'Error signing up.' };
    }
  },

  signIn: async (email, password) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase is not configured. Run in guest mode.' };
    }

    set({ loading: true });
    try {
      const { data, error } = await supabase!.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      if (data.session?.user) {
        // Fetch profile
        const { data: profile, error: profileError } = await supabase!
          .from('users')
          .select('*')
          .eq('id', data.session.user.id)
          .single();

        if (profileError && profileError.code === 'PGRST116') {
          // If profile row somehow does not exist, auto-create it
          const newProfile = {
            id: data.session.user.id,
            name: data.session.user.user_metadata.name || 'User',
            email: data.session.user.email || '',
            level: 1,
            xp: 0,
            total_xp: 0,
            created_at: new Date().toISOString(),
          };

          const { error: insertError } = await supabase!.from('users').insert(newProfile);
          if (insertError) throw insertError;

          const formattedProfile: User = {
            id: newProfile.id,
            name: newProfile.name,
            email: newProfile.email,
            level: newProfile.level,
            xp: newProfile.xp,
            totalXp: newProfile.total_xp,
            createdAt: newProfile.created_at,
          };
          set({ user: formattedProfile, session: data.session, isGuest: false, loading: false });
        } else if (!profileError && profile) {
          const formattedProfile: User = {
            id: profile.id,
            name: profile.name,
            email: profile.email,
            avatar: profile.avatar || undefined,
            level: profile.level,
            xp: profile.xp,
            totalXp: profile.total_xp,
            createdAt: profile.created_at,
            plan: profile.plan || 'free',
            stripeCustomerId: profile.stripe_customer_id || undefined,
            stripeSubscriptionId: profile.stripe_subscription_id || undefined,
            planExpiresAt: profile.plan_expires_at || undefined,
          };
          set({ user: formattedProfile, session: data.session, isGuest: false, loading: false });
          // Hydrate proStore
          import('./proStore').then(({ useProStore }) => useProStore.getState().syncFromUser(formattedProfile));
        }
        storage.setValue(GUEST_KEY, false);
        return { error: null };
      }

      set({ loading: false });
      return { error: 'Login failed. Please verify credentials.' };
    } catch (e: any) {
      set({ loading: false });
      return { error: e.message || 'Error signing in.' };
    }
  },

  signOut: async () => {
    set({ loading: true });
    try {
      if (isSupabaseConfigured && !get().isGuest) {
        await supabase!.auth.signOut();
      }
    } catch (e) {
      console.error('Error signing out of Supabase:', e);
    } finally {
      storage.setValue(GUEST_KEY, false);
      set({ user: null, session: null, isGuest: false, loading: false });
      import('./proStore').then(({ useProStore }) => useProStore.getState().resetPlan());
    }
  },

  continueAsGuest: () => {
    storage.setValue(GUEST_KEY, true);
    set({ user: defaultGuestUser, session: null, isGuest: true, loading: false });
    import('./proStore').then(({ useProStore }) => useProStore.getState().resetPlan());
  },

  updateUserXp: async (level, xp) => {
    const { user, isGuest } = get();
    if (!user) return;

    const updatedUser = { ...user, level, xp };

    if (!isGuest && isSupabaseConfigured) {
      try {
        await supabase!
          .from('users')
          .update({ level, xp })
          .eq('id', user.id);
      } catch (e) {
        console.error('Error updating profile in Supabase:', e);
      }
    }

    set({ user: updatedUser });
  },
}));
