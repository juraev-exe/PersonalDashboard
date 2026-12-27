import { beforeEach, expect, it } from 'vitest';
import { useCalendarStore } from '../stores/calendarStore';
import { usePomodoroStore } from '../stores/pomodoroStore';
import { usePrayerStore } from '../stores/prayerStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useTaskStore } from '../stores/taskStore';
import { PrayerName, TimerMode } from '../types';
import { planReminders } from './phoneReminders';

const now = new Date(2026, 11, 27, 12);
const event = (id: string, date: string, startTime: string) => ({ id, title: id, date, startTime }) as never;

beforeEach(() => {
  useSettingsStore.setState({ notificationsEnabled: true, prayerReminders: false, eveningReview: false });
  useCalendarStore.setState({ events: [], googleEvents: [] });
  usePrayerStore.setState({ logs: [] });
  usePomodoroStore.setState({ isRunning: false, endsAt: null });
});

it('plans events ten minutes early, for the next three days only', () => {
  useCalendarStore.setState({
    events: [event('past', '2026-12-27', '11:00'), event('today', '2026-12-27', '15:00'), event('later', '2026-12-31', '09:00')],
  });
  const plan = planReminders(now);
  expect(plan.map((r) => r.title)).toEqual(['today']);
  expect(plan[0].at).toEqual(new Date(2026, 11, 27, 14, 50));
});

it('leaves out prayers that are already done', () => {
  useSettingsStore.setState({ prayerReminders: true });
  const before = planReminders(now).length;
  expect(before).toBeGreaterThan(0);
  usePrayerStore.setState({ logs: [{ id: 'a', prayer: PrayerName.ISHA, date: '2026-12-28', completed: true }] as never });
  expect(planReminders(now)).toHaveLength(before - 1);
});

it('reminds in the evening only when something is open', () => {
  useSettingsStore.setState({ eveningReview: true });
  const open = planReminders(now).length;
  useTaskStore.setState({ tasks: [{ id: 't', title: 'Buy milk', dueDate: '2026-12-27', status: 'todo' }] as never });
  const plan = planReminders(now);
  expect(plan.length).toBeGreaterThan(open);
  expect(plan[0].at).toEqual(new Date(2026, 11, 27, 20));
});

it('tells when the timer ends', () => {
  const endsAt = now.getTime() + 25 * 60_000;
  usePomodoroStore.setState({ isRunning: true, endsAt, mode: TimerMode.FOCUS });
  expect(planReminders(now).map((r) => [r.title, r.at.getTime()])).toEqual([['Focus session complete', endsAt]]);
});

it('plans nothing when notifications are off', () => {
  useSettingsStore.setState({ notificationsEnabled: false });
  usePomodoroStore.setState({ isRunning: true, endsAt: now.getTime() + 60_000 });
  expect(planReminders(now)).toEqual([]);
});
