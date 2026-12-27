import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { DayEntry } from '../types';
import { getAll, setAll } from '../services/storage';
import { useAuthStore } from './authStore';
import { mergeEntries, useDayStore } from './dayStore';

const cloud = vi.hoisted(() => {
  /** The account's rows by id. Like Supabase, it hands out at most 1,000 at a time. */
  const rows = new Map<string, Record<string, unknown>>();
  const state = { offline: false };
  const failed = { data: null, error: new Error('offline') };
  const upsert = vi.fn(async (sent: { id: string }[]) => {
    if (state.offline) return failed;
    sent.forEach((r) => rows.set(r.id, r));
    return { error: null };
  });
  const from = () => {
    let userId = '';
    const query = {
      select: () => query,
      eq: (_: string, id: string) => ((userId = id), query),
      gte: () => query,
      order: () => query,
      range: async (a: number, b: number) =>
        state.offline ? failed : { data: [...rows.values()].filter((r) => r.user_id === userId).slice(a, b + 1), error: null },
      upsert,
    };
    return query;
  };
  return { rows, state, upsert, supabase: { from }, isSupabaseConfigured: true };
});
vi.mock('../services/supabase', () => cloud);

const day = '2026-12-26';
const store = () => useDayStore.getState();
const signIn = (id: string | null) =>
  useAuthStore.setState({ user: id ? ({ id } as never) : null, isGuest: !id });
const drink = (amount = 250) => store().addEntries([{ kind: 'water', date: day, amount }])[0];
const saved = (owner: string) => getAll<DayEntry>(`day_entries_${owner}`);
const amounts = () => store().entries.filter((e) => !e.deleted).map((e) => e.amount);

beforeEach(async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  cloud.rows.clear();
  cloud.state.offline = false;
  useDayStore.setState({ entries: [], owner: '', syncFailed: false, saveFailed: false });
  signIn('u1');
  await store().load();
  vi.clearAllMocks();
});
afterEach(() => signIn(null));

it('keeps a guest on this device', async () => {
  signIn(null);
  await store().load();
  drink();
  await store().load();
  expect(amounts()).toEqual([250]);
  expect(saved('guest')).toHaveLength(1);
  expect(cloud.upsert).not.toHaveBeenCalled();
});

it('says when the browser cannot save, and saves everything once it can', async () => {
  signIn(null);
  await store().load();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  // On the prototype: a real browser storage would take a method put on itself for a saved item.
  const full = vi.spyOn(Object.getPrototypeOf(localStorage) as Storage, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  drink(250);
  drink(500);
  expect(store().saveFailed).toBe(true);
  expect(amounts()).toEqual([250, 500]);
  expect(saved('guest')).toHaveLength(0);

  store().saveAgain();
  expect(store().saveFailed).toBe(true);
  full.mockRestore();
  store().saveAgain();
  expect(store().saveFailed).toBe(false);
  expect(saved('guest').map((e) => e.amount)).toEqual([250, 500]);
});

it('saves offline and sends the entries later', async () => {
  cloud.state.offline = true;
  drink();
  await store().load();
  expect(saved('u1')).toHaveLength(1);
  expect(store().syncFailed).toBe(true);

  cloud.state.offline = false;
  await store().load();
  expect(cloud.rows.size).toBe(1);
  expect(store().syncFailed).toBe(false);
  expect(store().entries[0].synced).toBe(true);
});

it('takes over newer changes and removals from another device', async () => {
  const entry = drink();
  await store().load();
  const row = cloud.rows.get(entry.id)!;
  cloud.rows.set(entry.id, { ...row, deleted: true, updated_at: '2099-01-01T00:00:00+00:00' });
  cloud.rows.set('other', { ...row, id: 'other', amount: 500 });
  await store().load();
  expect(amounts()).toEqual([500]);
});

it('does not let an older account version undo a local change', async () => {
  const entry = drink();
  await store().load();
  cloud.state.offline = true;
  store().updateEntry(entry.id, { amount: 300 });
  await store().load();
  cloud.state.offline = false;
  await store().load();
  expect(amounts()).toEqual([300]);
  expect(cloud.rows.get(entry.id)!.amount).toBe(300);
});

it('orders changes made within one millisecond', () => {
  const entry = drink();
  store().updateEntry(entry.id, { deleted: true });
  store().updateEntry(entry.id, { deleted: false });
  expect(amounts()).toEqual([250]);
});

it('never mixes two accounts on one computer', async () => {
  drink(111);
  await store().load();
  signIn('u2');
  drink(222); // Even before the second account has loaded.
  await store().load();
  expect(amounts()).toEqual([222]);
  expect(saved('u1').map((e) => e.amount)).toEqual([111]);
  expect([...cloud.rows.values()].map((r) => [r.user_id, r.amount])).toEqual([['u1', 111], ['u2', 222]]);
});

it('keeps entries saved by another tab', () => {
  drink(100);
  const at = new Date().toISOString();
  const other: DayEntry = { id: 'tab2', kind: 'water', date: day, amount: 200, title: '', done: false, createdAt: at, updatedAt: at };
  setAll('day_entries_u1', [...saved('u1'), other]);
  drink(300);
  expect(saved('u1').map((e) => e.amount).sort()).toEqual([100, 200, 300]);
});

it('loads more than one page of history', async () => {
  const at = '2026-12-01T00:00:00+00:00';
  for (let i = 0; i < 1500; i++) {
    cloud.rows.set(`r${i}`, { id: `r${i}`, user_id: 'u1', kind: 'water', date: day, amount: 1, title: '', done: false, deleted: false, created_at: at, updated_at: at });
  }
  await store().load();
  expect(store().entries).toHaveLength(1500);
});

it('merges by the latest version', () => {
  const base = { id: 'a', kind: 'water', date: day, title: '', done: false, createdAt: '' } as const;
  const old = { ...base, amount: 1, updatedAt: '2026-12-26T08:00:00.000Z' };
  const newer = { ...base, amount: 2, updatedAt: '2026-12-26T09:00:00.000Z' };
  expect(mergeEntries([newer], [old])).toEqual([newer]);
  expect(mergeEntries([old], [newer])).toEqual([newer]);
});

it('drops the sync warning after signing out', async () => {
  cloud.state.offline = true;
  drink();
  await store().load();
  expect(store().syncFailed).toBe(true);
  signIn(null);
  await store().load();
  expect(store().syncFailed).toBe(false);
});
