import { beforeEach, expect, it } from 'vitest';
import { forgetSync, NoSharedDataError, noteLocalChanges, syncOnce, type Remote, type RemoteRow } from './deviceSync';
import { createSyncCode, deriveKeys, formatSyncCode, parseSyncCode, type SyncKeys } from './syncCrypto';

// The same rules as lifeos_sync_push and lifeos_sync_pull.
function server() {
  const rows = new Map<string, RemoteRow>();
  let seq = 0;
  const remote: Remote = {
    pull: async (since) => [...rows.values()].filter((r) => r.seq > since).sort((a, b) => a.seq - b.seq).slice(0, 3),
    push: async (sent) => {
      for (const row of sent) {
        const known = rows.get(row.key);
        if (!known || row.changed_at > known.changed_at) rows.set(row.key, { ...row, seq: ++seq });
      }
    },
  };
  return { rows, remote };
}

let keys: SyncKeys;
let cloud: ReturnType<typeof server>;
const devices: Record<string, Record<string, string>> = {};
let current = '';

/** Switches to another device: each has its own storage. */
function on(name: string) {
  if (current) {
    devices[current] = Object.fromEntries(
      Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!).map((k) => [k, localStorage.getItem(k)!])
    );
  }
  localStorage.clear();
  current = name;
  for (const [k, v] of Object.entries(devices[name] ?? {})) localStorage.setItem(k, v);
}
const put = (name: string, value: unknown) => localStorage.setItem(`lifeos_${name}`, JSON.stringify(value));
const get = (name: string) => JSON.parse(localStorage.getItem(`lifeos_${name}`) ?? 'null');
const sync = () => syncOnce(keys, cloud.remote);
const later = () => new Promise((resolve) => setTimeout(resolve, 3));

beforeEach(async () => {
  for (const name of Object.keys(devices)) delete devices[name];
  current = '';
  forgetSync();
  keys = await deriveKeys(createSyncCode());
  cloud = server();
});

it('brings everything from one device to another', async () => {
  on('pc');
  put('tasks', [{ id: 't1', title: 'One' }, { id: 't2', title: 'Two' }]);
  put('daily_checkin_v1', { '2026-12-27': 'great' });
  localStorage.setItem('lifeos_dashboard_scratchpad_v1', 'Call home');
  await sync();
  on('phone');
  const changed = await sync();
  expect(get('tasks')).toEqual([{ id: 't1', title: 'One' }, { id: 't2', title: 'Two' }]);
  expect(get('daily_checkin_v1')).toEqual({ '2026-12-27': 'great' });
  expect(localStorage.getItem('lifeos_dashboard_scratchpad_v1')).toBe('Call home');
  expect([...changed]).toContain('tasks');
});

it('keeps what both devices had when they are linked', async () => {
  on('pc');
  put('tasks', [{ id: 't1', title: 'From the computer' }]);
  await sync();
  on('phone');
  put('tasks', [{ id: 't2', title: 'From the phone' }]);
  await sync();
  on('pc');
  await sync();
  expect(get('tasks').map((t: { id: string }) => t.id).sort()).toEqual(['t1', 't2']);
});

it('keeps the later edit and passes deletions on', async () => {
  on('pc');
  put('tasks', [{ id: 't1', title: 'Old' }, { id: 't2', title: 'Two' }]);
  await sync();
  on('phone');
  await sync();
  on('pc');
  put('tasks', [{ id: 't1', title: 'Computer' }, { id: 't2', title: 'Two' }]);
  noteLocalChanges();
  await later();
  on('phone');
  put('tasks', [{ id: 't1', title: 'Phone, later' }]);
  await sync();
  on('pc');
  await sync();
  expect(get('tasks')).toEqual([{ id: 't1', title: 'Phone, later' }]);
  on('phone');
  await sync();
  expect(get('tasks')).toEqual([{ id: 't1', title: 'Phone, later' }]);
});

it('does not delete everywhere when a device loses or damages its copy', async () => {
  on('pc');
  put('notes', [{ id: 'n1', content: 'Keep me' }]);
  await sync();
  localStorage.setItem('lifeos_notes', '[{"id":"n1"');
  await sync();
  localStorage.removeItem('lifeos_notes');
  await sync();
  on('phone');
  await sync();
  expect(get('notes')).toEqual([{ id: 'n1', content: 'Keep me' }]);
});

it('joins the starter habits of two devices, with their ticks and rules', async () => {
  on('pc');
  put('habits', [{ id: 'pc-read', name: 'Read' }]);
  put('habit_logs', [{ id: 'l1', habitId: 'pc-read', date: '2026-12-26', completed: true }]);
  await sync();
  on('phone');
  put('habits', [{ id: 'phone-read', name: 'read ' }, { id: 'phone-run', name: 'Run' }]);
  put('habit_logs', [
    { id: 'l2', habitId: 'phone-read', date: '2026-12-26', completed: true },
    { id: 'l3', habitId: 'phone-read', date: '2026-12-27', completed: true },
  ]);
  put('settings', { habitAutomations: { 'phone-read': { source: 'focus_minutes' } } });
  await sync();
  expect(get('habits').map((h: { id: string }) => h.id).sort()).toEqual(['pc-read', 'phone-run']);
  expect(get('habit_logs').map((l: { habitId: string; date: string }) => `${l.habitId} ${l.date}`).sort()).toEqual([
    'pc-read 2026-12-26',
    'pc-read 2026-12-27',
  ]);
  expect(Object.keys(get('settings').habitAutomations)).toEqual(['pc-read']);
});

it('keeps both texts when two devices wrote a journal entry for the same day', async () => {
  on('pc');
  put('journal_entries', [{ id: 'a', date: '2026-12-27', content: 'Morning' }]);
  await sync();
  on('phone');
  put('journal_entries', [{ id: 'b', date: '2026-12-27', content: 'Evening' }]);
  await sync();
  on('pc');
  await sync();
  expect(get('journal_entries')).toHaveLength(1);
  expect(get('journal_entries')[0].content).toContain('Morning');
  expect(get('journal_entries')[0].content).toContain('Evening');
});

it('never sends keys, and a new device does not replace shared settings', async () => {
  on('pc');
  put('settings', { githubUsername: 'mine', notionApiKey: 'secret-key', theme: 'dark' });
  await sync();
  const sent = await Promise.all([...cloud.rows.values()].map((r) => keys.decrypt(r.data)));
  expect(JSON.stringify(sent)).not.toMatch(/secret-key|dark/);
  expect(JSON.stringify([...cloud.rows.values()])).not.toContain('mine');
  on('phone');
  put('settings', { githubUsername: 'default', theme: 'light' });
  await sync();
  expect(get('settings')).toEqual({ githubUsername: 'mine', theme: 'light' });
});

it('turns a setting off everywhere once it is cleared', async () => {
  on('pc');
  put('settings', { dailyBudget: 40, currentBook: { title: 'Dune' } });
  await sync();
  on('phone');
  put('settings', {});
  await sync();
  expect(get('settings').dailyBudget).toBe(40);
  put('settings', { dailyBudget: null, currentBook: null });
  await sync();
  on('pc');
  await sync();
  expect(get('settings')).toEqual({ dailyBudget: null, currentBook: null });
});

it('keeps the higher number of points', async () => {
  on('pc');
  put('xp', 50);
  await sync();
  on('phone');
  put('xp', 120);
  await sync();
  on('pc');
  await sync();
  expect(get('xp')).toBe(120);
});

it('sends an edit made while a round was running', async () => {
  on('pc');
  put('tasks', [{ id: 't1', title: 'First' }]);
  const slow: Remote = {
    ...cloud.remote,
    push: async (rows) => {
      await cloud.remote.push(rows);
      await later();
      put('tasks', [{ id: 't1', title: 'Second' }]);
      noteLocalChanges();
    },
  };
  await syncOnce(keys, slow);
  expect(noteLocalChanges()).toBe(true);
  await sync();
  expect(noteLocalChanges()).toBe(false);
  on('phone');
  await sync();
  expect(get('tasks')).toEqual([{ id: 't1', title: 'Second' }]);
});

it('refuses a code nobody has used, without touching anything', async () => {
  on('phone');
  put('tasks', [{ id: 't1', title: 'Mine' }]);
  await expect(syncOnce(keys, cloud.remote, { mustExist: true })).rejects.toBeInstanceOf(NoSharedDataError);
  expect(cloud.rows.size).toBe(0);
  expect(get('tasks')).toHaveLength(1);
});

it('reads a code however it was typed', () => {
  const code = createSyncCode();
  expect(code).toHaveLength(26);
  expect(parseSyncCode(` ${formatSyncCode(code).toLowerCase()} `)).toBe(code);
  expect(parseSyncCode('abc')).toBeNull();
  expect(createSyncCode()).not.toBe(code);
});
