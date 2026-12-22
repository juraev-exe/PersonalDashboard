import { describe, expect, it } from 'vitest';
import { PrayerName, TaskCategory, TaskPriority, TaskStatus, type Task } from '../types';
import { buildBrief, describeDue, sortByUrgency, type BriefInput } from './dailyBrief';

const today = '2026-12-22';
const task = (id: string, patch: Partial<Task> = {}): Task => ({
  id,
  title: id,
  description: '',
  status: TaskStatus.TODO,
  priority: TaskPriority.MEDIUM,
  category: TaskCategory.PERSONAL,
  recurring: false,
  createdAt: '2026-12-01T00:00:00Z',
  ...patch,
});
const input = (patch: Partial<BriefInput> = {}): BriefInput => ({
  now: new Date(2026, 11, 22, 10),
  today,
  tasks: [],
  events: [],
  openHabits: [],
  openPrayer: null,
  timer: { running: false, paused: false, isBreak: false, secondsLeft: 0 },
  focusMinutesToday: 0,
  focusMinutesWeek: 0,
  weeklyGoalHours: 14,
  ...patch,
});
const ids = (patch: Partial<BriefInput>) => buildBrief(input(patch)).map((i) => i.id);

it('sorts due work first, then started work, then priority', () => {
  const tasks = [
    task('later-urgent', { dueDate: '2026-12-30', priority: TaskPriority.URGENT }),
    task('started', { status: TaskStatus.IN_PROGRESS, priority: TaskPriority.LOW }),
    task('today-low', { dueDate: today, priority: TaskPriority.LOW }),
    task('overdue-high', { dueDate: '2026-12-20', priority: TaskPriority.HIGH }),
  ];
  expect(sortByUrgency(tasks, today).map((t) => t.id)).toEqual([
    'overdue-high',
    'today-low',
    'started',
    'later-urgent',
  ]);
});

it('describes due dates', () => {
  expect(describeDue('2026-12-21', today)).toBe('1 day overdue');
  expect(describeDue('2026-12-19', today)).toBe('3 days overdue');
  expect(describeDue(today, today)).toBe('Due today');
  expect(describeDue('2026-12-23', today)).toBe('Due tomorrow');
  expect(describeDue('2026-12-25', today)).toBe('Due Fri');
  expect(describeDue('2027-01-04', today)).toBe('Due 4 Jan');
  expect(describeDue(undefined, today)).toBe('No deadline');
});

describe('buildBrief', () => {
  it('is empty when nothing needs attention', () => {
    expect(ids({})).toEqual([]);
  });

  it('offers to move every overdue task, and suggests a different next task', () => {
    const items = buildBrief(
      input({ tasks: [task('late', { dueDate: '2026-12-20' }), task('next'), task('done', { status: TaskStatus.COMPLETED })] })
    );
    expect(items.map((i) => i.id)).toEqual(['overdue', 'task']);
    expect(items[0].action).toMatchObject({ kind: 'move-to-today', taskIds: ['late'] });
    expect(items[1].title).toBe('next');
  });

  it('shows a running timer instead of suggesting another session', () => {
    const timer = { running: true, paused: false, isBreak: false, secondsLeft: 600 };
    const items = buildBrief(input({ timer, tasks: [task('next')] }));
    expect(items.map((i) => i.id)).toEqual(['timer']);
    expect(items[0].detail).toBe('10m left');
  });

  it('shows events only in the hour before they start', () => {
    const at = (startTime: string) => ({ id: startTime, title: 'Call', date: today, startTime, type: 'event' as const, color: '' });
    expect(ids({ events: [at('10:45')] })).toEqual(['event']);
    expect(ids({ events: [at('12:00'), at('09:00')] })).toEqual([]);
  });

  it('keeps habits for the evening and the focus nudge for the afternoon', () => {
    expect(ids({ openHabits: ['Read'] })).toEqual([]);
    expect(ids({ openHabits: ['Read'], now: new Date(2026, 11, 22, 19) })).toEqual(['habits', 'focus']);
    expect(ids({ focusMinutesToday: 25, now: new Date(2026, 11, 22, 19) })).toEqual([]);
  });

  it('offers to mark the open prayer', () => {
    const slot = { prayer: PrayerName.DHUHR, dateKey: today, start: new Date(2026, 11, 22, 9), end: new Date(2026, 11, 22, 11) };
    expect(buildBrief(input({ openPrayer: slot }))[0]).toMatchObject({
      title: 'Dhuhr is open',
      detail: 'Until 11:00, 1h 00m left',
      action: { kind: 'mark-prayer' },
    });
  });
});
