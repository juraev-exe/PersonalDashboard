import { describe, it, expect } from 'vitest';
import { collectDueReminders, resolveEventStart } from './useReminders';
import { PrayerName, type CalendarEvent } from '../types';

const event = (overrides: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'e1',
  title: 'Standup',
  date: '2026-09-01',
  type: 'event',
  color: '#3fb950',
  ...overrides,
});

describe('resolveEventStart', () => {
  it('combines an HH:mm start with the event date', () => {
    const start = resolveEventStart(event({ startTime: '09:30' }))!;

    expect(start.getFullYear()).toBe(2026);
    expect(start.getMonth()).toBe(8); // September
    expect(start.getDate()).toBe(1);
    expect(start.getHours()).toBe(9);
    expect(start.getMinutes()).toBe(30);
  });

  it('pads a single-digit hour', () => {
    const start = resolveEventStart(event({ startTime: '9:05' }))!;

    expect(start.getHours()).toBe(9);
    expect(start.getMinutes()).toBe(5);
  });

  it('parses the full ISO timestamps that Google Calendar events carry', () => {
    const iso = '2026-09-01T14:00:00.000Z';
    const start = resolveEventStart(event({ startTime: iso }))!;

    expect(start.toISOString()).toBe(iso);
  });

  it('returns null for all-day events with no start time', () => {
    expect(resolveEventStart(event({ startTime: undefined }))).toBeNull();
  });

  it('returns null rather than an Invalid Date for unparseable input', () => {
    expect(resolveEventStart(event({ startTime: 'lunchtime' }))).toBeNull();
    expect(resolveEventStart(event({ startTime: '2026-13-45T99:99:99Z' }))).toBeNull();
  });
});

describe('collectDueReminders', () => {
  const now = new Date(2026, 8, 1, 9, 25);
  const base = { now, events: [], prayer: null, isPrayerDone: () => false, evening: null };
  const prayer = {
    prayer: PrayerName.DHUHR,
    dateKey: '2026-09-01',
    start: new Date(2026, 8, 1, 9, 20),
    end: new Date(2026, 8, 1, 14, 0),
  };

  it('announces an event within ten minutes, not earlier or after it began', () => {
    const titles = (startTime: string) =>
      collectDueReminders({ ...base, events: [event({ startTime })] }).map((r) => r.body);
    expect(titles('09:30')).toEqual(['Starts in 5 minutes']);
    expect(titles('09:40')).toEqual([]);
    expect(titles('09:20')).toEqual([]);
  });

  it('gives a rescheduled event a new key', () => {
    const key = (startTime: string) =>
      collectDueReminders({ ...base, events: [event({ startTime })] })[0].key;
    expect(key('09:30')).not.toBe(key('09:31'));
  });

  it('announces a prayer near its start unless it is already marked', () => {
    expect(collectDueReminders({ ...base, prayer })).toHaveLength(1);
    expect(collectDueReminders({ ...base, prayer, isPrayerDone: () => true })).toEqual([]);
    expect(collectDueReminders({ ...base, prayer, now: new Date(2026, 8, 1, 11) })).toEqual([]);
  });

  it('sums up the evening once something is open', () => {
    const evening = { tasks: 1, habits: 2 };
    expect(collectDueReminders({ ...base, evening })).toEqual([]);
    const late = { ...base, now: new Date(2026, 8, 1, 20, 5) };
    expect(collectDueReminders({ ...late, evening })[0].body).toBe('1 task and 2 habits');
    expect(collectDueReminders({ ...late, evening: { tasks: 0, habits: 0 } })).toEqual([]);
  });
});
