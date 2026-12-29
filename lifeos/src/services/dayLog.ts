// ============================================
// LifeOS — My Day: totals, food suggestions and the day's schedule
// ============================================

import { format, parseISO, subDays } from 'date-fns';
import { TaskStatus, type CalendarEvent, type DayEntry, type DayEntryKind, type DayGoals, type Task } from '../types';
import { clockTime } from '../utils/calendarEvents';
import { toLocalDateKey } from '../utils/activityDates';

export const GLASS_ML = 250;

/** Starting points only. Everyone sets their own in My Day. */
export const DEFAULT_DAY_GOALS: DayGoals = {
  waterMl: 2000,
  calories: 2000,
  sleepMinutes: 480,
  exerciseMinutes: 30,
  steps: 8000,
};

export const GOAL_LIMITS: Record<keyof DayGoals, { min: number; max: number }> = {
  waterMl: { min: 500, max: 6000 },
  calories: { min: 1200, max: 6000 },
  sleepMinutes: { min: 240, max: 720 },
  exerciseMinutes: { min: 5, max: 300 },
  steps: { min: 1000, max: 50000 },
};

export const entriesOf = (entries: DayEntry[], kind: DayEntryKind, date: string): DayEntry[] =>
  entries.filter((e) => e.kind === kind && e.date === date && !e.deleted);

/** The night that ended on this day. Two devices may each have logged it, so only the latest version counts. */
export const nightOf = (entries: DayEntry[], date: string): DayEntry | undefined => latestOf(entries, 'sleep', date);

const latestOf = (entries: DayEntry[], kind: DayEntryKind, date: string): DayEntry | undefined =>
  entriesOf(entries, kind, date).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id))[0];

export const sumOf = (entries: DayEntry[], kind: DayEntryKind, date: string): number =>
  // One night and one step count per day. Everything else adds up.
  kind === 'sleep' || kind === 'steps'
    ? latestOf(entries, kind, date)?.amount ?? 0
    : entriesOf(entries, kind, date).reduce((sum, e) => sum + e.amount, 0);

/** "7h 30m", "45m" */
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest}m`;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Minutes between going to bed and waking up, across midnight when needed. */
export function sleepDuration(bed: string, wake: string): number {
  return (toMinutes(wake) - toMinutes(bed) + 1440) % 1440;
}

export interface Food {
  name: string;
  calories: number;
}

/** Rounded typical values, so a first entry does not need a label at hand. */
export const COMMON_FOODS: Food[] = [
  { name: 'Apple, medium', calories: 95 },
  { name: 'Banana, medium', calories: 105 },
  { name: 'Orange, medium', calories: 65 },
  { name: 'Boiled egg', calories: 78 },
  { name: 'Bread, 1 slice', calories: 80 },
  { name: 'Oatmeal, cooked, 1 cup', calories: 160 },
  { name: 'Rice, cooked, 1 cup', calories: 205 },
  { name: 'Pasta, cooked, 1 cup', calories: 220 },
  { name: 'Lentils, cooked, 1 cup', calories: 230 },
  { name: 'Potato, boiled, medium', calories: 130 },
  { name: 'Chicken breast, cooked, 100 g', calories: 165 },
  { name: 'Whole milk, 1 cup', calories: 150 },
  { name: 'Plain yogurt, 1 cup', calories: 150 },
  { name: 'Almonds, 30 g', calories: 175 },
  { name: 'Olive oil, 1 tablespoon', calories: 120 },
  { name: 'Sugar, 1 teaspoon', calories: 16 },
];

/** What was logged before, newest first and each name once, with its latest calories. */
export function recentFoods(entries: DayEntry[], limit = 5): Food[] {
  const seen = new Map<string, Food>();
  const foods = entries
    .filter((e) => e.kind === 'food' && !e.deleted)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  for (const { title, amount } of foods) {
    const key = title.toLowerCase();
    if (!seen.has(key)) seen.set(key, { name: title, calories: amount });
    if (seen.size === limit) break;
  }
  return [...seen.values()];
}

export interface ScheduleItem {
  key: string;
  source: 'plan' | 'event' | 'task';
  /** Id of the plan entry, event or task. */
  id: string;
  /** The task behind it, for tasks and for plan items made from one. */
  taskId?: string;
  title: string;
  start: string;
  end: string;
  done: boolean;
}

/** The hours an event takes on one of its days. Empty for a whole day. */
function hoursOn(date: string, event: CalendarEvent): { start: string; end: string } {
  const start = clockTime(event.startTime);
  const end = clockTime(event.endTime);
  const lastDay = event.endDate ?? event.date;
  if (!start || (date > event.date && (date < lastDay || end === '00:00'))) return { start: '', end: '' };
  if (date > event.date) return { start: '00:00', end };
  return { start, end: date < lastDay || (end && end < start) ? '24:00' : end };
}

/** The day in clock order: plan items, calendar events and tasks due. Untimed ones come last. */
export function buildSchedule(date: string, entries: DayEntry[], events: CalendarEvent[], tasks: Task[]): ScheduleItem[] {
  const planned = entriesOf(entries, 'plan', date);
  const taskOf = new Map(tasks.map((t) => [t.id, t]));
  const placed = new Set(planned.map((e) => e.taskId));
  const items: ScheduleItem[] = [
    ...planned.map((e) => ({
      key: `plan-${e.id}`,
      source: 'plan' as const,
      id: e.id,
      taskId: e.taskId,
      // Renaming or finishing the task shows here too.
      title: taskOf.get(e.taskId ?? '')?.title ?? e.title,
      start: e.startTime ?? '',
      end: e.endTime ?? '',
      done: taskOf.has(e.taskId ?? '') ? taskOf.get(e.taskId!)!.status === TaskStatus.COMPLETED : e.done,
    })),
    ...events
      .filter((e) => e.date <= date && date <= (e.endDate ?? e.date))
      .map((e) => ({
        key: `event-${e.id}`,
        source: 'event' as const,
        id: e.id,
        title: e.title,
        ...hoursOn(date, e),
        done: false,
      })),
    ...tasks
      .filter((t) => toLocalDateKey(t.dueDate) === date && !placed.has(t.id))
      .map((t) => ({
        key: `task-${t.id}`,
        source: 'task' as const,
        id: t.id,
        taskId: t.id,
        title: t.title,
        start: '',
        end: '',
        done: t.status === TaskStatus.COMPLETED,
      })),
  ];
  const order = (item: ScheduleItem) => item.start || '24:00';
  return items.sort((a, b) => order(a).localeCompare(order(b)));
}

/** The item going on at this time, if any. */
export const isNow = (item: ScheduleItem, time: string): boolean =>
  Boolean(item.start && item.end && item.start <= time && time < item.end);

/** The latest day in the week before `date` that has a plan to copy. */
export function lastPlannedDay(entries: DayEntry[], date: string): string | null {
  const weekAgo = format(subDays(parseISO(date), 7), 'yyyy-MM-dd');
  return entries
    .filter((e) => e.kind === 'plan' && !e.taskId && !e.deleted && e.date < date && e.date >= weekAgo)
    .reduce<string | null>((latest, e) => (!latest || e.date > latest ? e.date : latest), null);
}
