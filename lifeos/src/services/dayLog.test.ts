import { expect, it } from 'vitest';
import { TaskCategory, TaskPriority, TaskStatus, type CalendarEvent, type DayEntry, type Task } from '../types';
import { mapGoogleEvent } from './googleCalendarService';
import { buildSchedule, formatMinutes, isNow, lastPlannedDay, recentFoods, sleepDuration, sumOf } from './dayLog';

const day = '2026-12-26';
let count = 0;
const entry = (patch: Partial<DayEntry>): DayEntry => {
  const at = new Date(Date.UTC(2026, 11, 26, 8, count++)).toISOString();
  return { id: `e${count}`, kind: 'plan', date: day, amount: 0, title: '', done: false, createdAt: at, updatedAt: at, ...patch };
};

it('adds up one kind on one day, without removed entries', () => {
  const entries = [
    entry({ kind: 'water', amount: 250 }),
    entry({ kind: 'water', amount: 500 }),
    entry({ kind: 'water', amount: 250, deleted: true }),
    entry({ kind: 'water', amount: 250, date: '2026-12-25' }),
    entry({ kind: 'food', amount: 300 }),
  ];
  expect(sumOf(entries, 'water', day)).toBe(750);
});

it('measures sleep across midnight and within one day', () => {
  expect(sleepDuration('23:15', '07:00')).toBe(465);
  expect(sleepDuration('01:00', '08:30')).toBe(450);
  expect([formatMinutes(465), formatMinutes(480), formatMinutes(45), formatMinutes(0)]).toEqual(['7h 45m', '8h', '45m', '0m']);
});

it('suggests each food once, with the calories entered last', () => {
  const entries = [
    entry({ kind: 'food', title: 'Plov', amount: 600 }),
    entry({ kind: 'food', title: 'Soup', amount: 200 }),
    entry({ kind: 'food', title: 'plov', amount: 650 }),
    entry({ kind: 'food', title: 'Cake', amount: 400, deleted: true }),
  ];
  expect(recentFoods(entries)).toEqual([{ name: 'plov', calories: 650 }, { name: 'Soup', calories: 200 }]);
});

it('puts plan items, events and due tasks in clock order', () => {
  const event = (patch: Partial<CalendarEvent>): CalendarEvent => ({ id: 'c', title: '', date: day, type: 'event', color: '', ...patch });
  const task = (patch: Partial<Task>): Task => ({
    id: 't', title: '', description: '', status: TaskStatus.TODO, priority: TaskPriority.LOW,
    category: TaskCategory.PERSONAL, recurring: false, createdAt: '', ...patch,
  });
  const items = buildSchedule(
    day,
    [entry({ title: 'Lunch', startTime: '13:00' }), entry({ title: 'Read' }), entry({ title: 'Gone', deleted: true })],
    [event({ title: 'Class', startTime: '09:00', endTime: '10:30' }), event({ title: 'Other day', date: '2026-12-27' })],
    // Supabase returns due dates as full timestamps.
    [task({ title: 'Pay rent', dueDate: `${day}T00:00:00+00:00`, status: TaskStatus.COMPLETED }), task({ title: 'Later', dueDate: '2026-12-28' })]
  );
  expect(items.map((i) => i.title)).toEqual(['Class', 'Lunch', 'Read', 'Pay rent']);
  expect(items[3].done).toBe(true);
  expect([isNow(items[0], '09:00'), isNow(items[0], '10:30'), isNow(items[1], '13:00')]).toEqual([true, false, false]);
});

it('shows an event on every day it covers', () => {
  const on = (date: string, item: object) =>
    buildSchedule(date, [], [mapGoogleEvent({ id: 'g', summary: 'Trip', ...item })!], []).map((i) => [i.start, i.end]);
  const at = (d: number, hour: number) => ({ dateTime: new Date(2026, 11, d, hour).toISOString() });

  // Google gives the day after the last one as the end of an all-day event.
  const weekend = { start: { date: '2026-12-25' }, end: { date: '2026-12-28' } };
  expect(['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28'].map((d) => on(d, weekend).length)).toEqual([0, 1, 1, 1, 0]);

  const night = { start: at(26, 22), end: at(27, 1) };
  expect(on('2026-12-26', night)).toEqual([['22:00', '24:00']]);
  expect(on('2026-12-27', night)).toEqual([['00:00', '01:00']]);

  const untilMidnight = { start: at(26, 22), end: at(27, 0) };
  expect(on('2026-12-26', untilMidnight)).toEqual([['22:00', '24:00']]);
  expect(on('2026-12-27', untilMidnight)).toEqual([]);

  const wholeLastDay = { start: at(25, 22), end: at(27, 0) };
  expect(on('2026-12-26', wholeLastDay)).toEqual([['', '']]);

  const long = { start: at(25, 9), end: at(27, 17) };
  expect(on('2026-12-26', long)).toEqual([['', '']]);
});

it('offers the latest plan of the past week', () => {
  const plans = ['2026-12-10', '2026-12-22', '2026-12-24', '2026-12-28'].map((date) => entry({ date }));
  expect(lastPlannedDay(plans, day)).toBe('2026-12-24');
  expect(lastPlannedDay(plans.slice(0, 1), day)).toBeNull();
});

it('counts one night once, in its latest version', () => {
  const nights = [
    entry({ id: 'phone', kind: 'sleep', amount: 450 }),
    entry({ id: 'laptop', kind: 'sleep', amount: 480 }),
  ];
  expect(sumOf(nights, 'sleep', day)).toBe(480);
  expect(sumOf([...nights].reverse(), 'sleep', day)).toBe(480);
  expect(sumOf([nights[0], { ...nights[1], deleted: true }], 'sleep', day)).toBe(450);
});
