// ============================================
// LifeOS — Habits that complete themselves from real activity
// ============================================

import type {
  DayEntry,
  HabitAutomation,
  HabitAutoSource,
  JournalEntry,
  PomodoroSession,
  PrayerLog,
  Task,
} from '../types';
import type { CodeforcesActivityData, GitHubActivityData } from './developerActivity';
import { toLocalDateKey } from '../utils/activityDates';
import { GLASS_ML, sumOf } from './dayLog';

export const AUTO_SOURCES: {
  id: HabitAutoSource;
  label: string;
  /** What the threshold counts. Null when one entry is all there is. */
  unit: string | null;
  defaultThreshold: number;
}[] = [
  { id: 'focus_minutes', label: 'Focus time', unit: 'minutes focused', defaultThreshold: 25 },
  { id: 'tasks_completed', label: 'Tasks completed', unit: 'tasks done', defaultThreshold: 3 },
  { id: 'prayers_completed', label: 'Prayers completed', unit: 'prayers', defaultThreshold: 5 },
  { id: 'journal_entry', label: 'Journal entry written', unit: null, defaultThreshold: 1 },
  { id: 'water_glasses', label: 'Water', unit: 'glasses of water', defaultThreshold: 8 },
  { id: 'exercise_minutes', label: 'Exercise', unit: 'minutes of exercise', defaultThreshold: 30 },
  { id: 'sleep_hours', label: 'Sleep', unit: 'hours of sleep', defaultThreshold: 8 },
  { id: 'github_contributions', label: 'GitHub contributions', unit: 'contributions', defaultThreshold: 1 },
  { id: 'codeforces_solved', label: 'Codeforces problems solved', unit: 'problems solved', defaultThreshold: 1 },
];

export interface ActivitySnapshot {
  sessions: PomodoroSession[];
  tasks: Task[];
  prayerLogs: PrayerLog[];
  journalEntries: JournalEntry[];
  dayEntries: DayEntry[];
  github: GitHubActivityData | null;
  codeforces: CodeforcesActivityData | null;
}

/** The dashboard mood check-in writes this line itself, so it is not the user journaling. */
export const isAutoJournalText = (content: string) => /^Daily check-in: feeling \w+\.$/.test(content.trim());

/** How much of the rule's activity happened on a day. */
export function measureActivity(rule: HabitAutomation, date: string, data: ActivitySnapshot): number {
  switch (rule.source) {
    case 'focus_minutes':
      return data.sessions
        .filter((s) => s.date === date && (!rule.category || s.category === rule.category))
        .reduce((sum, s) => sum + s.duration, 0);
    case 'tasks_completed':
      return data.tasks.filter((t) => t.status === 'completed' && toLocalDateKey(t.completedAt) === date)
        .length;
    case 'prayers_completed':
      return new Set(data.prayerLogs.filter((l) => l.date === date && l.completed).map((l) => l.prayer))
        .size;
    case 'journal_entry':
      return data.journalEntries.filter(
        (e) => e.date === date && e.content.trim() && !isAutoJournalText(e.content)
      ).length;
    case 'water_glasses':
      return sumOf(data.dayEntries, 'water', date) / GLASS_ML;
    case 'exercise_minutes':
      return sumOf(data.dayEntries, 'exercise', date);
    case 'sleep_hours':
      return sumOf(data.dayEntries, 'sleep', date) / 60;
    case 'github_contributions':
      return data.github?.days.find((d) => d.date === date)?.count ?? 0;
    case 'codeforces_solved':
      return data.codeforces?.solvedByDay?.[date] ?? 0;
  }
}

export function isRuleMet(rule: HabitAutomation, date: string, data: ActivitySnapshot): boolean {
  return date >= rule.since && measureActivity(rule, date, data) >= Math.max(1, rule.threshold);
}

/** Short description for a habit card, e.g. "60 minutes focused (Reading)". */
export function describeRule(rule: HabitAutomation): string {
  const source = AUTO_SOURCES.find((s) => s.id === rule.source);
  if (!source) return '';
  if (!source.unit) return source.label.toLowerCase();
  return `${rule.threshold} ${source.unit}${rule.category ? ` (${rule.category})` : ''}`;
}
