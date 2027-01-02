// ============================================
// LifeOS — What the sky looks like now, for the scene on the home page
// ============================================

import type { PrayerSlot } from './prayerTimes';
import { PrayerName } from '../types';

export type DayPart = 'dawn' | 'day' | 'afternoon' | 'dusk' | 'night';
export type SkyWeather = 'clear' | 'cloudy' | 'rain' | 'snow';

export const DAY_PARTS: DayPart[] = ['dawn', 'day', 'afternoon', 'dusk', 'night'];
export const SKY_WEATHERS: SkyWeather[] = ['clear', 'cloudy', 'rain', 'snow'];

const GOLDEN_MINUTES = 45;
const minutes = (d: Date) => d.getHours() * 60 + d.getMinutes();

/** First light, sunrise, mid-afternoon, sunset and full dark. The prayer times already know all five. */
function sunTimes(slots: PrayerSlot[]) {
  const slot = (name: PrayerName) => slots.find((s) => s.prayer === name);
  const fajr = slot(PrayerName.FAJR);
  const asr = slot(PrayerName.ASR);
  const maghrib = slot(PrayerName.MAGHRIB);
  if (!fajr || !asr || !maghrib) return { light: 5 * 60, sunrise: 6.5 * 60, afternoon: 15.5 * 60, sunset: 18.5 * 60, dark: 20 * 60 };
  return { light: minutes(fajr.start), sunrise: minutes(fajr.end), afternoon: minutes(asr.start), sunset: minutes(maghrib.start), dark: minutes(maghrib.end) };
}

/**
 * The part of the day, and how far the sun (or at night the moon) is on its way
 * across the sky, from 0 at one horizon to 1 at the other.
 */
export function skyAt(now: Date, slots: PrayerSlot[]): { part: DayPart; progress: number } {
  const { light, sunrise, afternoon, sunset, dark } = sunTimes(slots);
  const time = minutes(now);
  const part: DayPart =
    time < light || time >= dark
      ? 'night'
      : time < sunrise + GOLDEN_MINUTES
        ? 'dawn'
        : time < afternoon
          ? 'day'
          : time < sunset
            ? 'afternoon'
            : 'dusk';
  const through =
    part === 'night'
      ? ((time - dark + 1440) % 1440) / ((light - dark + 1440) % 1440 || 1)
      : (time - sunrise) / (sunset - sunrise);
  return { part, progress: Math.min(1, Math.max(0, through)) };
}

/** Open-Meteo's weather codes, as far as the scene can show them. */
export function skyWeather(code: number | undefined): SkyWeather {
  if (code === undefined || code <= 1) return 'clear';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  return code >= 51 ? 'rain' : 'cloudy';
}
