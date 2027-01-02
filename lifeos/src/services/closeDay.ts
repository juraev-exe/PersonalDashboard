// ============================================
// LifeOS — Closing the day: what it came to, and what to be grateful for
// ============================================

import { TaskStatus, type DayEntry, type Habit, type HabitLog, type PomodoroSession, type Task } from '../types';
import type { Transaction } from '../stores/financeStore';
import { toLocalDateKey } from '../utils/activityDates';
import { formatMinutes, GLASS_ML, sumOf, type ScheduleItem } from './dayLog';
import { isAutoJournalText } from './habitAutomation';
import { money } from './money';

export interface DayStat {
  label: string;
  value: string;
}

export interface DayData {
  date: string;
  tasks: Task[];
  items: ScheduleItem[];
  habits: Habit[];
  habitLogs: HabitLog[];
  sessions: PomodoroSession[];
  entries: DayEntry[];
  transactions: Transaction[];
}

/** Only what happened. A line of zeros is not a nice thing to read in the evening. */
export function dayStats({ date, tasks, items, habits, habitLogs, sessions, entries, transactions }: DayData): DayStat[] {
  const active = habits.filter((h) => !h.archived);
  const kept = active.filter((h) => habitLogs.some((l) => l.habitId === h.id && l.date === date && l.completed)).length;
  const finished = tasks.filter((t) => t.status === TaskStatus.COMPLETED && toLocalDateKey(t.completedAt) === date).length;
  const blocks = items.filter((i) => i.source === 'plan' && i.start);
  const focus = sessions.filter((s) => s.date === date).reduce((sum, s) => sum + s.duration, 0);
  const glasses = Math.round(sumOf(entries, 'water', date) / GLASS_ML);
  const steps = sumOf(entries, 'steps', date);
  const pages = sumOf(entries, 'reading', date);
  const spent = transactions.filter((t) => t.type === 'expense' && t.date === date).reduce((sum, t) => sum + t.amount, 0);
  const stats: [string, number, string][] = [
    ['Tasks done', finished, String(finished)],
    ['Habits kept', kept, `${kept} of ${active.length}`],
    ['Plan followed', blocks.filter((b) => b.done).length, `${blocks.filter((b) => b.done).length} of ${blocks.length}`],
    ['Focused', focus, formatMinutes(Math.round(focus))],
    ['Water', glasses, `${glasses} ${glasses === 1 ? 'glass' : 'glasses'}`],
    ['Steps', steps, steps.toLocaleString()],
    ['Read', pages, `${pages} ${pages === 1 ? 'page' : 'pages'}`],
    ['Spent', spent, money(spent)],
  ];
  return stats.filter(([, amount]) => amount > 0).map(([label, , value]) => ({ label, value }));
}

const HEADING = 'Grateful for:';
const BLOCK = /(?:^|\n+)Grateful for:((?:\n- [^\n]*)+)/;

/** The lines saved earlier, so closing the day twice does not lose them. */
export const gratitudeIn = (content: string): string[] =>
  (BLOCK.exec(content)?.[1] ?? '').split('\n- ').map((l) => l.trim()).filter(Boolean);

/** The journal text with these lines in it, in place of any saved earlier. Everything else stays as written. */
export function withGratitude(content: string, lines: string[]): string {
  const rest = content.replace(BLOCK, '').trimEnd();
  const kept = lines.map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (kept.length === 0) return rest;
  const block = `${HEADING}\n${kept.map((l) => `- ${l}`).join('\n')}`;
  return rest && !isAutoJournalText(rest) ? `${rest}\n\n${block}` : block;
}
