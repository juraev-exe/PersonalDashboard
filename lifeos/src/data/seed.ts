// ============================================
// LifeOS — Seed Data & Constants
// ============================================

import type { Quote, Achievement, Habit, PomodoroPreset } from '../types';
import { v4 as uuid } from 'uuid';

// --- Motivational Quotes ---
export const quotes: Quote[] = [
  { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
  { text: "Success is not final, failure is not fatal: it is the courage to continue that counts.", author: "Winston Churchill" },
  { text: "The future belongs to those who believe in the beauty of their dreams.", author: "Eleanor Roosevelt" },
  { text: "It does not matter how slowly you go as long as you do not stop.", author: "Confucius" },
  { text: "Strive not to be a success, but rather to be of value.", author: "Albert Einstein" },
  { text: "The best time to plant a tree was 20 years ago. The second best time is now.", author: "Chinese Proverb" },
  { text: "Your limitation—it's only your imagination.", author: "Unknown" },
  { text: "Push yourself, because no one else is going to do it for you.", author: "Unknown" },
  { text: "Great things never come from comfort zones.", author: "Unknown" },
  { text: "Dream it. Wish it. Do it.", author: "Unknown" },
  { text: "Don't stop when you're tired. Stop when you're done.", author: "Unknown" },
  { text: "Wake up with determination. Go to bed with satisfaction.", author: "Unknown" },
  { text: "Do something today that your future self will thank you for.", author: "Sean Patrick Flanery" },
  { text: "Little things make big days.", author: "Unknown" },
  { text: "It's going to be hard, but hard does not mean impossible.", author: "Unknown" },
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "Focus on being productive instead of busy.", author: "Tim Ferriss" },
  { text: "You don't have to be great to start, but you have to start to be great.", author: "Zig Ziglar" },
  { text: "Action is the foundational key to all success.", author: "Pablo Picasso" },
  { text: "The harder you work for something, the greater you'll feel when you achieve it.", author: "Unknown" },
];

// --- Pomodoro Presets ---
export const pomodoroPresets: PomodoroPreset[] = [
  { label: '25/5', focusMinutes: 25, breakMinutes: 5, longBreakMinutes: 15, sessionsBeforeLongBreak: 4 },
  { label: '50/10', focusMinutes: 50, breakMinutes: 10, longBreakMinutes: 20, sessionsBeforeLongBreak: 4 },
  { label: '90/20', focusMinutes: 90, breakMinutes: 20, longBreakMinutes: 30, sessionsBeforeLongBreak: 2 },
];

// --- Achievement Definitions ---
export const achievementDefinitions: Achievement[] = [
  { id: 'first_pomodoro', title: 'First Focus', description: 'Complete your first Pomodoro session', icon: 'target', xpReward: 50, condition: 'pomodoros >= 1' },
  { id: 'ten_pomodoros', title: 'Getting Focused', description: 'Complete 10 Pomodoro sessions', icon: 'flame', xpReward: 100, condition: 'pomodoros >= 10' },
  { id: 'fifty_pomodoros', title: 'Focus Master', description: 'Complete 50 Pomodoro sessions', icon: 'zap', xpReward: 250, condition: 'pomodoros >= 50' },
  { id: 'hundred_pomodoros', title: 'Unstoppable', description: 'Complete 100 Pomodoro sessions', icon: 'award', xpReward: 500, condition: 'pomodoros >= 100' },
  { id: 'first_task', title: 'Task Starter', description: 'Complete your first task', icon: 'check-square', xpReward: 25, condition: 'tasks >= 1' },
  { id: 'ten_tasks', title: 'Productive', description: 'Complete 10 tasks', icon: 'list', xpReward: 100, condition: 'tasks >= 10' },
  { id: 'fifty_tasks', title: 'Task Machine', description: 'Complete 50 tasks', icon: 'trophy', xpReward: 250, condition: 'tasks >= 50' },
  { id: 'hundred_tasks', title: 'Centurion', description: 'Complete 100 tasks', icon: 'award', xpReward: 500, condition: 'tasks >= 100' },
  { id: 'streak_7', title: 'Week Warrior', description: 'Maintain a 7-day streak', icon: 'flame', xpReward: 150, condition: 'streak >= 7' },
  { id: 'streak_30', title: 'Monthly Champion', description: 'Maintain a 30-day streak', icon: 'award', xpReward: 500, condition: 'streak >= 30' },
  { id: 'streak_100', title: 'Legend', description: 'Maintain a 100-day streak', icon: 'star', xpReward: 1000, condition: 'streak >= 100' },
  { id: 'hundred_hours', title: 'Century Club', description: 'Accumulate 100 hours of focus time', icon: 'clock', xpReward: 500, condition: 'focusHours >= 100' },
  { id: 'all_prayers_day', title: 'Devoted', description: 'Complete all 5 prayers in a day', icon: 'moon', xpReward: 75, condition: 'dailyPrayers >= 5' },
  { id: 'all_habits_day', title: 'Disciplined', description: 'Complete all habits in a day', icon: 'activity', xpReward: 75, condition: 'dailyHabits >= all' },
];

// --- Starter Habits ---
/** Definitions only. History starts empty and is filled in by the user. */
export function createStarterHabits(): Habit[] {
  const createdAt = new Date().toISOString();
  const starter = (name: string, icon: string, color: string, dailyTarget = 1): Habit => ({
    id: uuid(),
    name,
    icon,
    frequency: 'daily',
    dailyTarget,
    color,
    createdAt,
    archived: false,
  });
  return [
    starter('Read', 'BookOpen', '#6366f1'),
    starter('Exercise', 'Activity', '#f43f5e'),
    starter('Water', 'GlassWater', '#06b6d4', 8),
    starter('Sleep 8h', 'Moon', '#8b5cf6'),
    starter('Study', 'Terminal', '#10b981'),
  ];
}
