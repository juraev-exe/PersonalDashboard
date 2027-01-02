import { describe, expect, it } from 'vitest';
import { byPrayer, timeFor } from './prayerPlan';
import type { ScheduleItem } from './dayLog';
import { formatCountdown, hijriDate, type PrayerSlot } from './prayerTimes';
import { PrayerName } from '../types';

const at = (hour: number, minute = 0) => new Date(2027, 0, 6, hour, minute);
const slot = (prayer: PrayerName, hour: number): PrayerSlot => ({ prayer, dateKey: '2027-01-06', start: at(hour), end: at(hour + 1) });
const slots = [slot(PrayerName.FAJR, 6), slot(PrayerName.DHUHR, 12), slot(PrayerName.ASR, 14), slot(PrayerName.MAGHRIB, 17), slot(PrayerName.ISHA, 18)];
const item = (title: string, start = ''): ScheduleItem => ({ key: title, id: title, title, start, end: '', source: 'plan', done: false });

describe('the plan between the prayers', () => {
  it('puts each thing under the prayer before it', () => {
    const sections = byPrayer([item('tea', '12:00'), item('later'), item('run', '05:00'), item('walk', '07:30'), item('read', '23:00')], slots);
    expect(sections.map((s) => [s.name, s.items.map((i) => i.title).join()])).toEqual([
      ['Before Fajr', 'run'], ['Fajr', 'walk'], ['Dhuhr', 'tea'], ['Asr', ''], ['Maghrib', ''], ['Isha', 'read'], ['Any time', 'later'],
    ]);
  });

  it('keeps everything without a time when there are no prayer times', () => {
    expect(byPrayer([item('walk', '07:30')], []).map((s) => s.name)).toEqual(['Any time']);
  });

  it('adds after the prayer, past what is there and not in the past', () => {
    const [fajr] = byPrayer([], slots);
    const busy = [{ item: item('walk'), start: 6 * 60 + 30, end: 7 * 60 }];
    expect(timeFor(fajr, [], 0)).toBe(6 * 60 + 15);
    expect(timeFor(fajr, busy, 0)).toBe(7 * 60);
    expect(timeFor(fajr, [], 9 * 60 + 2)).toBe(9 * 60 + 5);
  });
});

it('turns the Hijri date over at Maghrib', () => {
  expect(hijriDate(at(12), slots)).toContain('1448');
  expect(hijriDate(at(17, 1), slots)).not.toBe(hijriDate(at(16, 59), slots));
});

it('counts down in hours, minutes and seconds', () => {
  expect(formatCountdown((3600 + 44 * 60 + 9) * 1000)).toBe('1 h 44 min 09 s');
  expect(formatCountdown(-5)).toBe('0 min 00 s');
});
