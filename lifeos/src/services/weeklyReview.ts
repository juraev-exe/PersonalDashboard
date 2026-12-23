// ============================================
// LifeOS — Weekly Review: one week in numbers, and what to carry forward
// ============================================

import { addDays, format, parseISO, startOfISOWeek, subWeeks } from 'date-fns';
import {
  TaskStatus,
  type Habit,
  type HabitLog,
  type JournalEntry,
  type Note,
  type PomodoroSession,
  type PrayerLog,
  type Task,
} from '../types';
import { toLocalDateKey } from '../utils/activityDates';

const toKey = (date: Date) => format(date, 'yyyy-MM-dd');

export const shiftDays = (day: string, amount: number) => toKey(addDays(parseISO(day), amount));

export interface Week {
  /** Monday. */
  start: string;
  /** Sunday. */
  end: string;
  /** The days that have happened so far, so a week in progress is not marked down for its future. */
  days: string[];
  isCurrent: boolean;
}

export function getWeek(start: string, today: string): Week {
  const all = Array.from({ length: 7 }, (_, i) => shiftDays(start, i));
  return {
    start,
    end: all[6],
    days: all.filter((day) => day <= today),
    isCurrent: all.includes(today),
  };
}

/** From Friday on, this week is ready to review. Before that, last week is. */
export function defaultWeekStart(today: string): string {
  const date = parseISO(today);
  const monday = startOfISOWeek(date);
  const weekday = (date.getDay() + 6) % 7;
  return toKey(weekday >= 4 ? monday : subWeeks(monday, 1));
}

export interface WeekData {
  sessions: PomodoroSession[];
  tasks: Task[];
  habits: Habit[];
  habitLogs: HabitLog[];
  prayerLogs: PrayerLog[];
  journalEntries: JournalEntry[];
}

export interface WeekSummary {
  focusMinutes: number;
  completedTasks: Task[];
  /** Percent of possible habit check-ins done, or null when there were none to do. */
  habitRate: number | null;
  prayers: number;
  journalDays: number;
}

function habitRate(days: string[], habits: Habit[], logs: HabitLog[]): number | null {
  let done = 0;
  let possible = 0;
  for (const habit of habits) {
    if (habit.archived) continue;
    const created = toLocalDateKey(habit.createdAt) ?? '';
    const eligible = days.filter((day) => day >= created);
    if (eligible.length === 0) continue;
    const doneDays = eligible.filter((day) =>
      logs.some((l) => l.habitId === habit.id && l.date === day && l.completed)
    ).length;
    possible += habit.frequency === 'weekly' ? 1 : eligible.length;
    done += habit.frequency === 'weekly' ? Math.min(1, doneDays) : doneDays;
  }
  return possible === 0 ? null : Math.round((done / possible) * 100);
}

export function summarizeWeek({ days }: Pick<Week, 'days'>, data: WeekData): WeekSummary {
  const inWeek = new Set(days);
  return {
    focusMinutes: data.sessions.filter((s) => inWeek.has(s.date)).reduce((sum, s) => sum + s.duration, 0),
    completedTasks: data.tasks.filter(
      (t) => t.status === TaskStatus.COMPLETED && inWeek.has(toLocalDateKey(t.completedAt) ?? '')
    ),
    habitRate: habitRate(days, data.habits, data.habitLogs),
    prayers: data.prayerLogs.filter((l) => l.completed && inWeek.has(l.date)).length,
    journalDays: data.journalEntries.filter((e) => inWeek.has(e.date)).length,
  };
}

/** Still open and due by the end of the week, oldest first. */
export function unfinishedTasks(tasks: Task[], week: Week): Task[] {
  return tasks
    .filter((t) => t.status !== TaskStatus.COMPLETED && t.dueDate && t.dueDate <= week.end)
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!));
}

// --- Reflections, saved as an ordinary note so they sync, search and export like one ---

export interface Review {
  wins: string;
  blockers: string;
  next: string;
}

export const REVIEW_PROMPTS: { key: keyof Review; heading: string }[] = [
  { key: 'wins', heading: 'What went well' },
  { key: 'blockers', heading: 'What got in the way' },
  { key: 'next', heading: 'Focus for next week' },
];

export function formatReview(review: Review): string {
  return REVIEW_PROMPTS.map(({ key, heading }) => `## ${heading}\n${review[key].trim()}`.trim()).join('\n\n');
}

/** Text under a heading we do not know stays with the section above it, so nothing is lost. */
export function parseReview(content: string): Review {
  const lines: Record<keyof Review, string[]> = { wins: [], blockers: [], next: [] };
  let section: keyof Review = 'wins';
  for (const line of content.split('\n')) {
    const prompt = REVIEW_PROMPTS.find((p) => line.trim() === `## ${p.heading}`);
    if (prompt) section = prompt.key;
    else lines[section].push(line);
  }
  const text = (key: keyof Review) => lines[key].join('\n').trim();
  return { wins: text('wins'), blockers: text('blockers'), next: text('next') };
}

const REVIEW_TAG = 'weekly-review';

/** The second tag is what ties a note to its week. */
export const reviewTags = (weekStart: string) => [REVIEW_TAG, format(parseISO(weekStart), "RRRR-'W'II")];

export function findReviewNote(notes: Note[], weekStart: string): Note | undefined {
  const tags = reviewTags(weekStart);
  return notes.find((note) => tags.every((tag) => note.tags.includes(tag)));
}
