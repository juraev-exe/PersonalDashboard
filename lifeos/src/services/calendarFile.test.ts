import { describe, expect, it } from 'vitest';
import { format } from 'date-fns';
import type { CalendarEvent } from '../types';
import { MAX_EVENTS, parseCalendarFile, toCalendarFile } from './calendarFile';

const now = new Date(2026, 11, 24, 12);
const file = (...lines: string[]) =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Test//EN', ...lines, 'END:VCALENDAR'].join('\r\n');
const vevent = (...lines: string[]) => ['BEGIN:VEVENT', ...lines, 'END:VEVENT'];
const parse = (...lines: string[]) => parseCalendarFile(file(...lines), now);
const datesOf = (events: { date: string }[]) => events.map((e) => e.date);
/** What a moment in time reads as on this device, wherever the tests run. */
const here = (...utc: [number, number, number, number, number]) => {
  const moment = new Date(Date.UTC(...utc));
  return { date: format(moment, 'yyyy-MM-dd'), startTime: format(moment, 'HH:mm') };
};

describe('parseCalendarFile', () => {
  it('reads a timed event', () => {
    const { events } = parse(
      ...vevent('UID:1', 'SUMMARY:Lab', 'DESCRIPTION:Bring notes\\, pens', 'LOCATION:Room 4', 'DTSTART:20261228T090000', 'DTEND:20261228T103000')
    );
    expect(events).toEqual([
      {
        title: 'Lab', description: 'Room 4\nBring notes, pens', date: '2026-12-28',
        startTime: '09:00', endTime: '10:30', type: 'event', color: '#a371f7',
      },
    ]);
  });

  it('gives an event without a title or details a name and no description', () => {
    const [event] = parse(...vevent('UID:1', 'DTSTART:20261228T090000')).events;
    expect(event).toMatchObject({ title: 'Untitled event', description: undefined, endTime: undefined });
  });

  it('shows UTC times in local time', () => {
    const [event] = parse(...vevent('UID:1', 'SUMMARY:Call', 'DTSTART:20261228T090000Z')).events;
    expect(event).toMatchObject(here(2026, 11, 28, 9, 0));
  });

  it('uses the time zone described in the file, as Outlook writes it', () => {
    const { events } = parse(
      'BEGIN:VTIMEZONE', 'TZID:West Asia Standard Time', 'BEGIN:STANDARD', 'DTSTART:16010101T000000',
      'TZOFFSETFROM:+0500', 'TZOFFSETTO:+0500', 'END:STANDARD', 'END:VTIMEZONE',
      ...vevent('UID:1', 'SUMMARY:Call', 'DTSTART;TZID=West Asia Standard Time:20261228T140000')
    );
    expect(events[0]).toMatchObject(here(2026, 11, 28, 9, 0));
  });

  it('understands a named time zone the file does not describe', () => {
    const { events } = parse(
      ...vevent('UID:1', 'SUMMARY:Winter', 'DTSTART;TZID=America/New_York:20270115T090000'),
      ...vevent('UID:2', 'SUMMARY:Summer', 'DTSTART;TZID=America/New_York:20270715T090000')
    );
    expect(events[0]).toMatchObject(here(2027, 0, 15, 14, 0));
    expect(events[1]).toMatchObject(here(2027, 6, 15, 13, 0));
  });

  it('puts an all-day event on each day it covers', () => {
    const { events } = parse(...vevent('UID:1', 'SUMMARY:Trip', 'DTSTART;VALUE=DATE:20261230', 'DTEND;VALUE=DATE:20270102'));
    expect(datesOf(events)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
    expect(events[0].startTime).toBeUndefined();
  });

  it('leaves out an end time that falls on a later day', () => {
    const [event] = parse(...vevent('UID:1', 'SUMMARY:Flight', 'DTSTART:20261228T230000', 'DTEND:20261229T040000')).events;
    expect(event).toMatchObject({ date: '2026-12-28', startTime: '23:00', endTime: undefined });
  });

  it('repeats a weekly class and skips the dates taken out', () => {
    const { events, endsAt } = parse(
      ...vevent('UID:1', 'SUMMARY:Class', 'DTSTART:20261228T090000', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=5', 'EXDATE:20261230T090000')
    );
    expect(datesOf(events)).toEqual(['2026-12-28', '2027-01-04', '2027-01-06', '2027-01-11']);
    expect(endsAt).toBeNull();
  });

  it('applies a moved date only to its own series, and drops a cancelled one', () => {
    const { events } = parse(
      ...vevent('UID:a', 'SUMMARY:Math', 'DTSTART:20261228T090000', 'RRULE:FREQ=DAILY;COUNT=3'),
      ...vevent('UID:a', 'RECURRENCE-ID:20261229T090000', 'SUMMARY:Math (moved)', 'DTSTART:20261229T150000'),
      ...vevent('UID:a', 'RECURRENCE-ID:20261230T090000', 'SUMMARY:Math', 'DTSTART:20261230T090000', 'STATUS:CANCELLED'),
      ...vevent('UID:b', 'SUMMARY:Gym', 'DTSTART:20261228T090000', 'RRULE:FREQ=DAILY;COUNT=2')
    );
    expect(events.map((e) => `${e.date} ${e.startTime} ${e.title}`)).toEqual([
      '2026-12-28 09:00 Gym',
      '2026-12-28 09:00 Math',
      '2026-12-29 09:00 Gym',
      '2026-12-29 15:00 Math (moved)',
    ]);
  });

  it('keeps the rest of a series when one date is moved beyond the year', () => {
    const { events, endsAt } = parse(
      ...vevent('UID:a', 'SUMMARY:Math', 'DTSTART:20261228T090000', 'RRULE:FREQ=WEEKLY;COUNT=3'),
      ...vevent('UID:a', 'RECURRENCE-ID:20261228T090000', 'SUMMARY:Math', 'DTSTART:20280110T090000')
    );
    expect(datesOf(events)).toEqual(['2027-01-04', '2027-01-11']);
    expect(endsAt).toBe('2027-12-24');
  });

  it('adds a date from beyond the year that was moved to next week', () => {
    const { events } = parse(
      ...vevent('UID:a', 'SUMMARY:Math', 'DTSTART:20261228T090000', 'RRULE:FREQ=YEARLY'),
      ...vevent('UID:a', 'RECURRENCE-ID:20291228T090000', 'SUMMARY:Math (early)', 'DTSTART:20261230T150000'),
      ...vevent('UID:a', 'RECURRENCE-ID:20281228T090000', 'SUMMARY:Math', 'DTSTART:20261231T150000', 'STATUS:CANCELLED'),
      ...vevent('UID:a', 'RECURRENCE-ID:20301228T090000', 'SUMMARY:Math', 'DTSTART:20301229T150000')
    );
    expect(events.map((e) => `${e.date} ${e.title}`)).toEqual(['2026-12-28 Math', '2026-12-30 Math (early)']);
  });

  it('stops an endless series a year ahead and says so, without its distant past', () => {
    const { events, endsAt } = parse(...vevent('UID:1', 'SUMMARY:Pay rent', 'DTSTART:20200101T090000', 'RRULE:FREQ=MONTHLY'));
    expect(events[0].date).toBe('2026-12-01');
    expect(events.at(-1)!.date).toBe('2027-12-01');
    expect(endsAt).toBe('2027-12-24');
  });

  it('keeps old events that do not repeat', () => {
    expect(datesOf(parse(...vevent('UID:1', 'SUMMARY:Exam', 'DTSTART:20200101T090000')).events)).toEqual(['2020-01-01']);
  });

  it('leaves out cancelled events', () => {
    expect(parse(...vevent('UID:1', 'SUMMARY:Off', 'DTSTART:20261228T090000', 'STATUS:CANCELLED')).events).toEqual([]);
  });

  it('keeps the readable events when one is broken', () => {
    const { events } = parse(...vevent('UID:1', 'SUMMARY:No date'), ...vevent('UID:2', 'SUMMARY:Fine', 'DTSTART:20261228T090000'));
    expect(events.map((e) => e.title)).toEqual(['Fine']);
  });

  it('refuses a file that is not a calendar', () => {
    expect(() => parseCalendarFile('Subject,Start Date\nExam,1/2/2027', now)).toThrow('not a calendar file');
    expect(() => parseCalendarFile('', now)).toThrow('not a calendar file');
  });
});

describe('the limit on events in one file', () => {
  const lab = (i: number) => vevent(`UID:${i}`, `SUMMARY:Lab ${i}`, 'DTSTART:20261228T090000');
  const labs = (count: number) => Array.from({ length: count }, (_, i) => lab(i)).flat();

  it('takes a file right at the limit and refuses one above it', () => {
    expect(parse(...labs(MAX_EVENTS)).events).toHaveLength(MAX_EVENTS);
    expect(() => parse(...labs(MAX_EVENTS + 1))).toThrow('more than 5,000 events');
  });

  it('refuses events that repeat every second', () => {
    expect(() => parse(...vevent('UID:1', 'DTSTART:20261228T090000', 'RRULE:FREQ=SECONDLY'))).toThrow('more than 5,000 events');
  });
});

describe('toCalendarFile', () => {
  const event = (over: Partial<CalendarEvent>): CalendarEvent => ({
    id: 'x', title: 'Study', date: '2026-12-28', type: 'event', color: '#a371f7', ...over,
  });

  it('writes events that read back the same', () => {
    const events = [
      event({ id: 'a', title: 'Exam; part 1, "hard"', description: 'Line one\nLine two', startTime: '09:00', endTime: '10:30' }),
      event({ id: 'b', title: 'Holiday', date: '2026-12-31' }),
    ];
    const withoutIds = events.map(({ id: _id, ...rest }) => ({ description: undefined, startTime: undefined, endTime: undefined, ...rest }));
    expect(parseCalendarFile(toCalendarFile(events, now), now).events).toEqual(withoutIds);
  });

  it('gives an event without an end one hour, and copes with older full timestamps', () => {
    const text = toCalendarFile([event({ startTime: new Date(2026, 11, 28, 23, 30).toISOString() })], now);
    const utc = (d: Date) => d.toISOString().replace(/[-:]|\.\d+/g, '');
    expect(text).toContain(`DTSTART:${utc(new Date(2026, 11, 28, 23, 30))}`);
    expect(text).toContain(`DTEND:${utc(new Date(2026, 11, 29, 0, 30))}`);
  });

  it('has the fields other calendars require', () => {
    const text = toCalendarFile([event({ id: 'abc' })], now);
    for (const part of ['VERSION:2.0', 'PRODID:', 'UID:abc@lifeos', 'DTSTAMP:', 'DTSTART;VALUE=DATE:20261228', 'DTEND;VALUE=DATE:20261229']) {
      expect(text).toContain(part);
    }
  });
});
