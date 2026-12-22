// ============================================
// LifeOS — Finds and removes the invented data older versions added
// ============================================
// Until this version, the first launch filled the app with made-up tasks,
// focus sessions, prayers and habit logs. New installs no longer get any of it.

import { differenceInCalendarDays, parseISO } from 'date-fns';
import type { CalendarEvent, Habit, HabitLog, Note, PomodoroSession, PrayerLog, Project, Task } from '../types';
import { getAll, getValue, setAll, setValue } from './storage';

const BACKUP_KEY = 'sample_data_backup';
/** Points the old first launch gave for nothing. */
const SAMPLE_XP = 450;
/** The old first launch invented prayers and habits for this many days, ending that day. */
const INVENTED_LOG_DAYS = 14;

const TASKS: Record<string, string> = {
  'Complete React Router setup': 'Set up all routes for LifeOS dashboard',
  'Study Nmap fundamentals': 'Learn Nmap scanning techniques and flags',
  'IELTS Writing Task 2 practice': 'Write an essay on technology and education',
  'Submit university assignment': 'Data structures assignment #3',
  'Review Python OOP concepts': 'Go through class inheritance and polymorphism',
  'Set up home lab network': 'Configure VirtualBox network for pentesting lab',
  'Read 30 pages of "Clean Code"': 'Chapter 4-5 on comments and formatting',
  'Plan weekly meal prep': 'Prepare healthy meals for the week',
};
const EVENTS: Record<string, string> = {
  'Data Structures Exam': 'Final exam for DSA course',
  'Study Group Meeting': 'Weekly study group for cybersecurity',
  'Project Deadline: Portfolio': 'Submit portfolio website v2',
  'IELTS Mock Test': 'Full practice test at home',
  'Python Study Plan': 'Advanced Python topics - decorators, generators',
};
/** Description and progress: a project whose progress moved is in use, so it stays. */
const PROJECTS: Record<string, [string, number]> = {
  'LifeOS Dashboard': ['Personal productivity dashboard with study tracking, pomodoro, habits, and analytics', 35],
  'Vulnerability Scanner': ['Custom network vulnerability scanner built with Python', 60],
  'Portfolio Website': ['Personal portfolio with blog and project showcase', 90],
  'CLI Task Manager': ['Command-line task manager with Rust', 100],
};
/** Opening line and exact length: an edited note stays. */
const NOTES: Record<string, [string, number]> = {
  'Nmap Cheatsheet': ['# Nmap Commands', 326],
  'React Design Patterns': ['# React Patterns', 189],
  'IELTS Writing Tips': ['# Writing Task 2 Tips', 324],
};

interface SampleData {
  tasks: Task[];
  projects: Project[];
  notes: Note[];
  calendar_events: CalendarEvent[];
  pomodoro_sessions: PomodoroSession[];
  prayer_logs: PrayerLog[];
  habit_logs: HabitLog[];
}
type Collection = keyof SampleData;
interface Backup {
  items: SampleData;
  xp: number;
}

/**
 * The sample entry for a title, if there is one. An ordinary item must never
 * match just because both its description and the lookup are undefined.
 */
function sampleFor<T>(samples: Record<string, T>, title: string): T | undefined {
  return Object.hasOwn(samples, title) ? samples[title] : undefined;
}

/** Whether an item has both the title and the description of a sample. */
function isSample(samples: Record<string, string>, item: { title: string; description?: string }): boolean {
  const description = sampleFor(samples, item.title);
  return description !== undefined && description === item.description;
}

function isInventedProject(p: Project): boolean {
  const [description, progress] = sampleFor(PROJECTS, p.title) ?? [];
  return description !== undefined && description === p.description && progress === p.progress;
}

/** Invented sessions start exactly on the hour, to the millisecond, with no notes. */
function isInventedSession(s: PomodoroSession): boolean {
  const start = new Date(s.startTime);
  return (
    !s.notes &&
    start.getMinutes() === 0 &&
    start.getSeconds() === 0 &&
    start.getMilliseconds() === 0 &&
    new Date(s.endTime).getTime() - start.getTime() === s.duration * 60_000
  );
}

function isInventedNote(n: Note): boolean {
  const [opening, length] = sampleFor(NOTES, n.title) ?? [];
  return opening !== undefined && n.content.startsWith(opening) && n.content.length === length;
}

export function findSampleData(): SampleData {
  const pomodoro_sessions = getAll<PomodoroSession>('pomodoro_sessions').filter(isInventedSession);

  // Prayer and habit logs carry no mark of their own. The newest invented
  // session dates the first launch, and nothing before that day can be real.
  const firstLaunch = pomodoro_sessions.map((s) => s.date).sort().at(-1);
  const isInventedDay = (date: string) => {
    if (!firstLaunch) return false;
    const age = differenceInCalendarDays(parseISO(firstLaunch), parseISO(date));
    return age >= 0 && age < INVENTED_LOG_DAYS;
  };
  const originalHabits = new Set(
    getAll<Habit>('habits')
      .filter((h) => firstLaunch && differenceInCalendarDays(new Date(h.createdAt), parseISO(firstLaunch)) <= 0)
      .map((h) => h.id)
  );

  return {
    tasks: getAll<Task>('tasks').filter((t) => isSample(TASKS, t) && !t.notionId && !t.todoId),
    projects: getAll<Project>('projects').filter(isInventedProject),
    notes: getAll<Note>('notes').filter(isInventedNote),
    calendar_events: getAll<CalendarEvent>('calendar_events').filter((e) => isSample(EVENTS, e)),
    pomodoro_sessions,
    // Prayers ticked by hand always record a time. Invented ones never do.
    prayer_logs: getAll<PrayerLog>('prayer_logs').filter((l) => !l.time && isInventedDay(l.date)),
    habit_logs: getAll<HabitLog>('habit_logs').filter(
      (l) => originalHabits.has(l.habitId) && isInventedDay(l.date)
    ),
  };
}

export function countSampleData(data: SampleData): number {
  return Object.values(data).reduce((sum, items) => sum + items.length, 0);
}

/** Removes what findSampleData reports, keeping a copy so it can be undone. */
export function removeSampleData(): void {
  const items = findSampleData();
  const currentXp = getValue<number>('xp', 0);
  const xp = items.pomodoro_sessions.length > 0 ? Math.min(currentXp, SAMPLE_XP) : 0;
  // The copy is written first, so a failure part-way never loses anything.
  setValue<Backup>(BACKUP_KEY, { items, xp });

  for (const collection of Object.keys(items) as Collection[]) {
    const gone = new Set(items[collection].map((i) => i.id));
    if (gone.size > 0) {
      setAll(collection, getAll<{ id: string }>(collection).filter((i) => !gone.has(i.id)));
    }
  }
  if (xp > 0) setValue('xp', currentXp - xp);
}

export function hasSampleBackup(): boolean {
  return getValue<Backup | null>(BACKUP_KEY, null) !== null;
}

export function restoreSampleData(): void {
  const backup = getValue<Backup | null>(BACKUP_KEY, null);
  if (!backup) return;
  for (const collection of Object.keys(backup.items) as Collection[]) {
    const current = getAll<{ id: string }>(collection);
    const have = new Set(current.map((i) => i.id));
    setAll(collection, [...current, ...backup.items[collection].filter((i) => !have.has(i.id))]);
  }
  if (backup.xp > 0) setValue('xp', getValue<number>('xp', 0) + backup.xp);
  setValue(BACKUP_KEY, null);
}
