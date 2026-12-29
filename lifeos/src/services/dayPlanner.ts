// ============================================
// LifeOS — Planning a day: free gaps, placing tasks, running late
// ============================================
// Pure functions over minutes since midnight. Calendar events and prayer times
// never move; only items on the plan do.

import { TaskPriority, TaskStatus, type Task } from '../types';
import { sortByUrgency } from './dailyBrief';
import type { ScheduleItem } from './dayLog';
import { isDueBy } from '../utils/activityDates';

export const DAY_MINUTES = 1440;
/** How long something without an end time is drawn and kept free. */
export const DEFAULT_BLOCK = 30;
/** Kept free from the start of each prayer. */
export const PRAYER_BLOCK = 15;
/** New blocks go between these hours. */
export const PLAN_FROM = 8 * 60;
export const PLAN_UNTIL = 22 * 60;
const BREATHER = 5;
const SHORTEST = 5;

export const minutesOf = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const clockOf = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export interface Span {
  start: number;
  end: number;
}
export interface Block extends Span {
  item: ScheduleItem;
}

/** Everything with a time, in clock order. */
export function toBlocks(items: ScheduleItem[]): Block[] {
  return items
    .filter((i) => i.start)
    .map((item) => {
      const start = minutesOf(item.start);
      const end = item.end ? minutesOf(item.end) : start + DEFAULT_BLOCK;
      return { item, start, end: Math.min(DAY_MINUTES, Math.max(end, start + SHORTEST)) };
    })
    .sort((a, b) => a.start - b.start || a.end - b.end);
}

/** What is on now, and what comes after it. Finished items count as neither. */
export function whatsOn(blocks: Block[], now: number): { current: Block | null; next: Block | null } {
  const open = blocks.filter((b) => !b.item.done);
  return {
    // Of two overlapping blocks the one that began last is the one going on.
    current: open.filter((b) => b.start <= now && now < b.end).at(-1) ?? null,
    next: open.find((b) => b.start > now) ?? null,
  };
}

/** Joined, so overlapping spans count once. */
function merged(spans: Span[]): Span[] {
  const out: Span[] = [];
  for (const { start, end } of [...spans].sort((a, b) => a.start - b.start)) {
    const last = out.at(-1);
    if (last && start <= last.end) last.end = Math.max(last.end, end);
    else out.push({ start, end });
  }
  return out;
}

export function freeMinutes(busy: Span[], from: number, until: number): number {
  const taken = merged(busy).reduce((sum, s) => sum + Math.max(0, Math.min(s.end, until) - Math.max(s.start, from)), 0);
  return Math.max(0, until - from - taken);
}

export const plannedMinutes = (blocks: Block[]): number => merged(blocks).reduce((sum, s) => sum + s.end - s.start, 0);

/** "Essay 1h 30m" says how long it takes. Otherwise important work gets more time. */
export function estimateMinutes(task: Pick<Task, 'title' | 'priority'>): number {
  const match = /\b(?:(\d{1,2}(?:\.5)?)\s?h(?:ours?|rs?)?)?\s?(?:(\d{1,3})\s?m(?:in(?:ute)?s?)?)?\b/gi;
  for (const [, hours, minutes] of task.title.matchAll(match)) {
    const total = Math.round(Number(hours ?? 0) * 60 + Number(minutes ?? 0));
    if (total >= SHORTEST && total <= 480) return total;
  }
  return task.priority === TaskPriority.URGENT || task.priority === TaskPriority.HIGH ? 60 : 30;
}

/** Today's open tasks that have no time yet: starred ones first, then the most urgent. A later date means not today, even once started. */
export function tasksToPlan(tasks: Task[], items: ScheduleItem[], starred: string[], today: string): Task[] {
  const placed = new Set(items.filter((i) => i.start && i.taskId).map((i) => i.taskId));
  const open = tasks.filter(
    (t) =>
      t.status !== TaskStatus.COMPLETED &&
      !placed.has(t.id) &&
      (isDueBy(t.dueDate, today) || (!t.dueDate && t.status === TaskStatus.IN_PROGRESS) || starred.includes(t.id))
  );
  const rank = (t: Task) => (starred.includes(t.id) ? starred.indexOf(t.id) : starred.length);
  return sortByUrgency(open, today).sort((a, b) => rank(a) - rank(b));
}

export interface Placed extends Span {
  task: Task;
}

/** Gives each task the first gap it fits in, in the order given. */
export function planTasks(tasks: Task[], busy: Span[], now: number): { placed: Placed[]; left: Task[] } {
  const placed: Placed[] = [];
  const left: Task[] = [];
  const earliest = Math.max(PLAN_FROM, Math.ceil(now / 5) * 5);
  for (const task of tasks) {
    const length = estimateMinutes(task);
    let start = earliest;
    for (const span of merged([...busy, ...placed])) {
      if (span.end <= start) continue;
      if (span.start - BREATHER >= start + length) break;
      start = Math.ceil((span.end + BREATHER) / 5) * 5;
    }
    if (start + length <= PLAN_UNTIL) placed.push({ task, start, end: start + length });
    else left.push(task);
  }
  return { placed, left };
}

export interface Move extends Span {
  id: string;
}

/**
 * Pushes the rest of the plan back. What is going on now gets longer, up to the
 * next fixed time. What is still to come starts later and steps over anything fixed.
 */
export function runLate(blocks: Block[], fixed: Span[], now: number, minutes: number): { moves: Move[]; left: Block[] } {
  const moves: Move[] = [];
  const left: Block[] = [];
  const walls = merged([...fixed, ...blocks.filter((b) => b.item.source !== 'plan')]);
  let cursor = 0;
  for (const block of blocks) {
    if (block.item.source !== 'plan' || block.item.done || block.end <= now) continue;
    const { id } = block.item;
    if (block.start <= now) {
      const wall = walls.find((w) => w.end > block.end);
      const end = Math.min(block.end + minutes, wall ? Math.max(block.end, wall.start) : DAY_MINUTES - 1);
      if (end > block.end) moves.push({ id, start: block.start, end });
      cursor = Math.max(cursor, end);
      continue;
    }
    const length = block.end - block.start;
    let start = Math.max(block.start + minutes, cursor);
    for (const wall of walls) if (start < wall.end && wall.start < start + length) start = Math.ceil(wall.end / 5) * 5;
    if (start + length >= DAY_MINUTES) {
      left.push(block);
      continue;
    }
    moves.push({ id, start, end: start + length });
    cursor = start + length;
  }
  return { moves, left };
}

/** A block dropped at a new time keeps its length and stays inside the day. */
export function movedTo(block: Span, start: number, step = 15): Span {
  const length = block.end - block.start;
  const snapped = Math.round(start / step) * step;
  const from = Math.min(Math.max(0, snapped), DAY_MINUTES - 1 - length);
  return { start: from, end: from + length };
}
