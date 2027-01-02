// ============================================
// LifeOS — Type Definitions
// ============================================

import type { Accent, AppFont, Paper } from '../services/look';
import type { Currency } from '../services/money';

// --- Enums ---

export enum TaskStatus {
  TODO = 'todo',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
}

export enum TaskPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  URGENT = 'urgent',
}

export enum TaskCategory {
  STUDY = 'Study',
  UNIVERSITY = 'University',
  CYBERSECURITY = 'Cybersecurity',
  PROGRAMMING = 'Programming',
  BUSINESS = 'Business',
  PERSONAL = 'Personal',
}

export enum ProjectStatus {
  PLANNING = 'planning',
  ACTIVE = 'active',
  COMPLETED = 'completed',
  ARCHIVED = 'archived',
}

export enum PomodoroCategory {
  CYBERSECURITY = 'Cybersecurity',
  PROGRAMMING = 'Programming',
  UNIVERSITY = 'University',
  IELTS = 'IELTS',
  READING = 'Reading',
  RESEARCH = 'Research',
  PERSONAL = 'Personal',
}

export enum PrayerName {
  FAJR = 'Fajr',
  DHUHR = 'Dhuhr',
  ASR = 'Asr',
  MAGHRIB = 'Maghrib',
  ISHA = 'Isha',
}

export enum TimerMode {
  FOCUS = 'focus',
  SHORT_BREAK = 'short_break',
  LONG_BREAK = 'long_break',
}

// --- Core Interfaces ---

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  level: number;
  xp: number;
  totalXp: number;
  createdAt: string;
  /** Subscription plan: 'free' | 'pro' */
  plan?: 'free' | 'pro';
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  planExpiresAt?: string;
}

export interface PomodoroSession {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  duration: number; // in minutes
  category: PomodoroCategory;
  notes: string;
  completed: boolean;
}

export interface PomodoroPreset {
  label: string;
  focusMinutes: number;
  breakMinutes: number;
  longBreakMinutes: number;
  sessionsBeforeLongBreak: number;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: TaskCategory;
  dueDate?: string;
  recurring: boolean;
  recurringPattern?: 'daily' | 'weekly' | 'monthly';
  createdAt: string;
  completedAt?: string;
  /** Source page id when this task was imported from Notion. */
  notionId?: string;
  /** Source task id when this task was imported from Microsoft To Do. */
  todoId?: string;
  /** Source list id in Microsoft To Do. */
  todoListId?: string;
}

export interface Habit {
  id: string;
  name: string;
  icon: string;
  frequency: 'daily' | 'weekly';
  dailyTarget: number;
  color: string;
  createdAt: string;
  archived: boolean;
  /** Source page id when this habit was imported from Notion. */
  notionId?: string;
}

export interface HabitLog {
  id: string;
  habitId: string;
  date: string;
  completed: boolean;
  value: number;
}

export interface PrayerLog {
  id: string;
  date: string;
  prayer: PrayerName;
  completed: boolean;
  time?: string;
}

export type DayEntryKind = 'water' | 'food' | 'sleep' | 'exercise' | 'steps' | 'reading' | 'plan';

/** One thing logged or planned on a day in My Day. */
export interface DayEntry {
  id: string;
  kind: DayEntryKind;
  date: string; // YYYY-MM-DD
  /** Millilitres of water, kilocalories of food, minutes of sleep or exercise, steps, pages read. 0 for a plan item. */
  amount: number;
  title: string;
  /** 'HH:mm' */
  startTime?: string;
  endTime?: string;
  /** The task this plan item gives a time to. */
  taskId?: string;
  done: boolean;
  createdAt: string;
  updatedAt: string;
  /** Kept as a marker, so other devices learn about the removal. */
  deleted?: boolean;
  /** This version is in the account. Only used on this device. */
  synced?: boolean;
}

export interface DayGoals {
  waterMl: number;
  calories: number;
  sleepMinutes: number;
  exerciseMinutes: number;
  steps: number;
}

/** The book on the home page. Every page logged since it was added counts towards it. */
export interface CurrentBook {
  title: string;
  totalPages: number;
  /** Where the reader was when the book was added. */
  startPage: number;
  /** When it was added. Its title can change, so that does not tell which pages are its own. */
  since: string;
}

export type UpkeepKind = 'bill' | 'birthday' | 'chore' | 'plant';

/** Something that comes back: a bill, a birthday, a chore, a plant to water. */
export interface UpkeepItem {
  id: string;
  title: string;
  kind: UpkeepKind;
  /** The next day it is due, YYYY-MM-DD. */
  nextDate: string;
  /** First due day. Later ones are counted from here, so the 31st stays the 31st. */
  anchorDate: string;
  every: { count: number; unit: 'day' | 'month' | 'year' } | null;
  /** What a bill costs. */
  amount?: number;
  createdAt: string;
  updatedAt: string;
}

/** Where the user is, for weather and prayer times. */
export interface UserLocation {
  name: string;
  latitude: number;
  longitude: number;
}

export type PrayerMethod =
  | 'MuslimWorldLeague'
  | 'Egyptian'
  | 'Karachi'
  | 'UmmAlQura'
  | 'Dubai'
  | 'MoonsightingCommittee'
  | 'NorthAmerica'
  | 'Kuwait'
  | 'Qatar'
  | 'Singapore'
  | 'Tehran'
  | 'Turkey';

/** Real activity that can complete a habit by itself. */
export type HabitAutoSource =
  | 'focus_minutes'
  | 'tasks_completed'
  | 'prayers_completed'
  | 'journal_entry'
  | 'water_glasses'
  | 'exercise_minutes'
  | 'sleep_hours'
  | 'github_contributions'
  | 'codeforces_solved';

export interface HabitAutomation {
  source: HabitAutoSource;
  threshold: number;
  /** Count only focus sessions in this category. */
  category?: PomodoroCategory;
  /** First day the rule applies (YYYY-MM-DD), so older days are left alone. */
  since: string;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  progress: number; // 0-100
  deadline?: string;
  status: ProjectStatus;
  technologies: string[];
  githubUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  tags: string[];
  pinned: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface JournalEntry {
  id: string;
  date: string; // ISO date string (YYYY-MM-DD)
  content: string;
  mood?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  targetValue: number;
  currentValue: number;
  unit: string;
  deadline?: string;
  category: string;
  status: 'active' | 'completed' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  date: string;
  /** Last day of an event that covers several, from Google only. */
  endDate?: string;
  startTime?: string;
  endTime?: string;
  type: 'task' | 'exam' | 'deadline' | 'event' | 'study_plan';
  color: string;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  xpReward: number;
  condition: string;
  unlockedAt?: string;
}

export interface UserStatistics {
  totalFocusHours: number;
  totalPomodoros: number;
  totalTasksCompleted: number;
  totalHabitsCompleted: number;
  totalPrayersCompleted: number;
  longestStreak: number;
  currentStreak: number;
  mostProductiveDay: string;
  mostProductiveCategory: string;
}

export interface DayActivity {
  date: string;
  focusMinutes: number;
  tasksCompleted: number;
  habitsCompleted: number;
  prayersCompleted: number;
  pomodoroSessions: number;
  productivityScore: number;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  /** The dark theme on a black background. */
  blackDark?: boolean;
  /** The app's own colour. */
  accent?: Accent;
  paper?: Paper;
  font?: AppFont;
  /** How see-through the phone's bottom bar is, 0 to 100. */
  barClear?: number;
  currency?: Currency;
  hideCents?: boolean;
  /** First day in the calendars: 0 is Sunday, 1 is Monday. */
  firstDay?: 0 | 1;
  pomodoroPreset: PomodoroPreset;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  /** The side menu shows names next to its icons. */
  menuLabels?: boolean;
  /** Pages in the phone's bottom bar. */
  barTabs?: string[];
  /** The bottom bar shows icons without their names. */
  barIconsOnly?: boolean;
  /** Short vibrations on phones. On unless it is false. */
  vibration?: boolean;
  /** Hides the assistant beside the home page. */
  homePanelHidden?: boolean;
  githubUsername?: string;
  githubToken?: string;
  codeforcesHandle?: string;
  wakatimeApiKey?: string;
  notionApiKey?: string;
  googleCalendarToken?: string;
  googleUserEmail?: string;
  notionDatabaseId?: string;
  notionParentType?: 'database' | 'page';
  /** Notion database synced into the Tasks page. */
  notionTasksDatabaseId?: string;
  /** Notion database synced into the Habits page. */
  notionHabitsDatabaseId?: string;
  /** Microsoft Graph Access Token for Microsoft To Do. */
  microsoftAccessToken?: string;
  /** Default Microsoft To Do List ID to sync with. */
  microsoftTodoListId?: string;
  spotifyPlaylistUrl?: string;
  sidebarAutoHide?: boolean;
  location?: UserLocation;
  prayerMethod?: PrayerMethod;
  /** When Asr begins: shadow length 1x (standard) or 2x (hanafi). */
  asrMethod?: 'standard' | 'hanafi';
  prayerReminders?: boolean;
  /** One notification at 20:00 listing what is still open today. */
  eveningReview?: boolean;
  weeklyFocusGoalHours?: number;
  /** Daily targets in My Day. */
  dayGoals?: Partial<DayGoals>;
  /** What can be spent in a day. Null once turned off, so the other devices turn it off too. */
  dailyBudget?: number | null;
  currentBook?: CurrentBook | null;
  /** The name in the greeting. */
  displayName?: string;
  /** Auto-complete rules by habit id. */
  habitAutomations?: Record<string, HabitAutomation>;
  /** Supabase Project URL */
  supabaseUrl?: string;
  /** Supabase Public Anon Key */
  supabaseAnonKey?: string;
}

export interface Quote {
  text: string;
  author: string;
}
