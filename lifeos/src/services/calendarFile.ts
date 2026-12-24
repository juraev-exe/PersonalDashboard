// ============================================
// LifeOS — Reads and writes .ics calendar files (Outlook, Apple, Google)
// ============================================
// Load this with import(): the calendar library is only needed when a file is used.

import ICAL from 'ical.js';
import { addDays, addHours, addYears, format, parseISO } from 'date-fns';
import type { CalendarEvent } from '../types';
import { clockTime } from '../utils/calendarEvents';

export type NewCalendarEvent = Omit<CalendarEvent, 'id'>;

export interface ParsedCalendarFile {
  events: NewCalendarEvent[];
  /** Set when a repeating event goes on after this day and was cut off there. */
  endsAt: string | null;
}

const COLOR = '#a371f7';
/** A series can run forever, so only this much of it is added. */
const SERIES_PAST_DAYS = 30;
const SERIES_FUTURE_YEARS = 1;
/** Repeats looked at per series, including those too old to add. */
const MAX_REPEATS = 20_000;
/** A file with more than this is refused as a whole. */
export const MAX_EVENTS = 5_000;

const dayKey = (date: Date) => format(date, 'yyyy-MM-dd');

function zoneOffset(at: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }).formatToParts(at);
  const part = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return Date.UTC(part('year'), part('month') - 1, part('day'), part('hour'), part('minute')) - at;
}

/** The moment a time from the file stands for. */
function toDate(time: ICAL.Time, zoneName: string | undefined): Date {
  if (time.isDate) return new Date(time.year, time.month - 1, time.day);
  if (time.zone && time.zone !== ICAL.Timezone.localTimezone) return time.toJSDate();
  // No zone came with the file. A name like "Europe/London" is still known to the browser.
  if (zoneName) {
    try {
      const wall = Date.UTC(time.year, time.month - 1, time.day, time.hour, time.minute);
      const guess = wall - zoneOffset(wall, zoneName);
      return new Date(wall - zoneOffset(guess, zoneName));
    } catch {
      // Not a name the browser knows: read it as local time, like a time without a zone.
    }
  }
  return new Date(time.year, time.month - 1, time.day, time.hour, time.minute);
}

/** One entry per day for an all-day event, otherwise a single entry. */
function toEntries(event: ICAL.Event, startTime: ICAL.Time, endTime: ICAL.Time): NewCalendarEvent[] {
  const zoneOf = (name: string) => event.component.getFirstProperty(name)?.getFirstParameter('tzid');
  const start = toDate(startTime, zoneOf('dtstart'));
  const end = toDate(endTime, zoneOf('dtend') ?? zoneOf('dtstart'));
  const entry: NewCalendarEvent = {
    title: event.summary?.trim() || 'Untitled event',
    description: [event.location, event.description].map((t) => t?.trim()).filter(Boolean).join('\n') || undefined,
    date: dayKey(start),
    startTime: undefined,
    endTime: undefined,
    type: 'event',
    color: COLOR,
  };
  if (startTime.isDate) {
    const entries = [entry];
    for (let day = addDays(start, 1); day < end && entries.length < 366; day = addDays(day, 1)) {
      entries.push({ ...entry, date: dayKey(day) });
    }
    return entries;
  }
  // LifeOS keeps one date per event, so an end on another day cannot be shown.
  const endsSameDay = end > start && dayKey(end) === dayKey(start);
  return [{ ...entry, startTime: format(start, 'HH:mm'), endTime: endsSameDay ? format(end, 'HH:mm') : undefined }];
}

const isCancelled = (event: ICAL.Event) =>
  String(event.component.getFirstPropertyValue('status') ?? '').toUpperCase() === 'CANCELLED';

function readCalendar(text: string): ICAL.Component {
  try {
    const parsed = ICAL.parse(text.trim());
    const calendar = new ICAL.Component(parsed as any[]);
    if (calendar.name === 'vcalendar') return calendar;
  } catch {
    // Falls through to the message below.
  }
  throw new Error('That is not a calendar file. Export one that ends in .ics and try again.');
}

export function parseCalendarFile(text: string, now = new Date()): ParsedCalendarFile {
  const all = readCalendar(text).getAllSubcomponents('vevent');
  const changes = all.filter((c) => c.hasProperty('recurrence-id'));
  const from = addDays(now, -SERIES_PAST_DAYS);
  const until = addYears(now, SERIES_FUTURE_YEARS);
  const events: NewCalendarEvent[] = [];
  let cutOff = false;

  const addRepeat = (item: ICAL.Event, startTime: ICAL.Time, endTime: ICAL.Time) => {
    if (isCancelled(item)) return;
    const start = toDate(startTime, undefined);
    if (start > until) cutOff = true;
    else if (start >= from) events.push(...toEntries(item, startTime, endTime));
  };

  for (const component of all) {
    if (events.length > MAX_EVENTS) break;
    if (component.hasProperty('recurrence-id')) continue;
    try {
      const uid = component.getFirstPropertyValue('uid');
      // Without this list the library applies the changed dates of every series to this one.
      const exceptions = changes.filter((c) => c.getFirstPropertyValue('uid') === uid);
      const event = new ICAL.Event(component, { exceptions, strictExceptions: false });
      if (!event.startDate || isCancelled(event)) continue;
      if (!event.isRecurring()) {
        events.push(...toEntries(event, event.startDate, event.endDate));
        continue;
      }
      const repeats = event.iterator();
      for (let i = 0; i < MAX_REPEATS && events.length <= MAX_EVENTS; i++) {
        const next = repeats.next();
        if (!next) break;
        // The planned date decides where to stop, because a single date can be moved anywhere.
        if (toDate(next, undefined) > until) {
          cutOff = true;
          for (const change of exceptions) {
            const moved = new ICAL.Event(change);
            if (toDate(moved.recurrenceId, undefined) > until) addRepeat(moved, moved.startDate, moved.endDate);
          }
          break;
        }
        const { item, startDate, endDate } = event.getOccurrenceDetails(next);
        addRepeat(item, startDate, endDate);
      }
    } catch (error) {
      console.warn('Skipped an event the calendar file describes badly:', error);
    }
  }
  if (events.length > MAX_EVENTS) {
    throw new Error('That calendar has more than 5,000 events. Export a shorter period and try again.');
  }

  const order = (e: NewCalendarEvent) => `${e.date} ${e.startTime ?? ''} ${e.title}`;
  events.sort((a, b) => (order(a) < order(b) ? -1 : 1));
  return { events, endsAt: cutOff ? dayKey(until) : null };
}

export function toCalendarFile(events: CalendarEvent[], now = new Date()): string {
  const calendar = new ICAL.Component('vcalendar');
  calendar.addPropertyWithValue('version', '2.0');
  calendar.addPropertyWithValue('prodid', '-//LifeOS//Calendar//EN');
  for (const event of events) {
    const component = new ICAL.Component('vevent');
    component.addPropertyWithValue('uid', `${event.id}@lifeos`);
    component.addPropertyWithValue('dtstamp', ICAL.Time.fromJSDate(now, true));
    component.addPropertyWithValue('summary', event.title);
    if (event.description) component.addPropertyWithValue('description', event.description);
    const start = clockTime(event.startTime);
    if (start) {
      const startsAt = parseISO(`${event.date}T${start}`);
      const end = clockTime(event.endTime);
      const endsAt = end > start ? parseISO(`${event.date}T${end}`) : addHours(startsAt, 1);
      component.addPropertyWithValue('dtstart', ICAL.Time.fromJSDate(startsAt, true));
      component.addPropertyWithValue('dtend', ICAL.Time.fromJSDate(endsAt, true));
    } else {
      component.addPropertyWithValue('dtstart', ICAL.Time.fromDateString(event.date));
      component.addPropertyWithValue('dtend', ICAL.Time.fromDateString(dayKey(addDays(parseISO(event.date), 1))));
    }
    calendar.addSubcomponent(component);
  }
  return calendar.toString();
}
