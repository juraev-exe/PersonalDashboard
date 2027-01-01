// ============================================
// LifeOS — Prayer Times
// ============================================
// Calculated on the device from the sun's position, so it works offline and the
// user's location is never sent anywhere.

import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';
import { addDays, format, subDays } from 'date-fns';
import { PrayerName, type PrayerMethod, type UserLocation } from '../types';

export const PRAYER_METHODS: { id: PrayerMethod; label: string }[] = [
  { id: 'MuslimWorldLeague', label: 'Muslim World League' },
  { id: 'Egyptian', label: 'Egyptian General Authority' },
  { id: 'Karachi', label: 'University of Karachi' },
  { id: 'UmmAlQura', label: 'Umm al-Qura, Makkah' },
  { id: 'Dubai', label: 'Dubai' },
  { id: 'Kuwait', label: 'Kuwait' },
  { id: 'Qatar', label: 'Qatar' },
  { id: 'Singapore', label: 'Singapore' },
  { id: 'Turkey', label: 'Diyanet, Turkey' },
  { id: 'Tehran', label: 'University of Tehran' },
  { id: 'NorthAmerica', label: 'ISNA, North America' },
  { id: 'MoonsightingCommittee', label: 'Moonsighting Committee' },
];

export interface PrayerPreferences {
  location: UserLocation;
  method: PrayerMethod;
  asrMethod: 'standard' | 'hanafi';
}

export interface PrayerSlot {
  prayer: PrayerName;
  /** Day the prayer belongs to. Isha after midnight still belongs to the day before. */
  dateKey: string;
  start: Date;
  /** Fajr ends at sunrise. Every other prayer ends when the next begins. */
  end: Date;
}

const valid = (d: Date) => !Number.isNaN(d.getTime());

function rawTimes(date: Date, prefs: PrayerPreferences): PrayerTimes {
  const params = CalculationMethod[prefs.method]();
  params.madhab = prefs.asrMethod === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  const { latitude, longitude } = prefs.location;
  return new PrayerTimes(new Coordinates(latitude, longitude), date, params);
}

/** The five prayers of a local calendar day. Empty where the sun gives no answer (polar day or night). */
export function getPrayerSlots(date: Date, prefs: PrayerPreferences): PrayerSlot[] {
  const t = rawTimes(date, prefs);
  const tomorrow = rawTimes(addDays(date, 1), prefs);
  const all = [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha, tomorrow.fajr];
  if (!all.every(valid)) return [];

  const dateKey = format(date, 'yyyy-MM-dd');
  return [
    { prayer: PrayerName.FAJR, dateKey, start: t.fajr, end: t.sunrise },
    { prayer: PrayerName.DHUHR, dateKey, start: t.dhuhr, end: t.asr },
    { prayer: PrayerName.ASR, dateKey, start: t.asr, end: t.maghrib },
    { prayer: PrayerName.MAGHRIB, dateKey, start: t.maghrib, end: t.isha },
    { prayer: PrayerName.ISHA, dateKey, start: t.isha, end: tomorrow.fajr },
  ];
}

/** The prayer whose time it is now (null between sunrise and Dhuhr), and the one after. */
export function getPrayerStatus(
  now: Date,
  prefs: PrayerPreferences
): { current: PrayerSlot | null; next: PrayerSlot | null } {
  const slots = [
    ...getPrayerSlots(subDays(now, 1), prefs),
    ...getPrayerSlots(now, prefs),
    ...getPrayerSlots(addDays(now, 1), prefs),
  ];
  return {
    current: slots.find((s) => s.start <= now && now < s.end) ?? null,
    next: slots.find((s) => s.start > now) ?? null,
  };
}

/** The Hijri date, which turns over at Maghrib. Empty where the browser has no Islamic calendar. */
export function hijriDate(now: Date, slots: PrayerSlot[]): string {
  const maghrib = slots.find((s) => s.prayer === PrayerName.MAGHRIB);
  const format = new Intl.DateTimeFormat('en-GB-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' });
  if (!format.resolvedOptions().calendar.startsWith('islamic')) return '';
  return format.format(maghrib && now >= maghrib.start ? addDays(now, 1) : now).replace(/ AH$/, '');
}

/** "1 h 44 min 09 s", for a clock that counts down. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const seconds = String(total % 60).padStart(2, '0');
  return `${hours ? `${hours} h ` : ''}${minutes} min ${seconds} s`;
}

/** "2h 05m", "12m", or "under a minute". */
export function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return 'under a minute';
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${String(minutes % 60).padStart(2, '0')}m` : `${minutes}m`;
}
