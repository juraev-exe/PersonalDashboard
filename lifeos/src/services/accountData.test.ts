import { expect, it, vi } from 'vitest';
import { keepAccountData } from './accountData';

const id = '3f2b8c1e-0d4a-4b6f-9a53-7c1d2e3f4a5b';
const put = (name: string, value: unknown) => localStorage.setItem(`lifeos_${name}`, JSON.stringify(value));
const get = (name: string) => JSON.parse(localStorage.getItem(`lifeos_${name}`) ?? 'null');

it('brings over what an earlier sign-in left, once', () => {
  put('tasks', [{ id: 'a', title: 'Here' }, { id: 'b', title: 'From Notion', notionId: 'n1' }]);
  put(`tasks_${id}`, [{ id: 'c', title: 'Account' }, { id: 'd', title: 'From Notion', notionId: 'n1' }]);
  put(`tasks_unsaved_${id}`, ['c']);
  put(`day_entries_${id}`, [{ id: 'w', kind: 'water', amount: 250, updatedAt: '2026-12-26T08:00:00.000Z' }]);
  put(`pomodoro_pending_${id}`, [{ id: 'f', duration: 1500 }]);
  keepAccountData();
  expect(get('pomodoro_sessions')).toEqual([{ id: 'f', duration: 1500 }]);
  expect(get('tasks').map((t: { id: string }) => t.id)).toEqual(['a', 'b', 'c']);
  expect(get('day_entries_guest')).toHaveLength(1);
  expect(get(`tasks_${id}`)).toBeNull();

  // Deleting one later must not bring it back.
  put('tasks', []);
  keepAccountData();
  expect(get('tasks')).toEqual([]);
});

it('leaves the old copy alone when it is damaged or cannot be saved', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  localStorage.setItem(`lifeos_tasks_${id}`, '[{"id":');
  keepAccountData();
  expect(localStorage.getItem(`lifeos_tasks_${id}`)).toBe('[{"id":');

  put(`tasks_${id}`, [{ id: 'c' }]);
  const full = vi.spyOn(Object.getPrototypeOf(localStorage) as Storage, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  keepAccountData();
  full.mockRestore();
  expect(get(`tasks_${id}`)).toEqual([{ id: 'c' }]);
  vi.restoreAllMocks();
});
