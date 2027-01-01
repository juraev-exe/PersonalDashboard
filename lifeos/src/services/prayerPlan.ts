// ============================================
// LifeOS — The day's plan, set out between the prayers
// ============================================

import { DEFAULT_BLOCK, DAY_MINUTES, minutesOf, PRAYER_BLOCK, type Block } from './dayPlanner';
import type { ScheduleItem } from './dayLog';
import type { PrayerSlot } from './prayerTimes';

export interface PrayerSection {
  /** A prayer's name, or what holds the things that fit under none. */
  name: string;
  /** Minutes since midnight. Null for things without a time. */
  start: number | null;
  end: number;
  items: ScheduleItem[];
}

const minuteOf = (date: Date) => date.getHours() * 60 + date.getMinutes();

/** Each thing goes under the last prayer before it. The five prayers are always there, the rest only when used. */
export function byPrayer(items: ScheduleItem[], slots: PrayerSlot[]): PrayerSection[] {
  const starts = slots.map((s) => minuteOf(s.start));
  const sections: PrayerSection[] = slots.map((s, i) => ({
    name: s.prayer,
    start: starts[i],
    // Far north, Isha can fall after midnight. It then has the rest of the day.
    end: starts[i + 1] > starts[i] ? starts[i + 1] : DAY_MINUTES,
    items: [],
  }));
  const early: PrayerSection = { name: 'Before Fajr', start: 0, end: starts[0] ?? 0, items: [] };
  const untimed: PrayerSection = { name: 'Any time', start: null, end: DAY_MINUTES, items: [] };

  for (const item of [...items].sort((a, b) => a.start.localeCompare(b.start))) {
    if (!item.start || sections.length === 0) untimed.items.push(item);
    else {
      const at = minutesOf(item.start);
      (sections.findLast((s) => at >= s.start! && at < s.end) ?? early).items.push(item);
    }
  }
  return [early, ...sections, untimed].filter((s) => slots.some((slot) => slot.prayer === s.name) || s.items.length > 0);
}

/** Where something added under a prayer goes: the first free half hour after it, and not in the past. */
export function timeFor(section: PrayerSection, blocks: Block[], now: number): number {
  const from = section.start! + PRAYER_BLOCK;
  let at = now >= section.start! && now < section.end ? Math.max(from, Math.ceil(now / 5) * 5) : from;
  for (const block of blocks) {
    if (block.start < at + DEFAULT_BLOCK && block.end > at) at = block.end;
  }
  return Math.min(at, DAY_MINUTES - DEFAULT_BLOCK);
}
