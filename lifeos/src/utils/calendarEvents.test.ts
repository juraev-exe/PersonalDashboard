import { expect, it } from 'vitest';
import type { CalendarEvent } from '../types';
import { mergeGoogleEvents, notYetAdded } from './calendarEvents';

const event = (id: string, title: string, startTime?: string, date = '2026-12-22'): CalendarEvent => ({
  id, title, date, startTime, type: 'event', color: '#486640',
});
const merged = (local: CalendarEvent[], google: CalendarEvent[]) => mergeGoogleEvents(local, google).map((e) => e.id);

it('counts an event and its synced Google copy once', () => {
  expect(merged([event('l', 'Study', '14:00')], [event('google-1', 'Study', '14:00')])).toEqual(['l']);
});

it('recognises the copy of an event saved without a time', () => {
  expect(merged([event('l', 'Study')], [event('google-1', 'Study', '09:00')])).toEqual(['l']);
});

it('keeps Google events that differ in title, time or day', () => {
  const google = [
    event('google-1', 'Dinner', '14:00'),
    event('google-2', 'Study', '16:00'),
    event('google-3', 'Study', '14:00', '2026-12-23'),
  ];
  expect(merged([event('l', 'Study', '14:00')], google)).toEqual(['l', 'google-1', 'google-2', 'google-3']);
});

it('adds only events that are not on the calendar yet, each once', () => {
  const { id: _id, ...study } = event('x', 'Study', '14:00');
  const added = notYetAdded([event('l', 'Gym', '08:00')], [study, { ...study }, { ...study, title: 'Gym', startTime: '08:00' }]);
  expect(added).toEqual([study]);
});
