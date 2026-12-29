import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addDays, format } from 'date-fns';
import { MemoryRouter } from 'react-router-dom';
import AskBar from './AskBar';
import DayTimeline from './DayTimeline';
import HomeHero from './HomeHero';
import StatCards from './StatCards';
import TodayCard from './TodayCard';
import UpkeepCard from './UpkeepCard';
import { moveToTomorrow } from '../../services/dayActions';
import { setTopThree, topThree } from '../../services/topThree';
import { useAuthStore } from '../../stores/authStore';
import { useCalendarStore } from '../../stores/calendarStore';
import { useDayStore } from '../../stores/dayStore';
import { useFinanceStore } from '../../stores/financeStore';
import { useJournalStore } from '../../stores/journalStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useTaskStore } from '../../stores/taskStore';
import { useToastStore } from '../../stores/toastStore';
import { useUpkeepStore } from '../../stores/upkeepStore';
import { TaskCategory, TaskPriority, TaskStatus, type Task } from '../../types';

// A fixed morning, so that there is always room left in the day.
const NOW = new Date(2026, 11, 28, 9, 0);
const today = '2026-12-28';
const tomorrow = format(addDays(NOW, 1), 'yyyy-MM-dd');
const task = (id: string, title: string): Task => ({
  id, title, description: '', status: TaskStatus.TODO, priority: TaskPriority.MEDIUM,
  category: TaskCategory.PERSONAL, recurring: false, createdAt: '', dueDate: today,
});
const show = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);
const plans = () => useDayStore.getState().entries.filter((e) => e.kind === 'plan' && !e.deleted);

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  localStorage.clear();
  useAuthStore.setState({ user: null, isGuest: true });
  useDayStore.setState({ entries: [], owner: 'day_entries_guest', syncFailed: false, saveFailed: false });
  useCalendarStore.setState({ events: [], googleEvents: [] });
  useTaskStore.setState({ tasks: [task('a', 'Write report 1h'), task('b', 'Call mum 15m')] });
  useFinanceStore.setState({ transactions: [] });
  useJournalStore.setState({ entries: [] });
  useSettingsStore.setState({ dayGoals: undefined, dailyBudget: undefined, currentBook: undefined });
  useUpkeepStore.setState({ items: [] });
  useToastStore.setState({ toast: null });
  return () => vi.useRealTimers();
});

describe('timeline', () => {
  it('plans the open tasks without overlap, and takes it back', async () => {
    const user = userEvent.setup();
    show(<DayTimeline />);
    await user.click(screen.getByRole('button', { name: 'Plan my day' }));
    const [first, second] = plans().sort((x, y) => x.startTime!.localeCompare(y.startTime!));
    expect(first.endTime! <= second.startTime!).toBe(true);
    expect(plans().map((p) => p.taskId).sort()).toEqual(['a', 'b']);
    act(() => useToastStore.getState().toast!.onUndo!());
    expect(plans()).toEqual([]);
  });

  it('moves a block with the arrow keys', async () => {
    useDayStore.getState().addEntries([{ kind: 'plan', date: today, title: 'Gym', amount: 0, startTime: '10:00', endTime: '11:00' }]);
    show(<DayTimeline />);
    fireEvent.keyDown(screen.getByRole('button', { name: /^Gym, 10:00/ }), { key: 'ArrowRight' });
    await waitFor(() => expect(plans()[0]).toMatchObject({ startTime: '10:15', endTime: '11:15' }));
  });

  it('refuses an end before the start', async () => {
    const user = userEvent.setup();
    useDayStore.getState().addEntries([{ kind: 'plan', date: today, title: 'Gym', amount: 0, startTime: '10:00', endTime: '11:00' }]);
    show(<DayTimeline />);
    await user.click(screen.getByRole('button', { name: /^Gym, 10:00/ }));
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '09:00' } });
    await user.click(screen.getByRole('button', { name: 'Save time' }));
    expect(screen.getByRole('alert')).toHaveTextContent('after the start');
    expect(plans()[0].endTime).toBe('11:00');
  });
});

it('answers a command, and adds anything else as a task', async () => {
  const user = userEvent.setup();
  show(<AskBar onCloseDay={() => {}} />);
  const box = screen.getByRole('textbox', { name: 'Add or ask anything' });
  await user.type(box, 'plan my day{Enter}');
  await waitFor(() => expect(plans()).toHaveLength(2));
  await user.type(box, 'Buy a new lamp{Enter}');
  await waitFor(() => expect(useTaskStore.getState().tasks.map((t) => t.title)).toContain('Buy a new lamp'));
});

it('allows three stars and no more', async () => {
  const user = userEvent.setup();
  useTaskStore.setState({ tasks: ['One', 'Two', 'Three', 'Four'].map((t) => task(t, t)) });
  show(<TodayCard />);
  for (const name of ['One', 'Two', 'Three', 'Four']) await user.click(screen.getByRole('button', { name: `Star ${name}` }));
  expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(3);
  expect(useToastStore.getState().toast?.message).toContain('Three is the limit');
});

describe('cards', () => {
  const card = (name: string) => within(screen.getByRole('region', { name }));

  it('keeps the latest steps total', async () => {
    const user = userEvent.setup();
    show(<StatCards />);
    for (const total of ['3000', '5200']) {
      await user.click(card('Steps').getByRole('button', { name: /steps|Update/ }));
      const field = screen.getByLabelText('Total so far');
      await user.clear(field);
      await user.type(field, total);
      await user.click(screen.getByRole('button', { name: 'Save' }));
    }
    expect(card('Steps').getByText((5200).toLocaleString())).toBeInTheDocument();
  });

  it('counts pages up, and keeps them when the title changes', async () => {
    const user = userEvent.setup();
    useSettingsStore.setState({ currentBook: { title: 'Dune', totalPages: 600, startPage: 100, since: NOW.toISOString() } });
    show(<StatCards />);
    await user.click(card('Reading').getByRole('button', { name: 'Add pages' }));
    await user.type(screen.getByLabelText('How many since last time'), '20');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(card('Reading').getByText('Page 120')).toBeInTheDocument();
    await user.click(card('Reading').getByRole('button', { name: 'Edit the book' }));
    await user.type(screen.getByLabelText('Title'), ' Messiah');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(card('Reading').getByText('Page 120')).toBeInTheDocument();
  });

  it('starts from the beginning when the same book is read again', async () => {
    const user = userEvent.setup();
    useDayStore.getState().addEntries([{ kind: 'reading', date: today, amount: 40, title: 'Dune' }]);
    vi.setSystemTime(NOW.getTime() + 60_000);
    show(<StatCards />);
    await user.click(card('Reading').getByRole('button', { name: 'Pick a book' }));
    await user.type(screen.getByLabelText('Title'), 'Dune');
    await user.type(screen.getByLabelText('Pages'), '300');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(card('Reading').getByText('Page 0')).toBeInTheDocument();
  });

  it('adds the expense when a bill is paid, and moves it to next month', async () => {
    const user = userEvent.setup();
    useUpkeepStore.getState().add({ title: 'Internet', kind: 'bill', nextDate: today, every: { count: 1, unit: 'month' }, amount: 20 });
    show(<UpkeepCard />);
    // Two quick presses pay it once.
    const pay = screen.getByRole('button', { name: 'Mark as paid' });
    act(() => { pay.click(); pay.click(); });
    await waitFor(() => expect(useUpkeepStore.getState().items[0].nextDate).toBe('2027-01-28'));
    expect(useFinanceStore.getState().transactions).toMatchObject([{ type: 'expense', amount: 20, date: today }]);
  });

  it('takes the expense back when the bill could not be saved', async () => {
    const user = userEvent.setup();
    useUpkeepStore.getState().add({ title: 'Internet', kind: 'bill', nextDate: today, every: { count: 1, unit: 'month' }, amount: 20 });
    const { put } = useUpkeepStore.getState();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    useUpkeepStore.setState({ put: () => { throw new Error('full'); } });
    show(<UpkeepCard />);
    await user.click(screen.getByRole('button', { name: 'Mark as paid' }));
    await waitFor(() => expect(useToastStore.getState().toast?.message).toContain('was not updated'));
    await waitFor(() => expect(useFinanceStore.getState().transactions).toEqual([]));
    useUpkeepStore.setState({ put });
  });
});

it('takes a task moved to tomorrow out of the top three, and puts it back', async () => {
  setTopThree(today, ['b', 'a']);
  await moveToTomorrow([useTaskStore.getState().tasks[0]], NOW);
  expect(topThree(today)).toEqual(['b']);
  act(() => useToastStore.getState().toast!.onUndo!());
  expect(topThree(today)).toEqual(['b', 'a']);
  // One starred in the meantime stays.
  await moveToTomorrow([useTaskStore.getState().tasks[0]], NOW);
  setTopThree(today, ['b', 'new']);
  act(() => useToastStore.getState().toast!.onUndo!());
  expect(topThree(today)).toEqual(['b', 'new', 'a']);
  // One starred again before Undo counts once.
  await moveToTomorrow([useTaskStore.getState().tasks[0]], NOW);
  setTopThree(today, ['b', 'a']);
  act(() => useToastStore.getState().toast!.onUndo!());
  expect(topThree(today)).toEqual(['b', 'a']);
});

it('closes the day: moves what is left and keeps the journal text', async () => {
  const user = userEvent.setup();
  await useJournalStore.getState().saveEntry(today, 'A long walk.', 'good', []);
  show(<HomeHero />);
  await user.click(screen.getByRole('button', { name: 'Close the day' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Close the day' }));
  await user.click(dialog.getByRole('button', { name: 'Move them to tomorrow' }));
  await waitFor(() => expect(useTaskStore.getState().tasks.every((t) => t.dueDate?.slice(0, 10) === tomorrow)).toBe(true));
  await user.type(dialog.getByLabelText('Grateful for, line 1'), 'Tea');
  await user.click(dialog.getByRole('button', { name: 'Close the day' }));
  expect(await dialog.findByText('Rest well')).toBeInTheDocument();
  const entry = useJournalStore.getState().getEntryByDate(today)!;
  expect(entry.content).toContain('A long walk.');
  expect(entry.content).toContain('Tea');
  expect(entry.mood).toBe('good');
  await user.click(dialog.getByRole('button', { name: 'Good night' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});
