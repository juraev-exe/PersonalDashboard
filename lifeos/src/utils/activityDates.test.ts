import { describe, expect, it } from 'vitest';
import { countDayStreak, longestDayStreak, nextOccurrence, toLocalDateKey } from './activityDates';

const today = new Date(2026, 11, 22, 9);

describe('toLocalDateKey', () => {
  it('uses the local day, not the UTC one', () => {
    expect(toLocalDateKey(new Date(2026, 11, 22, 0, 30).toISOString())).toBe('2026-12-22');
    expect(toLocalDateKey(new Date(2026, 11, 22, 23, 30).toISOString())).toBe('2026-12-22');
  });
  it('keeps a value that is only a day, west of UTC too', () => {
    const zone = process.env.TZ;
    try {
      for (const tz of ['America/Los_Angeles', 'UTC', 'Asia/Tashkent']) {
        process.env.TZ = tz;
        expect(toLocalDateKey('2026-12-27')).toBe('2026-12-27');
      }
    } finally {
      if (zone === undefined) delete process.env.TZ;
      else process.env.TZ = zone;
    }
  });
  it('returns null for missing or broken values', () => {
    expect(toLocalDateKey('2026-13-45')).toBeNull();
    expect(toLocalDateKey(undefined)).toBeNull();
    expect(toLocalDateKey('nonsense')).toBeNull();
  });
});

describe('streaks', () => {
  it('is not broken by a day still in progress', () => {
    expect(countDayStreak(new Set(['2026-12-20', '2026-12-21']), today)).toBe(2);
    expect(countDayStreak(new Set(['2026-12-20', '2026-12-21', '2026-12-22']), today)).toBe(3);
  });
  it('is broken by a missed day', () => {
    expect(countDayStreak(new Set(['2026-12-19', '2026-12-20']), today)).toBe(0);
  });
  it('finds the longest run across a month end', () => {
    const days = new Set(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-10', '2026-12-11']);
    expect(longestDayStreak(days)).toBe(3);
    expect(longestDayStreak(new Set())).toBe(0);
  });
});

describe('nextOccurrence', () => {
  it('never returns a day that has passed', () => {
    expect(nextOccurrence('2026-12-01', 'daily', today)).toBe('2026-12-23');
    expect(nextOccurrence('2026-12-01', 'weekly', today)).toBe('2026-12-29');
  });
  it('keeps the 31st across short months', () => {
    expect(nextOccurrence('2026-10-31', 'monthly', today)).toBe('2026-12-31');
  });
});
