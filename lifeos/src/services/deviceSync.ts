// ============================================
// LifeOS — Keeping one person's devices the same
// ============================================
// Stores keep reading and writing localStorage as before. This compares it with
// what was last synced, sends what changed here and takes in what changed
// elsewhere. The latest change to an item wins.

import type { SyncKeys } from './syncCrypto';
import { createStarterHabits } from '../data/seed';

const PREFIX = 'lifeos_';
const META_KEY = `${PREFIX}sync_meta`;
const CURSOR_KEY = `${PREFIX}sync_cursor`;
const PUSH_ROWS = 200;
const PUSH_CHARS = 1_000_000;

type Item = { id: string } & Record<string, unknown>;
/** list: items with an id. map: one record per key. text and number: one record. */
type Kind = 'list' | 'map' | 'text' | 'number';

export const SYNCED = {
  tasks: 'list',
  habits: 'list',
  habit_logs: 'list',
  prayer_logs: 'list',
  day_entries_guest: 'list',
  notes: 'list',
  projects: 'list',
  goals: 'list',
  journal_entries: 'list',
  calendar_events: 'list',
  transactions: 'list',
  upkeep: 'list',
  bad_habits: 'list',
  bad_habit_logs: 'list',
  screentime_logs: 'list',
  pomodoro_sessions: 'list',
  achievements: 'list',
  daily_checkin_v1: 'map',
  top_three_v1: 'map',
  settings: 'map',
  dashboard_scratchpad_v1: 'text',
  xp: 'number',
} as const satisfies Record<string, Kind>;
export type Collection = keyof typeof SYNCED;

/** Never keys or tokens, and nothing that suits one screen but not another. */
export const SYNCED_SETTINGS = [
  'pomodoroPreset', 'autoStartBreaks', 'autoStartFocus', 'soundEnabled', 'githubUsername', 'codeforcesHandle',
  'notionDatabaseId', 'notionParentType', 'notionTasksDatabaseId', 'notionHabitsDatabaseId', 'spotifyPlaylistUrl',
  'location', 'prayerMethod', 'asrMethod', 'prayerReminders', 'eveningReview', 'weeklyFocusGoalHours', 'dayGoals',
  'habitAutomations', 'dailyBudget', 'currentBook', 'displayName',
  'currency', 'hideCents', 'firstDay',
] as const;

export interface RemoteRow {
  key: string;
  data: string;
  changed_at: number;
  seq: number;
}
export interface Remote {
  pull: (since: number) => Promise<RemoteRow[]>;
  push: (rows: Omit<RemoteRow, 'seq'>[]) => Promise<void>;
}

interface Mark {
  /** Hash of the synced version. */
  h: string;
  /** When it last changed. */
  t: number;
  /** Deleted. */
  d?: 1;
  /** Not sent yet. */
  p?: 1;
}
type Meta = Record<string, Mark>;
type Records = Map<string, unknown>;

const collections = Object.keys(SYNCED) as Collection[];
const recordKey = (collection: string, id: string) => `${collection}|${id}`;
const collectionOf = (key: string) => key.slice(0, key.indexOf('|')) as Collection;
const idOf = (key: string) => key.slice(key.indexOf('|') + 1);

/** cyrb53: small, fast and only used to notice changes. */
function hash(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

const readJson = <T,>(key: string, fallback: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? 'null') as T) ?? fallback;
  } catch {
    return fallback;
  }
};

/** What a collection holds. Null when it is missing or damaged, which must not look like "all deleted". */
function readCollection(name: Collection): Records | null {
  const raw = localStorage.getItem(PREFIX + name);
  const kind: Kind = SYNCED[name];
  if (kind === 'text') return new Map([['', raw ?? '']]);
  if (raw === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (kind === 'number') return typeof value === 'number' ? new Map([['', value]]) : null;
  if (kind === 'list') {
    return Array.isArray(value) ? new Map(value.filter((i) => i?.id).map((i) => [String(i.id), i])) : null;
  }
  if (!value || typeof value !== 'object') return null;
  const entries = Object.entries(value);
  // A setting that is null was cleared here, and the other devices must hear about it.
  if (name === 'settings') return new Map(entries.filter(([k]) => (SYNCED_SETTINGS as readonly string[]).includes(k)));
  return new Map(entries.filter(([, v]) => v !== null));
}

function writeCollection(name: Collection, records: Records): void {
  const kind: Kind = SYNCED[name];
  const key = PREFIX + name;
  if (kind === 'text') localStorage.setItem(key, String(records.get('') ?? ''));
  else if (kind === 'number') localStorage.setItem(key, JSON.stringify(records.get('') ?? 0));
  else if (kind === 'list') localStorage.setItem(key, JSON.stringify([...records.values()]));
  else if (name === 'settings') {
    localStorage.setItem(key, JSON.stringify({ ...readJson<object>(key, {}), ...Object.fromEntries(records) }));
  } else localStorage.setItem(key, JSON.stringify(Object.fromEntries(records)));
}

/**
 * When something that was never synced last changed. 1 when it does not say, so
 * the defaults of a new device never replace what is already shared.
 */
function ownTime(value: unknown): number {
  const item = value as Record<string, unknown> | null;
  const times = ['updatedAt', 'completedAt', 'unlockedAt', 'createdAt']
    .map((field) => (typeof item?.[field] === 'string' ? Date.parse(item[field] as string) : NaN))
    .filter((time) => time > 0);
  return times.length > 0 ? Math.min(Math.max(...times), Date.now()) : 1;
}

let seen: { meta: string | null; raw: (string | null)[] } | null = null;
const rawNow = () => collections.map((c) => localStorage.getItem(PREFIX + c));

/** Notes down what changed on this device since the last look. True when something waits to be sent. */
export function noteLocalChanges(now = Date.now()): boolean {
  const rawMeta = localStorage.getItem(META_KEY);
  const raw = rawNow();
  const meta = readJson<Meta>(META_KEY, {});
  if (!seen || seen.meta !== rawMeta || seen.raw.some((r, i) => r !== raw[i])) {
    const firstTime = rawMeta === null;
    let changed = firstTime;
    for (const name of collections) {
      const records = readCollection(name);
      if (!records) continue;
      for (const [id, value] of records) {
        const key = recordKey(name, id);
        const known = meta[key];
        if (!known && value === '') continue;
        const h = hash(JSON.stringify(value));
        if (known && !known.d && known.h === h) continue;
        meta[key] = { h, t: known ? Math.max(now, known.t + 1) : firstTime ? ownTime(value) : now, p: 1 };
        changed = true;
      }
      if (name === 'settings') continue;
      for (const key of Object.keys(meta)) {
        if (collectionOf(key) !== name || meta[key].d || records.has(idOf(key))) continue;
        meta[key] = { h: '', t: Math.max(now, meta[key].t + 1), d: 1, p: 1 };
        changed = true;
      }
    }
    if (changed) localStorage.setItem(META_KEY, JSON.stringify(meta));
    seen = { meta: localStorage.getItem(META_KEY), raw };
  }
  return Object.values(meta).some((m) => m.p);
}

interface Incoming {
  collection: Collection;
  id: string;
  value?: unknown;
  deleted: boolean;
  t: number;
}

/** Puts changes from other devices in place. Returns the collections that are different now. */
function applyIncoming(rows: Incoming[]): Set<Collection> {
  noteLocalChanges();
  const meta = readJson<Meta>(META_KEY, {});
  const touched = new Map<Collection, Records>();
  for (const row of rows) {
    const key = recordKey(row.collection, row.id);
    const h = row.deleted ? '' : hash(JSON.stringify(row.value));
    const known = meta[key];
    if (known && (known.t > row.t || (known.t === row.t && known.h === h))) {
      // The server has this very version, so it need not be sent.
      if (known.t === row.t) delete known.p;
      continue;
    }
    const records = touched.get(row.collection) ?? readCollection(row.collection) ?? new Map<string, unknown>();
    if (row.collection === 'xp' && Number(records.get('') ?? 0) > Number(row.value)) {
      // Points earned on two devices: the higher total stays and is sent back.
      meta[key] = { h: hash(JSON.stringify(records.get(''))), t: Math.max(Date.now(), row.t + 1), p: 1 };
      continue;
    }
    touched.set(row.collection, records);
    if (row.deleted) records.delete(row.id);
    else records.set(row.id, row.value);
    meta[key] = { h, t: row.t, ...(row.deleted ? { d: 1 as const } : {}) };
  }
  for (const [name, records] of touched) writeCollection(name, records);
  localStorage.setItem(META_KEY, JSON.stringify(meta));
  seen = null;
  return new Set(touched.keys());
}

/** What makes two items the same thing, even when two devices each created one. */
const SAME: Partial<Record<Collection, (item: Item) => unknown>> = {
  habit_logs: (i) => `${i.habitId}|${i.date}`,
  bad_habit_logs: (i) => `${i.habitId}|${i.date}`,
  prayer_logs: (i) => `${i.prayer}|${i.date}`,
  journal_entries: (i) => i.date,
  habits: (i) => i.notionId,
  tasks: (i) => i.notionId || i.todoId,
};
const byName = (i: Item) => String(i.name ?? '').trim().toLowerCase();
const LOGS_OF: Partial<Record<Collection, Collection>> = { habits: 'habit_logs', bad_habits: 'bad_habit_logs' };

/** A new device starts with a few habits. Ones never used must not come back to the devices that deleted them. */
function dropUnusedStarterHabits(shared: ReadonlySet<string>, changed: Set<Collection>): void {
  if (![...shared].some((key) => collectionOf(key) === 'habits')) return;
  const habits = readCollection('habits') as Map<string, Item> | null;
  if (!habits) return;
  const starters = new Set(createStarterHabits().map((h) => h.name.toLowerCase()));
  const used = new Set([...(readCollection('habit_logs') ?? new Map()).values()].map((log) => log.habitId));
  let dropped = false;
  for (const [id, habit] of habits) {
    if (shared.has(recordKey('habits', id)) || used.has(id) || !starters.has(byName(habit))) continue;
    habits.delete(id);
    dropped = true;
  }
  if (!dropped) return;
  writeCollection('habits', habits);
  changed.add('habits');
}

/**
 * Joins items that two devices each made for the same thing: the habit ticked on
 * both, the task both took from Notion. On linking, also habits with the same
 * name, because every new device starts with the same few.
 */
function joinDuplicates(shared: ReadonlySet<string> | null): Set<Collection> {
  const meta = readJson<Meta>(META_KEY, {});
  const changed = new Set<Collection>();

  const join = (name: Collection, sameAs: (item: Item) => unknown) => {
    const records = readCollection(name);
    if (!records) return;
    const groups = new Map<unknown, Item[]>();
    for (const item of records.values() as Iterable<Item>) {
      const same = sameAs(item);
      if (same) groups.set(same, [...(groups.get(same) ?? []), item]);
    }
    const replaced = new Map<string, string>();
    for (const group of groups.values()) {
      if (group.length < 2) continue;
      const rank = (i: Item) => [
        LOGS_OF[name] && shared?.has(recordKey(name, i.id)) ? 1 : 0,
        meta[recordKey(name, i.id)]?.t ?? 0,
      ];
      // Every device must pick the same one, so the id settles a tie.
      group.sort((a, b) => rank(b)[0] - rank(a)[0] || rank(b)[1] - rank(a)[1] || (a.id < b.id ? -1 : 1));
      const [keep, ...rest] = group;
      for (const other of rest) {
        if (name === 'journal_entries') {
          // Two texts for one day: neither may be lost.
          const kept = String(records.get(keep.id) ? (records.get(keep.id) as Item).content : keep.content);
          const extra = String(other.content ?? '');
          if (extra.trim() && !kept.includes(extra)) records.set(keep.id, { ...keep, content: `${kept}\n\n${extra}` });
        }
        records.delete(other.id);
        replaced.set(other.id, keep.id);
      }
    }
    if (replaced.size === 0) return;
    writeCollection(name, records);
    changed.add(name);

    const logsName = LOGS_OF[name];
    const logs = logsName && readCollection(logsName);
    if (logsName && logs) {
      for (const [id, log] of logs as Map<string, Item>) {
        const habitId = replaced.get(String(log.habitId));
        if (habitId) logs.set(id, { ...log, habitId });
      }
      writeCollection(logsName, logs);
      changed.add(logsName);
    }
    if (name === 'habits') {
      const settings = readCollection('settings');
      const rules = settings?.get('habitAutomations') as Record<string, unknown> | undefined;
      if (settings && rules && Object.keys(rules).some((id) => replaced.has(id))) {
        const next: Record<string, unknown> = {};
        for (const [id, rule] of Object.entries(rules)) next[replaced.get(id) ?? id] ??= rule;
        settings.set('habitAutomations', next);
        writeCollection('settings', settings);
        changed.add('settings');
      }
    }
  };

  if (shared) {
    dropUnusedStarterHabits(shared, changed);
    join('habits', byName);
    join('bad_habits', byName);
  }
  for (const [name, sameAs] of Object.entries(SAME) as [Collection, (item: Item) => unknown][]) join(name, sameAs);
  if (changed.size > 0) noteLocalChanges();
  return changed;
}

export class NoSharedDataError extends Error {}

/**
 * One full round: note changes, take in the others', send ours.
 * With `mustExist`, stops before changing anything when the code has no data yet.
 */
export async function syncOnce(
  keys: SyncKeys,
  remote: Remote,
  { mustExist = false }: { mustExist?: boolean } = {}
): Promise<Set<Collection>> {
  const linking = localStorage.getItem(META_KEY) === null;
  const shared = new Set<string>();
  const changed = new Set<Collection>();

  let cursor = readJson<number>(CURSOR_KEY, 0);
  for (;;) {
    const rows = await remote.pull(cursor);
    if (rows.length === 0) {
      if (mustExist && cursor === 0) throw new NoSharedDataError();
      break;
    }
    const incoming: Incoming[] = [];
    for (const row of rows) {
      const { c, i, v, d } = (await keys.decrypt(row.data)) as { c: string; i: string; v?: unknown; d?: 1 };
      // A newer version of the app may sync things this one does not know.
      if (!(c in SYNCED)) continue;
      incoming.push({ collection: c as Collection, id: i, value: v, deleted: Boolean(d), t: Number(row.changed_at) });
      if (!d) shared.add(recordKey(c, i));
    }
    for (const name of applyIncoming(incoming)) changed.add(name);
    cursor = Number(rows[rows.length - 1].seq);
    localStorage.setItem(CURSOR_KEY, JSON.stringify(cursor));
  }
  if (changed.size > 0 || linking) for (const name of joinDuplicates(linking ? shared : null)) changed.add(name);

  noteLocalChanges();
  await sendWaiting(keys, remote);
  return changed;
}

async function sendWaiting(keys: SyncKeys, remote: Remote): Promise<void> {
  const meta = readJson<Meta>(META_KEY, {});
  const cache = new Map<Collection, Records | null>();
  let batch: { key: string; t: number; row: Omit<RemoteRow, 'seq'> }[] = [];
  let size = 0;

  const flush = async () => {
    if (batch.length === 0) return;
    await remote.push(batch.map((b) => b.row));
    // Read again: something may have changed while this was on its way.
    const latest = readJson<Meta>(META_KEY, {});
    for (const { key, t } of batch) if (latest[key]?.t === t) delete latest[key].p;
    localStorage.setItem(META_KEY, JSON.stringify(latest));
    batch = [];
    size = 0;
  };

  for (const [key, mark] of Object.entries(meta)) {
    if (!mark.p) continue;
    const c = collectionOf(key);
    const i = idOf(key);
    if (!cache.has(c)) cache.set(c, readCollection(c));
    const v = cache.get(c)?.get(i);
    if (!mark.d && v === undefined) continue;
    const data = await keys.encrypt(mark.d ? { c, i, d: 1 } : { c, i, v });
    if (batch.length >= PUSH_ROWS || size + data.length > PUSH_CHARS) await flush();
    batch.push({ key, t: mark.t, row: { key: await keys.nameOf(key), data, changed_at: mark.t } });
    size += data.length;
  }
  await flush();
}

/** Forgets what was synced. The data itself stays. */
export function forgetSync(): void {
  localStorage.removeItem(META_KEY);
  localStorage.removeItem(CURSOR_KEY);
  seen = null;
}
