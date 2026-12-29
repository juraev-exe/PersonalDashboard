import { expect, it } from 'vitest';
import { parseClock, parseCommand } from './dayCommand';

it.each([
  ['2pm', 840], ['12am', 0], ['12pm', 720], ['14:30', 870], ['2.30 pm', 870], ['3', 900], ['9', 540],
  ['13pm', null], ['25:00', null], ['9:75', null], ['soon', null],
])('reads the time %s', (text, minutes) => expect(parseClock(text)).toBe(minutes));

it.each([
  ['Plan my day', { kind: 'plan' }],
  ['plan today', { kind: 'plan' }],
  ["I'm running 30 min late", { kind: 'late', minutes: 30 }],
  ['running late', { kind: 'late', minutes: null }],
  ['running late by 1 hour', { kind: 'late', minutes: 60 }],
  ['late by half an hour', { kind: 'late', minutes: 30 }],
  ['What should I do first?', { kind: 'first' }],
  ["what's next", { kind: 'first' }],
  ['Close the day', { kind: 'close' }],
  ['Move lunch to 2pm', { kind: 'move', what: 'lunch', start: 840 }],
  ['move the gym to 18:30', { kind: 'move', what: 'gym', start: 1110 }],
  ['focus on essay', { kind: 'focus', what: 'essay' }],
  ['drank 2 glasses', { kind: 'water', glasses: 2 }],
  ['a glass of water', { kind: 'water', glasses: 1 }],
  ['walked 6,500 steps', { kind: 'steps', steps: 6500 }],
  ['read 20 pages', { kind: 'reading', pages: 20 }],
])('understands "%s"', (text, command) => expect(parseCommand(text)).toEqual(command));

it.each([
  'Submit essay tomorrow !high', 'lunch $12', 'Plan the trip', 'Pay late fee', 'Move house', 'Move boxes to garage',
  'Buy glasses', 'What to do in Rome', 'note: read 20 pages', 'Late lunch with Sara',
])('leaves "%s" to quick capture', (text) => expect(parseCommand(text)).toBeNull());
