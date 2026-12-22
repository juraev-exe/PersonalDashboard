import { describe, expect, it } from 'vitest';
import { PrayerName } from '../types';
import { formatDuration, getPrayerSlots, getPrayerStatus, type PrayerPreferences } from './prayerTimes';

const london: PrayerPreferences = {
  location: { name: 'London', latitude: 51.5074, longitude: -0.1278 },
  method: 'MuslimWorldLeague',
  asrMethod: 'hanafi',
};
const day = new Date(2026, 11, 22, 12);

describe('getPrayerSlots', () => {
  it('matches published times for London, 22 December 2026', () => {
    // Aladhan API, Muslim World League with Hanafi Asr. London is on UTC in December.
    // Fajr and Isha are left out: at this latitude they depend on a separate rounding rule.
    const published: [PrayerName, string][] = [
      [PrayerName.DHUHR, '11:59'],
      [PrayerName.ASR, '14:08'],
      [PrayerName.MAGHRIB, '15:54'],
    ];
    const slots = getPrayerSlots(day, london);
    for (const [prayer, time] of published) {
      const start = slots.find((s) => s.prayer === prayer)!.start;
      const minutesApart = Math.abs(start.getTime() - Date.parse(`2026-12-22T${time}:00Z`)) / 60_000;
      expect(minutesApart, prayer).toBeLessThanOrEqual(2);
    }
  });

  it('puts the Hanafi Asr after the standard one', () => {
    const asr = (asrMethod: 'hanafi' | 'standard') =>
      getPrayerSlots(day, { ...london, asrMethod })[2].start.getTime();
    expect(asr('hanafi')).toBeGreaterThan(asr('standard'));
  });

  it('returns nothing where the sun does not rise', () => {
    const svalbard = { ...london, location: { name: 'Longyearbyen', latitude: 78.22, longitude: 15.65 } };
    expect(getPrayerSlots(day, svalbard)).toEqual([]);
    expect(getPrayerStatus(day, svalbard)).toEqual({ current: null, next: null });
  });
});

describe('getPrayerStatus', () => {
  const slots = getPrayerSlots(day, london);

  it('is between prayers after sunrise', () => {
    const { current, next } = getPrayerStatus(new Date(slots[0].end.getTime() + 60_000), london);
    expect(current).toBeNull();
    expect(next?.prayer).toBe(PrayerName.DHUHR);
  });

  it('keeps Isha on the day it began after midnight', () => {
    const { current, next } = getPrayerStatus(new Date(slots[4].end.getTime() - 60_000), london);
    expect(current).toMatchObject({ prayer: PrayerName.ISHA, dateKey: slots[4].dateKey });
    expect(next?.prayer).toBe(PrayerName.FAJR);
  });
});

it('formats durations', () => {
  expect(formatDuration(30_000)).toBe('under a minute');
  expect(formatDuration(12 * 60_000)).toBe('12m');
  expect(formatDuration(125 * 60_000)).toBe('2h 05m');
});
