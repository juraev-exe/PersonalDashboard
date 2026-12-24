import { beforeEach, expect, it, vi } from 'vitest';
import type { Task } from '../types';
import { saveCapture } from '../services/saveCapture';
import { useAuthStore } from './authStore';
import { useTaskStore } from './taskStore';
import { useToastStore } from './toastStore';

type Row = Record<string, unknown> & { id: string };
type Refusal = { code: string; message: string } | null;

/** An account database that can refuse writes, like one with a missing column. */
const cloud = vi.hoisted(() => {
  const rows = new Map<string, Row>();
  const state = {
    refuse: (() => null) as (row: Row) => Refusal,
    /** Runs while a write is on its way, before it is answered. */
    during: null as (() => Promise<unknown> | void) | null,
    writes: 0,
  };
  const save = async (row: Row) => {
    state.writes++;
    const during = state.during;
    state.during = null;
    await during?.();
    const error = state.refuse(row);
    if (!error) rows.set(row.id, { ...rows.get(row.id), ...row });
    return { error };
  };
  const from = () => ({
    select: () => ({
      eq: async (_column: string, userId: string) => ({
        data: [...rows.values()].filter((r) => r.user_id === userId),
        error: null,
      }),
    }),
    insert: save,
    upsert: save,
    update: (changes: object) => ({
      eq: async (_column: string, id: string) => {
        const error = state.refuse(changes as Row);
        if (!error && rows.has(id)) rows.set(id, { ...rows.get(id)!, ...changes });
        return { error };
      },
    }),
    delete: () => ({ eq: async (_column: string, id: string) => (rows.delete(id), { error: null }) }),
  });
  return { rows, state, supabase: { from }, isSupabaseConfigured: true };
});
vi.mock('../services/supabase', () => cloud);
vi.mock('../services/achievements', () => ({ awardProgress: vi.fn() }));

const missingColumn = () => ({
  code: 'PGRST204',
  message: "Could not find the 'todo_id' column of 'tasks' in the schema cache",
});
const draft = { title: 'Essay', description: '', status: 'todo', priority: 'medium', category: 'Personal', recurring: false } as Omit<Task, 'id' | 'createdAt'>;
const store = () => useTaskStore.getState();
const titles = () => store().tasks.map((t) => t.title).sort();
const signIn = (id: string) => useAuthStore.setState({ user: { id } as never, isGuest: false });
const reload = async () => {
  useTaskStore.setState({ tasks: [], loaded: false, unsavedIds: [] });
  await store().loadTasks();
};

beforeEach(() => {
  localStorage.clear();
  cloud.rows.clear();
  Object.assign(cloud.state, { refuse: () => null, during: null, writes: 0 });
  useTaskStore.setState({ tasks: [], loaded: true, unsavedIds: [] });
  useToastStore.setState({ toast: null });
  signIn('u1');
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

it('keeps a task the account refused, and says so', async () => {
  cloud.state.refuse = missingColumn;
  const { id } = await store().addTask(draft);
  expect(useToastStore.getState().toast?.message).toMatch(/only on this device/);

  await reload();
  expect(titles()).toEqual(['Essay']);
  expect(store().unsavedIds).toEqual([id]);
});

it('says nothing when the account saved the task', async () => {
  await store().addTask(draft);
  expect(useToastStore.getState().toast).toBeNull();
  expect(store().unsavedIds).toEqual([]);
});

it('does not bring back a task deleted on another device', async () => {
  const { id } = await store().addTask(draft);
  cloud.rows.delete(id);
  await reload();
  expect(store().tasks).toEqual([]);
  expect(cloud.rows.size).toBe(0);
});

it('saves a refused task once the account accepts it, and then treats it like any other', async () => {
  cloud.state.refuse = missingColumn;
  const { id } = await store().addTask(draft);
  cloud.state.refuse = () => null;
  await reload();
  expect(cloud.rows.has(id)).toBe(true);
  expect(store().unsavedIds).toEqual([]);

  cloud.rows.delete(id);
  await reload();
  expect(store().tasks).toEqual([]);
  expect(cloud.rows.size).toBe(0);
});

it('keeps edits to an unsaved task and sends them with it', async () => {
  cloud.state.refuse = missingColumn;
  const { id } = await store().addTask(draft);
  await store().updateTask(id, { title: 'Long essay', notionId: 'n1' });
  await store().completeTask(id);
  await reload();
  expect(store().tasks[0]).toMatchObject({ title: 'Long essay', notionId: 'n1', status: 'completed' });

  cloud.state.refuse = () => null;
  await store().saveUnsavedTasks();
  expect(cloud.rows.get(id)).toMatchObject({ title: 'Long essay', notion_id: 'n1', status: 'completed' });
});

it('does not lose an edit made while the task is being saved', async () => {
  cloud.state.refuse = missingColumn;
  const { id } = await store().addTask(draft);
  cloud.state.refuse = () => null;
  cloud.state.during = () => store().updateTask(id, { title: 'Long essay' });
  await store().saveUnsavedTasks();
  await reload();
  expect(titles()).toEqual(['Long essay']);
});

it('does not save a task that was deleted while it was being sent', async () => {
  cloud.state.refuse = missingColumn;
  const { id } = await store().addTask(draft);
  cloud.state.refuse = () => null;
  let deleted: Promise<void> | undefined;
  cloud.state.during = () => { deleted = store().deleteTask(id); };
  await store().saveUnsavedTasks();
  await deleted;
  await reload();
  expect(store().tasks).toEqual([]);
  expect(cloud.rows.size).toBe(0);
});

it('keeps a task added while the list is loading, once', async () => {
  cloud.rows.set('old', { id: 'old', user_id: 'u1', title: 'Old' });
  const loading = store().loadTasks();
  await Promise.all([loading, store().addTask(draft)]);
  expect(titles()).toEqual(['Essay', 'Old']);
});

it('never shows or uploads the unsaved tasks of another account', async () => {
  cloud.state.refuse = missingColumn;
  await store().addTask(draft);
  cloud.state.refuse = () => null;
  signIn('u2');
  await reload();
  expect(store().tasks).toEqual([]);
  expect(store().unsavedIds).toEqual([]);
  expect(cloud.rows.size).toBe(0);
});

it('drops the unsaved copy when another device already imported the same Notion page', async () => {
  cloud.state.refuse = () => ({ code: '23505', message: 'duplicate key value' });
  await store().addTask({ ...draft, notionId: 'n1' });
  cloud.rows.set('other', { id: 'other', user_id: 'u1', title: 'Essay', notion_id: 'n1' });
  await reload();
  expect(store().tasks.map((t) => t.id)).toEqual(['other']);
  expect(store().unsavedIds).toEqual([]);
});

it('saves the rest when one task is refused for its own contents', async () => {
  cloud.state.refuse = (row) => (row.title === 'Bad' ? { code: '23514', message: 'violates check' } : null);
  await store().addTask({ ...draft, title: 'Bad' });
  await store().addTask({ ...draft, title: 'Good' });
  expect([...cloud.rows.values()].map((r) => r.title)).toEqual(['Good']);
  expect(store().unsavedIds).toHaveLength(1);
});

it('stops after one try when the account refuses everything', async () => {
  cloud.state.refuse = missingColumn;
  for (const title of ['A', 'B', 'C']) await store().addTask({ ...draft, title });
  cloud.state.writes = 0;
  await reload();
  expect(cloud.state.writes).toBe(1);
  expect(titles()).toEqual(['A', 'B', 'C']);
});

it('says so in the quick capture message too, which covers the warning', async () => {
  cloud.state.refuse = missingColumn;
  await saveCapture({ kind: 'task', title: 'Essay' });
  expect(useToastStore.getState().toast).toMatchObject({
    message: expect.stringMatching(/^Added "Essay".*only on this device/),
    warning: true,
  });
});
