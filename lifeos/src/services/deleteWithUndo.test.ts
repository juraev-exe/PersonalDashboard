import { beforeEach, expect, it, vi } from 'vitest';
import { useToastStore } from '../stores/toastStore';
import { deleteWithUndo } from './deleteWithUndo';
import * as storage from './storage';

const item = { id: 'n1', title: 'Recipes' };
const show = vi.fn();
const reload = vi.fn(async () => {});

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  useToastStore.setState({ show });
  storage.create('notes', item);
});

const run = (remove: (id: string) => Promise<void>) =>
  deleteWithUndo({ collection: 'notes', item, name: item.title, remove, reload });

it('brings back what was deleted', async () => {
  await run(async (id) => void storage.remove('notes', id));
  expect(storage.getAll('notes')).toEqual([]);
  const toast = show.mock.calls[0][0];
  expect(toast.message).toBe('Deleted "Recipes".');
  toast.onUndo();
  expect(storage.getAll('notes')).toEqual([item]);
  toast.onUndo();
  expect(storage.getAll('notes')).toHaveLength(1);
  expect(reload).toHaveBeenCalled();
});

it('says so when nothing was deleted', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await run(async () => {
    throw new Error('offline');
  });
  const toast = show.mock.calls[0][0];
  expect(toast.message).toBe('"Recipes" was not deleted. Try again.');
  expect(toast.onUndo).toBeUndefined();
});
