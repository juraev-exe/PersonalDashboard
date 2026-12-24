// ============================================
// LifeOS — Combining local and Google Calendar events
// ============================================

import type { CalendarEvent } from '../types';

/** Google needs a time, so an event saved without one is sent there with this. */
export const UNTIMED_GOOGLE_START = '09:00';

/** 'HH:mm' on this device. Older imported events carry a full ISO timestamp. */
export function clockTime(startTime: string | undefined): string {
  if (!startTime) return '';
  return startTime.includes('T') ? new Date(startTime).toTimeString().slice(0, 5) : startTime.padStart(5, '0');
}

type EventFields = Omit<CalendarEvent, 'id'>;

const eventKey = (e: EventFields, time: string) => `${e.date} ${time} ${e.title.trim()}`;

/**
 * Google events that are not just the copy made by "sync to Google". The two
 * copies share no ID, so they are matched by title, day and start time.
 */
export function withoutLocalCopies(local: CalendarEvent[], google: CalendarEvent[]): CalendarEvent[] {
  const known = new Set(
    local.flatMap((e) => {
      const time = clockTime(e.startTime);
      return time ? [eventKey(e, time)] : [eventKey(e, ''), eventKey(e, UNTIMED_GOOGLE_START)];
    })
  );
  return google.filter((e) => !known.has(eventKey(e, clockTime(e.startTime))));
}

/** Every event once: local ones, then what only Google has. */
export function mergeGoogleEvents(local: CalendarEvent[], google: CalendarEvent[]): CalendarEvent[] {
  return [...local, ...withoutLocalCopies(local, google)];
}

/** Incoming events that are not on the calendar yet, so the same file can be added twice. */
export function notYetAdded<T extends EventFields>(existing: CalendarEvent[], incoming: T[]): T[] {
  const known = new Set(existing.map((e) => eventKey(e, clockTime(e.startTime))));
  return incoming.filter((e) => {
    const key = eventKey(e, clockTime(e.startTime));
    if (known.has(key)) return false;
    known.add(key);
    return true;
  });
}
