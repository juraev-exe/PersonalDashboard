// ============================================
// LifeOS — Things that come back: bills, birthdays, chores, plants
// ============================================

import { addDays, addMonths, addYears, differenceInCalendarDays, format, parseISO } from 'date-fns';
import type { UpkeepItem, UpkeepKind } from '../types';

const key = (date: Date) => format(date, 'yyyy-MM-dd');

/** How many days ahead each kind starts to show. */
const NOTICE_DAYS: Record<UpkeepKind, number> = { bill: 5, birthday: 7, chore: 1, plant: 0 };

export const UPKEEP_KINDS: { id: UpkeepKind; label: string; every: UpkeepItem['every']; done: string }[] = [
  { id: 'bill', label: 'Bill', every: { count: 1, unit: 'month' }, done: 'Mark as paid' },
  { id: 'birthday', label: 'Birthday', every: { count: 1, unit: 'year' }, done: 'Done' },
  { id: 'chore', label: 'Chore', every: { count: 7, unit: 'day' }, done: 'Done' },
  { id: 'plant', label: 'Plant', every: { count: 3, unit: 'day' }, done: 'Watered' },
];

/** The day after this one is done. Null when it does not come back. */
export function nextUpkeepDate(item: UpkeepItem, today: string): string | null {
  if (!item.every) return null;
  const { count, unit } = item.every;
  // A plant watered late is not thirsty again tomorrow, so these count from the day they were done.
  if (unit === 'day') return key(addDays(parseISO(today), count));
  // Every missed bill is still owed. A missed birthday is over.
  const after = item.kind === 'birthday' && today > item.nextDate ? today : item.nextDate;
  const anchor = parseISO(item.anchorDate);
  for (let step = 1; ; step++) {
    const next = key(unit === 'month' ? addMonths(anchor, step * count) : addYears(anchor, step * count));
    if (next > after) return next;
  }
}

export function needsAttention(items: UpkeepItem[], today: string): UpkeepItem[] {
  return items
    .filter((i) => differenceInCalendarDays(parseISO(i.nextDate), parseISO(today)) <= NOTICE_DAYS[i.kind])
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate) || a.title.localeCompare(b.title));
}

export function describeUpkeep(item: UpkeepItem, today: string): string {
  const days = differenceInCalendarDays(parseISO(item.nextDate), parseISO(today));
  if (days < 0) return `${-days} ${days === -1 ? 'day' : 'days'} late`;
  if (days === 0) return 'Today';
  return days === 1 ? 'Tomorrow' : `In ${days} days`;
}
