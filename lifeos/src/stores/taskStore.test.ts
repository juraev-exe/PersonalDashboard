import { beforeEach, expect, it, vi } from 'vitest';
import type { Task } from '../types';
import { setAll } from '../services/storage';
import { getNotionPage, queryNotionDatabase, updateNotionPage } from '../services/notionService';
import { fetchTasksFromList, updateTaskInList } from '../services/microsoftTodoService';
import { useAuthStore } from './authStore';
import { useSettingsStore } from './settingsStore';
import { useTaskStore } from './taskStore';

const cloud = vi.hoisted(() => {
  const update = vi.fn(() => ({ eq: async () => ({ error: null }) }));
  return { update, supabase: { from: () => ({ update }) }, isSupabaseConfigured: false };
});
vi.mock('../services/supabase', () => cloud);
vi.mock('./notionConnectionStore', () => ({ isNotionReady: () => true }));
vi.mock('../services/notionService', () => ({
  getNotionPage: vi.fn(), queryNotionDatabase: vi.fn(), updateNotionPage: vi.fn(async () => ({})),
}));
vi.mock('../services/microsoftTodoService', () => ({
  fetchTodoLists: vi.fn(), fetchTasksFromList: vi.fn(), createTaskInList: vi.fn(), updateTaskInList: vi.fn(async () => ({})),
}));

const page = (done: boolean, due: string) => ({
  id: 'n1',
  last_edited_time: '2026-12-20T10:00:00.000Z',
  properties: {
    Name: { type: 'title', title: [{ plain_text: 'Essay' }] },
    Created: { type: 'date', date: { start: '2026-01-01' } },
    Deadline: { type: 'date', date: { start: due } },
    Done: { type: 'checkbox', checkbox: done },
  },
});
const base = { title: 'Essay', description: '', status: 'todo', priority: 'medium', category: 'Personal', dueDate: '2026-12-19', recurring: false, createdAt: '2026-12-01T00:00:00.000Z' };
const seed = (task: object) => {
  const tasks = [{ ...base, ...task } as Task];
  setAll('tasks', tasks);
  useTaskStore.setState({ tasks, loaded: true });
};
const only = () => useTaskStore.getState().tasks[0];

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  useSettingsStore.setState({ notionTasksDatabaseId: 'db', microsoftAccessToken: 'test', microsoftTodoListId: 'list' });
  vi.mocked(getNotionPage).mockResolvedValue(page(false, '2026-12-19'));
});

it('saves a moved due date in Notion, in the property the pull reads', async () => {
  seed({ id: 't1', notionId: 'n1' });
  await useTaskStore.getState().updateTask('t1', { dueDate: '2026-12-22' });
  expect(updateNotionPage).toHaveBeenCalledWith('n1', { Deadline: { date: { start: '2026-12-22' } } });
  expect(only().dueDate).toBe('2026-12-22');
});

it('saves a moved due date in Microsoft To Do', async () => {
  seed({ id: 't1', todoId: 'm1', todoListId: 'list' });
  await useTaskStore.getState().updateTask('t1', { dueDate: '2026-12-22' });
  expect(updateTaskInList).toHaveBeenCalledWith('list', 'm1', { dueDateTime: { dateTime: '2026-12-22T00:00:00', timeZone: 'UTC' } });
});

it('changes nothing when the source refuses the date', async () => {
  seed({ id: 't1', notionId: 'n1' });
  vi.mocked(updateNotionPage).mockRejectedValueOnce(new Error('offline'));
  await expect(useTaskStore.getState().updateTask('t1', { dueDate: '2026-12-22' })).rejects.toThrow('offline');
  expect(only().dueDate).toBe('2026-12-19');
});

it('keeps "in progress" in both directions with Microsoft To Do', async () => {
  seed({ id: 't1', todoId: 'm1', todoListId: 'list' });
  await useTaskStore.getState().updateTask('t1', { status: 'in_progress' as Task['status'] });
  expect(updateTaskInList).toHaveBeenCalledWith('list', 'm1', { status: 'inProgress' });
  vi.mocked(fetchTasksFromList).mockResolvedValue([{
    id: 'm1', title: 'Essay', status: 'inProgress', importance: 'normal', createdDateTime: '', lastModifiedDateTime: '',
  }]);
  await useTaskStore.getState().syncFromMicrosoftTodo();
  expect(only().status).toBe('in_progress');
});

it('clears a removed due date in the cloud copy', async () => {
  const tasks = [{ ...base, id: 't1' } as Task];
  setAll('tasks_u1', tasks);
  useTaskStore.setState({ tasks });
  cloud.isSupabaseConfigured = true;
  useAuthStore.setState({ user: { id: 'u1' } as never, isGuest: false });
  try {
    await useTaskStore.getState().updateTask('t1', { dueDate: undefined });
    expect(cloud.update).toHaveBeenCalledWith({ due_date: null });
    expect(only().dueDate).toBeUndefined();
  } finally {
    cloud.isSupabaseConfigured = false;
    useAuthStore.setState({ user: null, isGuest: true });
  }
});

it('does not contact the source when the date did not change', async () => {
  seed({ id: 't1', notionId: 'n1' });
  await useTaskStore.getState().updateTask('t1', { title: 'Long essay', dueDate: '2026-12-19', status: base.status as Task['status'] });
  expect(getNotionPage).not.toHaveBeenCalled();
});

it('uses the time Notion last saw the task and sends nothing back after a pull', async () => {
  seed({ id: 't1', notionId: 'n1' });
  vi.mocked(queryNotionDatabase).mockResolvedValue([page(true, '2026-12-21')]);
  await useTaskStore.getState().syncFromNotion();
  expect(only()).toMatchObject({ status: 'completed', dueDate: '2026-12-21', completedAt: '2026-12-20T10:00:00.000Z' });
  expect(updateNotionPage).not.toHaveBeenCalled();
});

it.each([
  ['2026-12-20T18:30:00.0000000', new Date(Date.UTC(2026, 11, 20, 18, 30))],
  ['2026-12-20T00:00:00.0000000', new Date(2026, 11, 20)],
])('uses the completion time from Microsoft (%s)', async (dateTime, expected) => {
  seed({ id: 't1', todoId: 'm1', todoListId: 'list' });
  vi.mocked(fetchTasksFromList).mockResolvedValue([{
    id: 'm1', title: 'Essay', status: 'completed', importance: 'normal',
    completedDateTime: { dateTime, timeZone: 'UTC' }, createdDateTime: '', lastModifiedDateTime: '',
  }]);
  await useTaskStore.getState().syncFromMicrosoftTodo();
  expect(only().completedAt).toBe(expected.toISOString());
  expect(updateTaskInList).not.toHaveBeenCalled();
});
