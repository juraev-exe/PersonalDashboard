// ============================================
// LifeOS — Daily Brief: what matters right now, from data already in the app
// ============================================

import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { TaskStatus, type CalendarEvent, type Task } from '../types';
import { formatDuration, type PrayerSlot } from './prayerTimes';
import { resolveEventStart } from '../hooks/useReminders';
import { isDueBy } from '../utils/activityDates';

const PRIORITY_RANK: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

/** Overdue and due today first, then started tasks, then by priority and date. */
export function sortByUrgency(tasks: Task[], today: string): Task[] {
  const group = (t: Task) => {
    if (isDueBy(t.dueDate, today)) return 0;
    return t.status === TaskStatus.IN_PROGRESS ? 1 : 2;
  };
  return [...tasks].sort(
    (a, b) =>
      group(a) - group(b) ||
      PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
      (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999')
  );
}

/** "3 days overdue", "Due today", "Due tomorrow", "Due Fri", "Due 4 Jan", "No deadline". */
export function describeDue(dueDate: string | undefined, today: string): string {
  if (!dueDate) return 'No deadline';
  const date = parseISO(dueDate);
  const days = differenceInCalendarDays(date, parseISO(today));
  if (days < 0) return `${-days} ${days === -1 ? 'day' : 'days'} overdue`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `Due ${format(date, days < 7 ? 'EEE' : 'd MMM')}`;
}

export type BriefAction =
  | { kind: 'open'; label: string; path: string }
  | { kind: 'mark-prayer'; label: string; slot: PrayerSlot }
  | { kind: 'move-to-today'; label: string; taskIds: string[] }
  | { kind: 'start-focus'; label: string; task: Task };

export interface BriefItem {
  id: 'timer' | 'event' | 'prayer' | 'overdue' | 'task' | 'habits' | 'focus';
  title: string;
  detail: string;
  action: BriefAction;
}

export interface BriefInput {
  now: Date;
  today: string;
  tasks: Task[];
  events: CalendarEvent[];
  openHabits: string[];
  /** The prayer whose time it is, or null when it is already marked. */
  openPrayer: PrayerSlot | null;
  timer: { running: boolean; paused: boolean; isBreak: boolean; secondsLeft: number };
  focusMinutesToday: number;
  focusMinutesWeek: number;
  weeklyGoalHours: number;
}

const EVENT_SOON_MS = 60 * 60 * 1000;
const EVENING_HOUR = 18;

export function buildBrief(input: BriefInput): BriefItem[] {
  const { now, today, tasks, events, openHabits, openPrayer, timer } = input;
  const items: BriefItem[] = [];
  const timerActive = timer.running || timer.paused;

  if (timerActive) {
    items.push({
      id: 'timer',
      title: `${timer.isBreak ? 'Break' : 'Focus session'} ${timer.running ? 'running' : 'paused'}`,
      detail: `${formatDuration(timer.secondsLeft * 1000)} left`,
      action: { kind: 'open', label: 'Open timer', path: '/focus' },
    });
  }

  const nextEvent = events
    .map((event) => ({ event, start: resolveEventStart(event) }))
    .filter(({ start }) => start && start >= now && start.getTime() - now.getTime() <= EVENT_SOON_MS)
    .sort((a, b) => a.start!.getTime() - b.start!.getTime())[0];
  if (nextEvent) {
    items.push({
      id: 'event',
      title: nextEvent.event.title,
      detail: `Starts at ${format(nextEvent.start!, 'HH:mm')}, in ${formatDuration(
        nextEvent.start!.getTime() - now.getTime()
      )}`,
      action: { kind: 'open', label: 'Open calendar', path: '/calendar' },
    });
  }

  if (openPrayer) {
    items.push({
      id: 'prayer',
      title: `${openPrayer.prayer} is open`,
      detail: `Until ${format(openPrayer.end, 'HH:mm')}, ${formatDuration(
        openPrayer.end.getTime() - now.getTime()
      )} left`,
      action: { kind: 'mark-prayer', label: 'Mark done', slot: openPrayer },
    });
  }

  const open = tasks.filter((t) => t.status !== TaskStatus.COMPLETED);
  const overdue = open.filter((t) => t.dueDate && t.dueDate < today);
  if (overdue.length > 0) {
    items.push({
      id: 'overdue',
      title: overdue.length === 1 ? '1 overdue task' : `${overdue.length} overdue tasks`,
      detail: sortByUrgency(overdue, today)
        .slice(0, 2)
        .map((t) => t.title)
        .join(', '),
      action: { kind: 'move-to-today', label: 'Move to today', taskIds: overdue.map((t) => t.id) },
    });
  }

  const top = sortByUrgency(open.filter((t) => !t.dueDate || t.dueDate >= today), today)[0];
  if (top && !timerActive) {
    items.push({
      id: 'task',
      title: top.title,
      detail: `Next task. ${describeDue(top.dueDate, today)}, ${top.priority} priority`,
      action: { kind: 'start-focus', label: 'Start focus', task: top },
    });
  }

  if (openHabits.length > 0 && now.getHours() >= EVENING_HOUR) {
    items.push({
      id: 'habits',
      title: openHabits.length === 1 ? '1 habit left today' : `${openHabits.length} habits left today`,
      detail: openHabits.slice(0, 3).join(', '),
      action: { kind: 'open', label: 'Open habits', path: '/habits' },
    });
  }

  if (!timerActive && now.getHours() >= 12 && input.focusMinutesToday === 0 && input.weeklyGoalHours > 0) {
    items.push({
      id: 'focus',
      title: 'No focus time yet today',
      detail: `${(input.focusMinutesWeek / 60).toFixed(1)} of ${input.weeklyGoalHours} hours in the last 7 days`,
      action: { kind: 'open', label: 'Open timer', path: '/focus' },
    });
  }

  return items;
}
