import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useDetoxStore } from './detoxStore';

const log = (date: string, occurred: boolean) => ({ id: date, habitId: 'h1', date, occurred });
const setUp = (createdAt: string, badHabitLogs: ReturnType<typeof log>[] = []) =>
  useDetoxStore.setState({ badHabits: [{ id: 'h1', name: 'Scrolling', color: '#000', createdAt }], badHabitLogs });
const streak = () => useDetoxStore.getState().getCleanStreak('h1');

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 27, 12));
});
afterEach(() => vi.useRealTimers());

it('starts a new habit at one clean day', () => {
  setUp(new Date(2026, 11, 27, 9).toISOString());
  expect(streak()).toBe(1);
});

it('counts days without a log as clean since the habit was added', () => {
  setUp(new Date(2026, 11, 20, 9).toISOString());
  expect(streak()).toBe(8);
});

it('starts again after a slip', () => {
  setUp(new Date(2026, 11, 1, 9).toISOString(), [log('2026-12-24', true)]);
  expect(streak()).toBe(3);
  setUp(new Date(2026, 11, 1, 9).toISOString(), [log('2026-12-27', true)]);
  expect(streak()).toBe(0);
});

it('begins at an earlier day that was logged', () => {
  setUp(new Date(2026, 11, 27, 9).toISOString(), [log('2026-12-25', false)]);
  expect(streak()).toBe(3);
});
