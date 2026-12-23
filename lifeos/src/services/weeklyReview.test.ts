import { describe, expect, it } from 'vitest';
import {
  TaskCategory,
  TaskPriority,
  TaskStatus,
  PomodoroCategory,
  PrayerName,
  type Habit,
  type Note,
  type Task,
} from '../types';
import {
  defaultWeekStart,
  findReviewNote,
  formatReview,
  getWeek,
  parseReview,
  reviewTags,
  summarizeWeek,
  unfinishedTasks,
} from './weeklyReview';

const task = (over: Partial<Task>): Task => ({
  id: 't', title: 'T', description: '', status: TaskStatus.TODO, priority: TaskPriority.MEDIUM,
  category: TaskCategory.PERSONAL, recurring: false, createdAt: '', ...over,
});
const habit = (over: Partial<Habit>): Habit => ({
  id: 'h', name: 'H', icon: '', frequency: 'daily', dailyTarget: 1, color: '', createdAt: '2026-01-01T00:00:00', archived: false, ...over,
});
const focus = (date: string, duration: number) => ({
  id: date, date, startTime: '', endTime: '', duration, category: PomodoroCategory.PROGRAMMING, notes: '', completed: true,
});
const log = (habitId: string, date: string, completed = true) => ({ id: habitId + date, habitId, date, completed, value: 1 });
const nothing = { sessions: [], tasks: [], habits: [], habitLogs: [], prayerLogs: [], journalEntries: [] };

describe('weeks', () => {
  it('runs Monday to Sunday', () => {
    expect(getWeek('2026-12-21', '2026-12-23')).toMatchObject({
      start: '2026-12-21', end: '2026-12-27', days: ['2026-12-21', '2026-12-22', '2026-12-23'], isCurrent: true,
    });
    expect(getWeek('2026-12-14', '2026-12-23')).toMatchObject({ end: '2026-12-20', isCurrent: false });
    expect(getWeek('2026-12-14', '2026-12-23').days).toHaveLength(7);
  });

  it('opens on last week until Friday, then on this week', () => {
    expect(defaultWeekStart('2026-12-21')).toBe('2026-12-14'); // Monday
    expect(defaultWeekStart('2026-12-24')).toBe('2026-12-14'); // Thursday
    expect(defaultWeekStart('2026-12-25')).toBe('2026-12-21'); // Friday
    expect(defaultWeekStart('2026-12-27')).toBe('2026-12-21'); // Sunday
  });
});

describe('summarizeWeek', () => {
  it('counts only the week, by local day, and lists what was finished', () => {
    const done = task({ id: 'a', status: TaskStatus.COMPLETED, completedAt: new Date(2026, 11, 14, 0, 5).toISOString() });
    const summary = summarizeWeek(getWeek('2026-12-14', '2026-12-23'), {
      ...nothing,
      sessions: [focus('2026-12-13', 60), focus('2026-12-14', 50), focus('2026-12-20', 25), focus('2026-12-21', 60)],
      tasks: [
        done,
        task({ id: 'b', status: TaskStatus.COMPLETED, completedAt: new Date(2026, 11, 13, 23, 55).toISOString() }),
        task({ id: 'c' }),
      ],
      prayerLogs: [
        { id: '1', date: '2026-12-15', prayer: PrayerName.FAJR, completed: true },
        { id: '2', date: '2026-12-15', prayer: PrayerName.ASR, completed: false },
      ],
      journalEntries: [{ id: 'j', date: '2026-12-16', content: 'x', tags: [], createdAt: '', updatedAt: '' }],
    });
    expect(summary).toMatchObject({ focusMinutes: 75, prayers: 1, journalDays: 1, habitRate: null });
    expect(summary.completedTasks).toEqual([done]);
  });

  it('measures habits against the days they could have been done', () => {
    const week = getWeek('2026-12-14', '2026-12-23');
    const rate = (habits: Habit[], habitLogs: ReturnType<typeof log>[]) =>
      summarizeWeek(week, { ...nothing, habits, habitLogs }).habitRate;

    // Added on Saturday, done Saturday, missed Sunday.
    expect(rate([habit({ createdAt: new Date(2026, 11, 19, 9).toISOString() })], [log('h', '2026-12-19')])).toBe(50);
    // A weekly habit needs doing once.
    expect(rate([habit({ frequency: 'weekly' })], [log('h', '2026-12-15'), log('h', '2026-12-16')])).toBe(100);
    // Archived and not-yet-created habits do not count.
    expect(rate([habit({ archived: true }), habit({ id: 'n', createdAt: new Date(2026, 11, 22).toISOString() })], [])).toBeNull();
    expect(rate([habit({})], [log('h', '2026-12-15', false)])).toBe(0);
  });
});

it('lists open tasks due by the end of the week, oldest first', () => {
  const tasks = [
    task({ id: 'later', dueDate: '2026-12-21' }),
    task({ id: 'sunday', dueDate: '2026-12-20' }),
    task({ id: 'old', dueDate: '2026-12-01' }),
    task({ id: 'done', dueDate: '2026-12-15', status: TaskStatus.COMPLETED }),
    task({ id: 'undated' }),
  ];
  expect(unfinishedTasks(tasks, getWeek('2026-12-14', '2026-12-23')).map((t) => t.id)).toEqual(['old', 'sunday']);
});

describe('saved reflections', () => {
  it('survives a round trip', () => {
    const review = { wins: 'Shipped it\n\n- twice', blockers: '', next: 'Rest' };
    expect(parseReview(formatReview(review))).toEqual(review);
  });

  it('keeps text the user added or renamed in Notes', () => {
    expect(parseReview('Loose line\n\n## What went well\nA\n\n## My own heading\nB\n\n## Focus for next week\nC')).toEqual({
      wins: 'Loose line\n\nA\n\n## My own heading\nB', blockers: '', next: 'C',
    });
  });

  it('finds the note for its own week only', () => {
    const note = { id: 'n', tags: reviewTags('2026-12-14') } as Note;
    expect(findReviewNote([note], '2026-12-14')).toBe(note);
    expect(findReviewNote([note], '2026-12-21')).toBeUndefined();
    // 28 Dec 2026 is in ISO week 53 of 2026, which ends in 2027.
    expect(reviewTags('2026-12-28')).toEqual(['weekly-review', '2026-W53']);
  });
});
