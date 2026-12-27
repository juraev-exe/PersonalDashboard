import { beforeEach, expect, it, vi } from 'vitest';
import { useAuthStore } from './authStore';
import { useHabitStore } from './habitStore';
import { useToastStore } from './toastStore';

const cloud = vi.hoisted(() => {
  const insert = vi.fn();
  return { insert, supabase: { from: () => ({ insert }) }, isSupabaseConfigured: true };
});
vi.mock('../services/supabase', () => cloud);

const draft = { name: 'Read', icon: 'Book', frequency: 'daily' as const, dailyTarget: 1, color: '#000000' };

beforeEach(() => {
  localStorage.clear();
  useHabitStore.setState({ habits: [], logs: [] });
  useToastStore.setState({ toast: null });
  useAuthStore.setState({ user: { id: 'u1' } as never, isGuest: false });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

it.each([
  ['refuses', async () => ({ error: { message: 'no such column' } })],
  ['cannot be reached', async () => { throw new Error('offline'); }],
])('keeps a new habit and says so when the account %s', async (_case, answer) => {
  cloud.insert.mockImplementationOnce(answer);
  await useHabitStore.getState().addHabit(draft);
  expect(useHabitStore.getState().habits).toHaveLength(1);
  expect(useToastStore.getState().toast?.message).toMatch(/only on this device/);
});

it('says nothing when the account saved the habit', async () => {
  cloud.insert.mockResolvedValueOnce({ error: null });
  await useHabitStore.getState().addHabit(draft);
  expect(useToastStore.getState().toast).toBeNull();
});
