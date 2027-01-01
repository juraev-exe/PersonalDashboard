import { expect, it } from 'vitest';
import { PrayerName } from '../types';
import type { PrayerSlot } from './prayerTimes';
import { skyAt, skyWeather } from './sky';

const at = (hours: number, minutes = 0) => new Date(2026, 11, 28, hours, minutes);
const slots = [
  { prayer: PrayerName.FAJR, dateKey: '', start: at(6), end: at(7, 30) },
  { prayer: PrayerName.ASR, dateKey: '', start: at(14), end: at(17) },
  { prayer: PrayerName.MAGHRIB, dateKey: '', start: at(17), end: at(18, 30) },
] as PrayerSlot[];

it('brings a new sky with sunrise and the prayers', () => {
  const parts = [at(3), at(6, 30), at(8), at(12), at(16, 30), at(18), at(19)].map((now) => skyAt(now, slots).part);
  expect(parts).toEqual(['night', 'dawn', 'dawn', 'day', 'afternoon', 'dusk', 'night']);
});

it('moves the sun across the day and the moon across the night', () => {
  expect(skyAt(at(12, 15), slots).progress).toBeCloseTo(0.5);
  expect(skyAt(at(6), slots).progress).toBe(0);
  expect(skyAt(at(0, 15), slots).progress).toBeCloseTo(0.5);
});

it('still works where the sun times are unknown', () => {
  expect(skyAt(at(12), []).part).toBe('day');
  expect(skyAt(at(23), []).part).toBe('night');
});

it('turns weather codes into what the scene can show', () => {
  expect([undefined, 0, 3, 45, 61, 75, 86, 95].map(skyWeather)).toEqual(['clear', 'clear', 'cloudy', 'cloudy', 'rain', 'snow', 'snow', 'rain']);
});
