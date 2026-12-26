import { beforeEach, expect, it } from 'vitest';
import { useAuthStore } from '../stores/authStore';
import { useHabitStore } from '../stores/habitStore';
import { useSettingsStore } from '../stores/settingsStore';
import type { ActivitySnapshot } from '../services/habitAutomation';
import { PomodoroCategory, type HabitAutomation, type PomodoroSession } from '../types';
import { applyHabitAutomations } from './useHabitAutomation';

const now = new Date(2026, 11, 22, 12);
const today = '2026-12-22';

const focus = (date: string, duration: number, category = PomodoroCategory.READING): PomodoroSession => ({
  id: `${date}-${duration}`,
  date,
  startTime: '',
  endTime: '',
  duration,
  category,
  notes: '',
  completed: true,
});
const activity = (patch: Partial<ActivitySnapshot> = {}): ActivitySnapshot => ({
  sessions: [],
  tasks: [],
  prayerLogs: [],
  journalEntries: [],
  dayEntries: [],
  github: null,
  codeforces: null,
  ...patch,
});
const useRule = (rule: Partial<HabitAutomation>) =>
  useSettingsStore.setState({
    habitAutomations: { h1: { source: 'focus_minutes', threshold: 30, since: '2026-12-01', ...rule } },
  });
const done = (date = today) => useHabitStore.getState().getHabitCompletionForDate('h1', date);

beforeEach(() => {
  localStorage.clear();
  useAuthStore.setState({ isGuest: true, user: null });
  useHabitStore.setState({
    habits: [{ id: 'h1', name: 'Read', icon: '', frequency: 'daily', dailyTarget: 1, color: '', createdAt: '', archived: false }],
    logs: [],
  });
});

it('completes the habit once the threshold is reached', async () => {
  useRule({});
  await applyHabitAutomations(activity({ sessions: [focus(today, 25)] }), now);
  expect(done()).toBe(false);
  await applyHabitAutomations(activity({ sessions: [focus(today, 25), focus(today, 5)] }), now);
  expect(done()).toBe(true);
});

it('leaves a habit alone after it was unticked by hand', async () => {
  useRule({});
  const data = activity({ sessions: [focus(today, 60)] });
  await applyHabitAutomations(data, now);
  await useHabitStore.getState().toggleHabitDay('h1', today);
  await applyHabitAutomations(data, now);
  expect(done()).toBe(false);
});

it('counts only the chosen category', async () => {
  useRule({ category: PomodoroCategory.PROGRAMMING });
  await applyHabitAutomations(activity({ sessions: [focus(today, 60)] }), now);
  expect(done()).toBe(false);
});

it('covers yesterday, but no day before the rule was made', async () => {
  const data = activity({ sessions: [focus('2026-12-21', 60)] });
  useRule({ since: today });
  await applyHabitAutomations(data, now);
  expect(done('2026-12-21')).toBe(false);
  useRule({ since: '2026-12-21' });
  await applyHabitAutomations(data, now);
  expect(done('2026-12-21')).toBe(true);
});

it('does not take the mood check-in for a journal entry', async () => {
  useRule({ source: 'journal_entry', threshold: 1 });
  const entry = (content: string) =>
    activity({ journalEntries: [{ id: 'j', date: today, content, tags: [], createdAt: '', updatedAt: '' }] });
  await applyHabitAutomations(entry('Daily check-in: feeling great.'), now);
  expect(done()).toBe(false);
  await applyHabitAutomations(entry('Long day, good progress.'), now);
  expect(done()).toBe(true);
});

it('completes a water habit from the glasses logged in My Day', async () => {
  useRule({ source: 'water_glasses', threshold: 8 });
  const drank = (amount: number) =>
    activity({ dayEntries: [{ id: 'w', kind: 'water', date: today, amount, title: '', done: false, createdAt: '', updatedAt: '' }] });
  await applyHabitAutomations(drank(1750), now);
  expect(done()).toBe(false);
  await applyHabitAutomations(drank(2000), now);
  expect(done()).toBe(true);
});
