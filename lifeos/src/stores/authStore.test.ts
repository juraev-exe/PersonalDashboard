import { beforeEach, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ listener: null as null | ((event: string, session: unknown) => void) }));
vi.mock('../services/supabase', () => ({
  isSupabaseConfigured: true,
  connectSupabase: async () => ({
    auth: {
      onAuthStateChange: (listener: (event: string, session: unknown) => void) => {
        auth.listener = listener;
        return { data: { subscription: { unsubscribe: () => { auth.listener = null; } } } };
      },
    },
  }),
}));

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});

it('opens as the local user without an account, even after an earlier sign-out', async () => {
  localStorage.setItem('lifeos_auth_is_guest', 'false');
  const { useAuthStore } = await import('./authStore');
  expect(useAuthStore.getState()).toMatchObject({ user: { id: 'guest' }, isGuest: true, initialized: true });
});

it('keeps the local user when Google is connected', async () => {
  const { useAuthStore } = await import('./authStore');
  const { useSettingsStore } = await import('./settingsStore');
  const stop = useAuthStore.getState().watchConnection();
  await vi.waitFor(() => expect(auth.listener).not.toBeNull());
  const session = { user: { id: 'u1', email: 'me@example.com' }, access_token: 't', provider_token: 'google-token' };
  auth.listener!('SIGNED_IN', session);
  expect(useAuthStore.getState()).toMatchObject({ user: { id: 'guest' }, isGuest: true, session });
  expect(useSettingsStore.getState().googleCalendarToken).toBe('google-token');

  // A refreshed session carries no Google token, and must not clear the stored one.
  auth.listener!('TOKEN_REFRESHED', { ...session, provider_token: undefined });
  expect(useSettingsStore.getState().googleCalendarToken).toBe('google-token');
  stop();
  expect(auth.listener).toBeNull();
});

it('does not start watching when it was stopped before the library arrived', async () => {
  const { useAuthStore } = await import('./authStore');
  useAuthStore.getState().watchConnection()();
  await new Promise((r) => setTimeout(r));
  expect(auth.listener).toBeNull();
});
