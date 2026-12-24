import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { CalendarEvent } from '../types';
import { getAll } from '../services/storage';
import { useAuthStore } from './authStore';
import { useCalendarStore } from './calendarStore';

const cloud = vi.hoisted(() => {
  const update = vi.fn((_: object) => ({ eq: async () => ({ error: null }) }));
  const insert = vi.fn(async (_: object) => ({ error: null as Error | null }));
  const remove = vi.fn(async (_column: string, _ids: string[]) => ({ error: null as Error | null }));
  return {
    update, insert, remove,
    supabase: { from: () => ({ update, insert, delete: () => ({ in: remove }) }) },
    isSupabaseConfigured: false,
  };
});
vi.mock('../services/supabase', () => cloud);

const fields = (title: string): Omit<CalendarEvent, 'id'> => ({
  title, description: 'Room 4', date: '2026-12-28', startTime: '09:00', endTime: '10:00', type: 'event', color: '#a371f7',
});
const store = () => useCalendarStore.getState();
const signIn = () => {
  cloud.isSupabaseConfigured = true;
  useAuthStore.setState({ user: { id: 'u1' } as never, isGuest: false });
};

beforeEach(() => {
  vi.clearAllMocks();
  useCalendarStore.setState({ events: [] });
});
afterEach(() => {
  cloud.isSupabaseConfigured = false;
  useAuthStore.setState({ user: null, isGuest: true });
});

it('adds and removes many events on this device', async () => {
  await store().addEvent(fields('Kept'));
  const added = await store().addEvents([fields('A'), fields('B')]);
  expect(getAll<CalendarEvent>('calendar_events').map((e) => e.title)).toEqual(['Kept', 'A', 'B']);
  await store().deleteEvents(added.map((e) => e.id));
  expect(getAll<CalendarEvent>('calendar_events').map((e) => e.title)).toEqual(['Kept']);
  expect(store().events.map((e) => e.title)).toEqual(['Kept']);
});

it('adds many events to the account in one request, and none when it fails', async () => {
  signIn();
  await store().addEvents([fields('A'), fields('B')]);
  expect(cloud.insert).toHaveBeenCalledTimes(1);
  expect(cloud.insert.mock.calls[0][0]).toMatchObject([{ title: 'A', user_id: 'u1' }, { title: 'B', user_id: 'u1' }]);

  cloud.insert.mockResolvedValueOnce({ error: new Error('offline') });
  await expect(store().addEvents([fields('C')])).rejects.toThrow('offline');
  expect(store().events).toHaveLength(2);
});

it('removes many events from the account in requests short enough to send', async () => {
  signIn();
  const added = await store().addEvents(Array.from({ length: 250 }, (_, i) => fields(`E${i}`)));
  await store().deleteEvents(added.map((e) => e.id));
  expect(cloud.remove.mock.calls.map(([, ids]) => ids.length)).toEqual([100, 100, 50]);
  expect(store().events).toEqual([]);
});

it('clears removed times and details in the account', async () => {
  signIn();
  const { id } = await store().addEvent(fields('A'));
  await store().updateEvent(id, { description: undefined, startTime: undefined, endTime: undefined });
  expect(cloud.update).toHaveBeenCalledWith({ description: null, start_time: null, end_time: null });
});
