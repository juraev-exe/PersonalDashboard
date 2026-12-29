import { expect, it } from 'vitest';
import type { UpkeepItem } from '../types';
import { describeUpkeep, needsAttention, nextUpkeepDate } from './upkeep';

const item = (patch: Partial<UpkeepItem>): UpkeepItem => ({
  id: 'i', title: 'Rent', kind: 'bill', nextDate: '2026-01-31', anchorDate: '2026-01-31',
  every: { count: 1, unit: 'month' }, createdAt: '', updatedAt: '', ...patch,
});

it('keeps a bill on the 31st after a short month', () => {
  expect(nextUpkeepDate(item({}), '2026-01-31')).toBe('2026-02-28');
  expect(nextUpkeepDate(item({ nextDate: '2026-02-28' }), '2026-03-01')).toBe('2026-03-31');
});

it('still asks for each missed bill, but not for a missed birthday', () => {
  expect(nextUpkeepDate(item({}), '2026-04-10')).toBe('2026-02-28');
  expect(nextUpkeepDate(item({ kind: 'birthday', every: { count: 1, unit: 'year' }, anchorDate: '2024-02-29', nextDate: '2025-02-28' }), '2026-03-02')).toBe('2027-02-28');
});

it('counts chores and plants from the day they were done', () => {
  expect(nextUpkeepDate(item({ kind: 'plant', every: { count: 3, unit: 'day' } }), '2026-02-10')).toBe('2026-02-13');
  expect(nextUpkeepDate(item({ every: null }), '2026-02-10')).toBeNull();
});

it('shows what is due, soonest first', () => {
  const items = [
    item({ id: 'soon', nextDate: '2026-02-04' }),
    item({ id: 'far', nextDate: '2026-02-20' }),
    item({ id: 'dry', kind: 'plant', nextDate: '2026-01-30' }),
    item({ id: 'fine', kind: 'plant', nextDate: '2026-02-02' }),
  ];
  expect(needsAttention(items, '2026-02-01').map((i) => i.id)).toEqual(['dry', 'soon']);
  expect(items.map((i) => describeUpkeep(i, '2026-02-01'))).toEqual(['In 3 days', 'In 19 days', '2 days late', 'Tomorrow']);
});
