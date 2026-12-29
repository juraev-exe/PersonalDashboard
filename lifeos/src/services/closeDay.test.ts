import { expect, it } from 'vitest';
import type { DayEntry } from '../types';
import { dayStats, gratitudeIn, withGratitude } from './closeDay';

const empty = { date: '2026-12-28', tasks: [], items: [], habits: [], habitLogs: [], sessions: [], entries: [], transactions: [] };

it('leaves out whatever did not happen', () => {
  expect(dayStats(empty)).toEqual([]);
  const water = { id: 'w', kind: 'water', date: empty.date, amount: 250 } as DayEntry;
  const transactions = [{ id: 't', type: 'expense' as const, amount: 4.5, category: 'Food', description: '', date: empty.date, createdAt: '' }];
  expect(dayStats({ ...empty, entries: [water], transactions })).toEqual([
    { label: 'Water', value: '1 glass' },
    { label: 'Spent', value: '$4.50' },
  ]);
});

it('adds gratitude under what was written, and replaces it the second time', () => {
  const once = withGratitude('A long day.', ['Tea', ' ', 'My sister']);
  expect(once).toBe('A long day.\n\nGrateful for:\n- Tea\n- My sister');
  expect(gratitudeIn(once)).toEqual(['Tea', 'My sister']);
  expect(withGratitude(once, ['Rain'])).toBe('A long day.\n\nGrateful for:\n- Rain');
  expect(withGratitude(once, [])).toBe('A long day.');
});

it('takes the place of the line the mood check-in writes', () => {
  expect(withGratitude('Daily check-in: feeling great.', ['Tea'])).toBe('Grateful for:\n- Tea');
  expect(withGratitude('Daily check-in: feeling great.', [])).toBe('Daily check-in: feeling great.');
});
