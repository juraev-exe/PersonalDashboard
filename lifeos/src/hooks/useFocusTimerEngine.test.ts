import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useAuthStore } from '../stores/authStore';
import { usePomodoroStore } from '../stores/pomodoroStore';
import { useSettingsStore } from '../stores/settingsStore';
import { TimerMode } from '../types';
import { completePhase } from './useFocusTimerEngine';

const timer = () => usePomodoroStore.getState();

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 22, 10) });
  localStorage.clear();
  useAuthStore.setState({ isGuest: true, user: null });
  useSettingsStore.setState({ soundEnabled: false, notificationsEnabled: false, autoStartBreaks: true });
  usePomodoroStore.setState({ sessions: [], sessionCount: 0 });
  timer().stopTimer();
});
afterEach(() => vi.useRealTimers());

it('takes the time left from the clock, however long the tab slept', () => {
  timer().startTimer(25 * 60);
  vi.setSystemTime(new Date(2026, 11, 22, 10, 20));
  timer().tick();
  expect(timer().timeRemaining).toBe(5 * 60);
});

it('does not run while paused', () => {
  timer().startTimer(25 * 60);
  vi.setSystemTime(new Date(2026, 11, 22, 10, 5));
  timer().pauseTimer();
  vi.setSystemTime(new Date(2026, 11, 22, 11));
  timer().resumeTimer();
  timer().tick();
  expect(timer().timeRemaining).toBe(20 * 60);
});

it('logs the session and starts the break', () => {
  timer().startTimer(25 * 60);
  vi.setSystemTime(new Date(2026, 11, 22, 10, 25));
  completePhase();
  expect(timer().sessions).toHaveLength(1);
  expect(timer().sessions[0]).toMatchObject({ date: '2026-12-22', duration: 25 });
  expect(timer()).toMatchObject({ mode: TimerMode.SHORT_BREAK, isRunning: true });
});

it('does not log a session another tab already logged', () => {
  timer().startTimer(25 * 60);
  const saved = JSON.parse(localStorage.getItem('lifeos_focus_timer')!);
  localStorage.setItem(
    'lifeos_focus_timer',
    JSON.stringify({ ...saved, isRunning: false, endsAt: null, mode: TimerMode.SHORT_BREAK })
  );
  vi.setSystemTime(new Date(2026, 11, 22, 10, 25));
  completePhase();
  expect(timer().sessions).toHaveLength(0);
  expect(timer().isRunning).toBe(false);
});

it('logs a session that ended while the app was closed, without starting the break', () => {
  timer().startTimer(25 * 60);
  vi.setSystemTime(new Date(2026, 11, 22, 14));
  completePhase();
  expect(timer().sessions[0].endTime).toBe(new Date(2026, 11, 22, 10, 25).toISOString());
  expect(timer().isRunning).toBe(false);
});
