// ============================================
// LifeOS — Local-day helpers shared by every streak and "today" metric
// ============================================

import { addDays, addMonths, addWeeks, format, parseISO, subDays } from 'date-fns';

/**
 * The user's calendar day for an instant. Slicing an ISO string gives the UTC
 * day, which is the wrong day for part of every night outside UTC. A value that
 * is only a day, like a due date, stays that day everywhere.
 */
export function toLocalDateKey(value: string | number | Date | null | undefined): string | null {
  if (value === null || value === undefined || value === '') return null;
  const dayOnly = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = dayOnly ? parseISO(value) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : format(date, 'yyyy-MM-dd');
}

/** Due on `day` or before it. A due date from Notion can carry a time in another time zone. */
export function isDueBy(dueDate: string | undefined, day: string): boolean {
  const due = toLocalDateKey(dueDate);
  return due !== null && due <= day;
}

/**
 * Consecutive active days ending today. A day that is still in progress does
 * not break the streak: if today has nothing yet, counting starts yesterday.
 */
export function countDayStreak(activeDays: ReadonlySet<string>, today: Date = new Date()): number {
  let cursor = today;
  if (!activeDays.has(format(cursor, 'yyyy-MM-dd'))) cursor = subDays(cursor, 1);

  let streak = 0;
  while (activeDays.has(format(cursor, 'yyyy-MM-dd'))) {
    streak++;
    cursor = subDays(cursor, 1);
  }
  return streak;
}

/**
 * Next due date for a recurring task. Keeps the original weekday / day of month
 * and skips occurrences that were missed, so a late completion never creates a
 * task that is already overdue.
 */
export function nextOccurrence(
  dueDate: string | undefined,
  pattern: 'daily' | 'weekly' | 'monthly',
  today: Date = new Date()
): string {
  const todayKey = format(today, 'yyyy-MM-dd');
  const base = parseISO(dueDate || todayKey);

  // Stepping from the base (not the previous result) keeps "the 31st" intact.
  for (let step = 1; ; step++) {
    const next =
      pattern === 'daily'
        ? addDays(base, step)
        : pattern === 'weekly'
          ? addWeeks(base, step)
          : addMonths(base, step);
    const key = format(next, 'yyyy-MM-dd');
    if (key > todayKey) return key;
  }
}

/** The longest run of consecutive days in the set. */
export function longestDayStreak(activeDays: ReadonlySet<string>): number {
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of [...activeDays].sort()) {
    run = previous && format(addDays(parseISO(previous), 1), 'yyyy-MM-dd') === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}
