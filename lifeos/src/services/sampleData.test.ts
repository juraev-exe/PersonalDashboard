import { beforeEach, expect, it } from 'vitest';
import { countSampleData, findSampleData, hasSampleBackup, removeSampleData, restoreSampleData } from './sampleData';
import { getAll, getValue, setAll, setValue } from './storage';

const session = (id: string, date: string, start: Date, notes = '') => ({
  id,
  date,
  startTime: start.toISOString(),
  endTime: new Date(start.getTime() + 25 * 60_000).toISOString(),
  duration: 25,
  category: 'Programming',
  notes,
  completed: true,
});

// First opened on 10 December 2026.
beforeEach(() => {
  localStorage.clear();
  setAll('tasks', [
    { id: 't-fake', title: 'Submit university assignment', description: 'Data structures assignment #3' },
    { id: 't-mine', title: 'Submit university assignment', description: 'My own essay' },
  ]);
  setAll('projects', [
    { id: 'p-fake', title: 'CLI Task Manager', description: 'Command-line task manager with Rust', progress: 100 },
    { id: 'p-used', title: 'Vulnerability Scanner', description: 'Custom network vulnerability scanner built with Python', progress: 75 },
  ]);
  setAll('pomodoro_sessions', [
    session('s-fake', '2026-12-10', new Date(2026, 11, 10, 9, 0, 0, 0)),
    session('s-mine', '2026-12-11', new Date(2026, 11, 11, 9, 0, 12, 345)),
    session('s-noted', '2026-12-12', new Date(2026, 11, 12, 9, 0, 0, 0), 'Essay'),
  ]);
  setAll('habits', [
    { id: 'h-old', createdAt: new Date(2026, 11, 10, 8).toISOString() },
    { id: 'h-new', createdAt: new Date(2026, 11, 15, 8).toISOString() },
  ]);
  setAll('habit_logs', [
    { id: 'hl-fake', habitId: 'h-old', date: '2026-12-05', completed: true },
    { id: 'hl-mine', habitId: 'h-old', date: '2026-12-11', completed: true },
    { id: 'hl-backfilled', habitId: 'h-new', date: '2026-12-09', completed: true },
  ]);
  setAll('prayer_logs', [
    { id: 'pl-fake', date: '2026-12-10', prayer: 'Fajr', completed: true },
    { id: 'pl-mine', date: '2026-12-10', prayer: 'Isha', completed: true, time: '2026-12-10T15:00:00Z' },
  ]);
  setValue('xp', 600);
});

const idsOf = (name: string) => getAll<{ id: string }>(name).map((i) => i.id);
const collections = ['tasks', 'projects', 'pomodoro_sessions', 'habits', 'habit_logs', 'prayer_logs'];

it('removes only the invented entries', () => {
  expect(countSampleData(findSampleData())).toBe(5);
  removeSampleData();
  expect(collections.map(idsOf)).toEqual([
    ['t-mine'],
    ['p-used'],
    ['s-mine', 's-noted'],
    ['h-old', 'h-new'],
    ['hl-mine', 'hl-backfilled'],
    ['pl-mine'],
  ]);
  expect(getValue('xp', 0)).toBe(150);
  expect(countSampleData(findSampleData())).toBe(0);
});

it('puts everything back', () => {
  const before = collections.map((c) => idsOf(c).sort());
  removeSampleData();
  expect(hasSampleBackup()).toBe(true);
  restoreSampleData();
  expect(collections.map((c) => idsOf(c).sort())).toEqual(before);
  expect(getValue('xp', 0)).toBe(600);
  expect(hasSampleBackup()).toBe(false);
});

it('leaves logs alone when there are no invented sessions to date them', () => {
  setAll('pomodoro_sessions', []);
  const found = findSampleData();
  expect(found.habit_logs).toEqual([]);
  expect(found.prayer_logs).toEqual([]);
});

it('never matches ordinary items that have no description', () => {
  localStorage.clear();
  const ordinary = [{ id: 'a', title: 'Dentist' }, { id: 'b', title: 'constructor' }, { id: 'c', title: 'IELTS Mock Test' }];
  for (const name of ['tasks', 'projects', 'calendar_events']) setAll(name, ordinary);
  setAll('notes', [{ id: 'n', title: 'constructor', content: '' }]);
  expect(countSampleData(findSampleData())).toBe(0);
});
