import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useCalendarStore } from '../../stores/calendarStore';
import { useTaskStore } from '../../stores/taskStore';
import type { Task } from '../../types';
import { useUpNext } from './useUpNext';

beforeEach(() => void vi.useFakeTimers({ now: new Date(2026, 11, 28, 9), toFake: ['Date'] }));
afterEach(() => void vi.useRealTimers());

it('knows that a task with a time is due today, on the day it is here', () => {
  const task = (id: string, dueDate: string) => ({ id, title: id, status: 'todo', dueDate }) as Task;
  useCalendarStore.setState({ events: [], googleEvents: [] });
  useTaskStore.setState({ tasks: [
    task('now', new Date(2026, 11, 28, 15).toISOString()),
    task('late', '2026-12-27'),
    // Written in UTC, where it can still be the 28th.
    task('far', new Date(2026, 11, 29, 0, 30).toISOString()),
    task('later', '2026-12-29'),
  ] });
  const { result } = renderHook(() => useUpNext());
  expect(result.current.map((i) => [i.id, i.sub])).toEqual([['now', 'Due today'], ['late', 'Was due Sun 27 Dec']]);
});
