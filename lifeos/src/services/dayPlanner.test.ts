import { describe, expect, it } from 'vitest';
import { TaskCategory, TaskPriority, TaskStatus, type Task } from '../types';
import type { ScheduleItem } from './dayLog';
import { estimateMinutes, freeMinutes, movedTo, planTasks, runLate, tasksToPlan, toBlocks, whatsOn } from './dayPlanner';

const today = '2026-12-28';
const task = (patch: Partial<Task>): Task => ({
  id: 't', title: 'Task', description: '', status: TaskStatus.TODO, priority: TaskPriority.MEDIUM,
  category: TaskCategory.PERSONAL, recurring: false, createdAt: '', dueDate: today, ...patch,
});
const item = (id: string, start: string, end: string, patch: Partial<ScheduleItem> = {}): ScheduleItem => ({
  key: id, source: 'plan', id, title: id, start, end, done: false, ...patch,
});
const at = (hours: number, minutes = 0) => hours * 60 + minutes;

it('reads how long a task takes from its title', () => {
  expect(['Essay 1h 30m', 'Call mum 15 min', 'Study 2 hours', 'Gym 1.5h'].map((title) => estimateMinutes(task({ title })))).toEqual([90, 15, 120, 90]);
  expect(estimateMinutes(task({ title: 'Run 10 miles' }))).toBe(30);
  expect(estimateMinutes(task({ title: 'Report', priority: TaskPriority.HIGH }))).toBe(60);
});

describe('planning', () => {
  it('fills the gaps between busy times, starting from now', () => {
    const busy = toBlocks([item('a', '09:00', '10:00'), item('b', '10:20', '12:00')]);
    const { placed, left } = planTasks([task({ id: 'long', title: 'Long 1h' }), task({ id: 'short', title: 'Short 30m' })], busy, at(8, 2));
    expect(left).toEqual([]);
    // 8:05 to 9:00 is too short for the hour, and long enough for the half.
    expect(placed.map((p) => [p.task.id, p.start, p.end])).toEqual([['long', at(12, 5), at(13, 5)], ['short', at(8, 5), at(8, 35)]]);
  });

  it('never overlaps anything, and says what did not fit', () => {
    const busy = [{ start: at(8), end: at(20) }, { start: at(9), end: at(10) }];
    const tasks = ['1', '2', '3'].map((id) => task({ id, title: '50m' }));
    const { placed, left } = planTasks(tasks, busy, 0);
    expect(left.map((t) => t.id)).toEqual(['3']);
    const all = [...busy.slice(0, 1), ...placed].sort((a, b) => a.start - b.start);
    for (let i = 1; i < all.length; i++) expect(all[i].start).toBeGreaterThanOrEqual(all[i - 1].end);
  });

  it('takes open tasks without a time, starred ones first', () => {
    const tasks = [
      task({ id: 'due' }),
      task({ id: 'star', dueDate: undefined }),
      task({ id: 'later', dueDate: '2026-12-30' }),
      task({ id: 'started', status: TaskStatus.IN_PROGRESS, dueDate: undefined }),
      task({ id: 'started-later', status: TaskStatus.IN_PROGRESS, dueDate: '2026-12-29' }),
      task({ id: 'done', status: TaskStatus.COMPLETED }),
      task({ id: 'placed' }),
    ];
    const items = [item('p', '09:00', '09:30', { taskId: 'placed' })];
    expect(tasksToPlan(tasks, items, ['star'], today).map((t) => t.id)).toEqual(['star', 'due', 'started']);
  });
});

describe('running late', () => {
  const event = { source: 'event' as const };

  it('stretches what is going on, moves what comes next, and leaves fixed and finished items', () => {
    const blocks = toBlocks([
      item('done', '08:00', '09:00', { done: true }),
      item('now', '09:00', '10:00'),
      item('next', '10:00', '10:30'),
      item('call', '11:00', '11:30', event),
      item('after', '11:30', '12:00'),
    ]);
    const { moves, left } = runLate(blocks, [], at(9, 30), 45);
    expect(left).toEqual([]);
    expect(moves).toEqual([
      { id: 'now', start: at(9), end: at(10, 45) },
      { id: 'next', start: at(11, 30), end: at(12) },
      { id: 'after', start: at(12, 15), end: at(12, 45) },
    ]);
  });

  it('never stretches what is going on into something fixed', () => {
    const blocks = toBlocks([item('now', '09:00', '10:00'), item('call', '10:15', '11:00', event), item('next', '11:00', '11:30')]);
    expect(runLate(blocks, [], at(9, 30), 45).moves).toEqual([
      { id: 'now', start: at(9), end: at(10, 15) },
      { id: 'next', start: at(11, 45), end: at(12, 15) },
    ]);
    // Straight after it, or already inside it, there is nowhere to go.
    for (const start of ['10:00', '09:45']) {
      expect(runLate(toBlocks([item('now', '09:00', '10:00'), item('call', start, '11:00', event)]), [], at(9, 30), 45).moves).toEqual([]);
    }
  });

  it('starts again on a round time after a prayer', () => {
    const blocks = toBlocks([item('a', '12:00', '12:30')]);
    expect(runLate(blocks, [{ start: at(12, 26), end: at(12, 42) }], at(10), 15).moves).toEqual([{ id: 'a', start: at(12, 45), end: at(13, 15) }]);
  });

  it('reports what no longer fits in the day', () => {
    const blocks = toBlocks([item('late', '23:00', '23:40')]);
    const { moves, left } = runLate(blocks, [], at(22), 30);
    expect(moves).toEqual([]);
    expect(left.map((b) => b.item.id)).toEqual(['late']);
  });
});

it('knows what is on now and what is next', () => {
  const blocks = toBlocks([item('a', '09:00', '10:00'), item('b', '10:00', '11:00', { done: true }), item('c', '12:00', '')]);
  expect(whatsOn(blocks, at(9, 30)).current?.item.id).toBe('a');
  expect(whatsOn(blocks, at(10, 30))).toMatchObject({ current: null, next: { item: { id: 'c' } } });
});

it('counts overlapping time once', () => {
  expect(freeMinutes([{ start: 60, end: 120 }, { start: 90, end: 180 }], 0, 240)).toBe(120);
});

it('keeps a moved block inside the day', () => {
  expect(movedTo({ start: 600, end: 660 }, 727)).toEqual({ start: 720, end: 780 });
  expect(movedTo({ start: 600, end: 660 }, 1435)).toEqual({ start: 1379, end: 1439 });
  expect(movedTo({ start: 600, end: 660 }, -20)).toEqual({ start: 0, end: 60 });
});
