import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { CalendarEvent } from '../types';
import { getAll } from '../services/storage';
import { useAuthStore } from './authStore';
import { useCalendarStore } from './calendarStore';

const cloud = vi.hoisted(() => {
  const update = vi.fn((_: object) => ({ eq: async () => ({ error: null }) }));
  const insert = vi.fn(async (_: object) => ({ error: null as Error | null }));
  const remove = vi.fn(async (_column: string, _ids: string[]) => ({ error: null as Error | null }));
  /** The account's rows. Like Supabase, it hands out at most 1,000 at a time. */
  const saved: { rows: object[]; failFrom: number } = { rows: [], failFrom: Infinity };
  const page = async (from = 0, to = Infinity) =>
    from >= saved.failFrom
      ? { data: null, count: null, error: new Error('offline') }
      : { data: saved.rows.slice(from, Math.min(to + 1, from + 1000)), count: saved.rows.length, error: null };
  const mine = { order: () => ({ range: page }), then: (done: (r: unknown) => void) => void page().then(done) };
  return {
    update, insert, remove, saved,
    supabase: { from: () => ({ update, insert, delete: () => ({ in: remove }), select: () => ({ eq: () => mine }) }) },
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
  Object.assign(cloud.saved, { rows: [], failFrom: Infinity });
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

it('loads every event of an account that has more than one page of them', async () => {
  signIn();
  cloud.saved.rows = Array.from({ length: 2300 }, (_, i) => ({ id: `e${i}`, title: `E${i}`, date: '2026-12-28', type: 'event', color: '#a371f7' }));
  await store().loadEvents();
  expect(new Set(store().events.map((e) => e.id)).size).toBe(2300);
  expect(store().events).toHaveLength(2300);
});

it('does not show half an account when a later page cannot be loaded', async () => {
  await store().addEvent(fields('On this device'));
  signIn();
  cloud.saved.rows = Array.from({ length: 1500 }, (_, i) => ({ id: `e${i}`, title: `E${i}`, date: '2026-12-28', type: 'event', color: '#a371f7' }));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  cloud.saved.failFrom = 1000;
  await store().loadEvents();
  expect(store().events.map((e) => e.title)).toEqual(['On this device']);
});

it('clears removed times and details in the account', async () => {
  signIn();
  const { id } = await store().addEvent(fields('A'));
  await store().updateEvent(id, { description: undefined, startTime: undefined, endTime: undefined });
  expect(cloud.update).toHaveBeenCalledWith({ description: null, start_time: null, end_time: null });
});
