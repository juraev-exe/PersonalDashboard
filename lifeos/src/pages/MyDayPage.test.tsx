import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { format, startOfDay, subDays } from 'date-fns';
import { MemoryRouter } from 'react-router-dom';
import MyDayPage from './MyDayPage';
import { useAuthStore } from '../stores/authStore';
import { useCalendarStore } from '../stores/calendarStore';
import { useDayStore } from '../stores/dayStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useSyncStore } from '../stores/syncStore';
import { useTaskStore } from '../stores/taskStore';
import { useToastStore } from '../stores/toastStore';

const card = (name: string) => within(screen.getByRole('region', { name }));
const key = (daysAgo = 0) => format(subDays(new Date(), daysAgo), 'yyyy-MM-dd');

beforeEach(() => {
  useAuthStore.setState({ user: null, isGuest: true });
  useDayStore.setState({ entries: [], owner: 'day_entries_guest', syncFailed: false, saveFailed: false });
  useCalendarStore.setState({ events: [], googleEvents: [] });
  useTaskStore.setState({ tasks: [] });
  useSettingsStore.setState({ dayGoals: undefined });
  useToastStore.setState({ toast: null });
});

it('counts water and takes the last drink back', async () => {
  const user = userEvent.setup();
  render(<MyDayPage />, { wrapper: MemoryRouter });
  await user.click(card('Water').getByRole('button', { name: /Glass/ }));
  await user.click(card('Water').getByRole('button', { name: /Bottle/ }));
  expect(card('Water').getByText('5 glasses to go')).toBeInTheDocument();
  await user.click(card('Water').getByRole('button', { name: 'Undo last' }));
  expect(card('Water').getByText('7 glasses to go')).toBeInTheDocument();
});

it('warns when an entry could not be saved, until it is', async () => {
  const user = userEvent.setup();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  render(<MyDayPage />, { wrapper: MemoryRouter });
  // On the prototype: a real browser storage would take a method put on itself for a saved item.
  const full = vi.spyOn(Object.getPrototypeOf(localStorage) as Storage, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  await user.click(card('Water').getByRole('button', { name: /Glass/ }));
  expect(screen.getByRole('alert')).toHaveTextContent('could not be saved');
  full.mockRestore();
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(screen.queryByRole('alert')).toBeNull();
  vi.restoreAllMocks();
});

it('fills in typical calories, but keeps a number typed by hand', async () => {
  const user = userEvent.setup();
  render(<MyDayPage />, { wrapper: MemoryRouter });
  const food = card('Calories').getByRole('combobox', { name: 'Food' });
  const calories = card('Calories').getByRole('spinbutton', { name: 'Calories' });
  await user.type(food, 'Boiled egg');
  expect(calories).toHaveValue(78);
  await user.clear(calories);
  await user.type(calories, '90');
  await user.type(food, ' and salt');
  expect(calories).toHaveValue(90);
  await user.click(card('Calories').getByRole('button', { name: 'Add' }));
  await user.click(card('Calories').getByRole('button', { name: 'Log Boiled egg and salt again, 90 kcal' }));
  expect(card('Calories').getByText('1,820 kcal left')).toBeInTheDocument();
});

it('brings a removed food back with Undo', async () => {
  const user = userEvent.setup();
  useDayStore.getState().addEntries([{ kind: 'food', date: key(), title: 'Soup', amount: 200 }]);
  render(<MyDayPage />, { wrapper: MemoryRouter });
  await user.click(screen.getByRole('button', { name: 'Remove Soup' }));
  expect(screen.queryByRole('button', { name: 'Remove Soup' })).toBeNull();
  useToastStore.getState().toast!.onUndo!();
  expect(await screen.findByRole('button', { name: 'Remove Soup' })).toBeInTheDocument();
});

it('saves one night, and changes it instead of adding a second', async () => {
  const user = userEvent.setup();
  render(<MyDayPage />, { wrapper: MemoryRouter });
  const sleep = card('Sleep');
  fireEvent.change(sleep.getByLabelText('Went to bed'), { target: { value: '23:00' } });
  fireEvent.change(sleep.getByLabelText('Woke up'), { target: { value: '06:30' } });
  await user.click(sleep.getByRole('button', { name: 'Save 7h 30m' }));
  fireEvent.change(sleep.getByLabelText('Woke up'), { target: { value: '07:00' } });
  await user.click(sleep.getByRole('button', { name: 'Save 8h' }));
  expect(sleep.getByText('Goal reached')).toBeInTheDocument();
  expect(useDayStore.getState().entries).toHaveLength(1);
});

it('plans the day: add, refuse a bad time, edit and tick off', async () => {
  const user = userEvent.setup();
  render(<MyDayPage />, { wrapper: MemoryRouter });
  const plan = card('Daily plan');
  await user.type(plan.getByLabelText('What'), 'Study');
  fireEvent.change(plan.getByLabelText('From'), { target: { value: '10:00' } });
  fireEvent.change(plan.getByLabelText('To'), { target: { value: '09:00' } });
  await user.click(plan.getByRole('button', { name: 'Add' }));
  expect(plan.getByRole('alert')).toHaveTextContent('after the start');
  fireEvent.change(plan.getByLabelText('To'), { target: { value: '11:00' } });
  await user.click(plan.getByRole('button', { name: 'Add' }));

  await user.click(plan.getByRole('button', { name: 'Edit Study' }));
  await user.type(plan.getByLabelText('What'), ' math');
  await user.click(plan.getByRole('button', { name: 'Save' }));
  await user.click(plan.getByRole('checkbox', { name: 'Study math' }));
  expect(plan.getByText('1 of 1 done')).toBeInTheDocument();
  expect(useDayStore.getState().entries).toMatchObject([{ title: 'Study math', startTime: '10:00', endTime: '11:00', done: true }]);
});

it('copies the last plan with nothing ticked', async () => {
  const user = userEvent.setup();
  useDayStore.getState().addEntries([{ kind: 'plan', date: key(1), title: 'Gym', startTime: '18:00', done: true }]);
  render(<MyDayPage />, { wrapper: MemoryRouter });
  await user.click(screen.getByRole('button', { name: /Copy the plan from/ }));
  expect(screen.getByRole('checkbox', { name: 'Gym' })).not.toBeChecked();
  expect(screen.queryByRole('button', { name: /Copy the plan from/ })).toBeNull();
});

it('shows only the plan for days to come', async () => {
  const user = userEvent.setup();
  render(<MyDayPage />, { wrapper: MemoryRouter });
  await user.click(screen.getByRole('button', { name: 'Next day' }));
  expect(screen.getByRole('region', { name: 'Daily plan' })).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Water' })).toBeNull();
});

it('saves goals', async () => {
  const user = userEvent.setup();
  render(<MyDayPage />, { wrapper: MemoryRouter });
  await user.click(screen.getByRole('button', { name: 'Goals' }));
  const water = screen.getByLabelText('Water, in ml');
  await user.clear(water);
  await user.type(water, '3000');
  await user.click(screen.getByRole('button', { name: 'Save goals' }));
  expect(useSettingsStore.getState().dayGoals).toMatchObject({ waterMl: 3000, sleepMinutes: 480 });
  expect(card('Water').getByText('of 3,000 ml')).toBeInTheDocument();
});

it('replaces and clears a night that two devices logged', async () => {
  const user = userEvent.setup();
  const night = { kind: 'sleep', date: key(), title: 'Sleep', amount: 480, startTime: '23:00', endTime: '07:00' } as const;
  useDayStore.getState().addEntries([night, night]);
  render(<MyDayPage />, { wrapper: MemoryRouter });
  const sleep = card('Sleep');
  expect(sleep.getByText('8h')).toBeInTheDocument();
  await user.click(sleep.getByRole('button', { name: 'Clear' }));
  expect(sleep.getByText('Not logged yet')).toBeInTheDocument();
  useToastStore.getState().toast!.onUndo!();
  expect(await sleep.findByText('8h')).toBeInTheDocument();
});

it('shows a logged zero in the last 7 days', () => {
  useDayStore.getState().addEntries([{ kind: 'food', date: key(), title: 'Water with lemon', amount: 0 }]);
  render(<MyDayPage />, { wrapper: MemoryRouter });
  const today = within(screen.getByRole('row', { name: /^Today/ }));
  expect(today.getByText('0')).toBeInTheDocument();
  expect(today.getAllByLabelText('not logged')).toHaveLength(5);
});

describe('Google events', () => {
  const google = vi.fn();
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', google.mockReset());
    useSettingsStore.setState({ googleCalendarToken: 'test' });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    useSettingsStore.setState({ googleCalendarToken: '' });
    useSyncStore.setState({ errors: {} });
  });

  it('says so when the background refresh could not get today', async () => {
    const expired = 'Google sign-in expired. Reconnect it in Settings.';
    useSyncStore.setState({ errors: { 'Google Calendar': expired } });
    render(<MyDayPage />, { wrapper: MemoryRouter });
    expect(screen.getByText(expired)).toBeInTheDocument();
    act(() => useSyncStore.setState({ errors: { 'Google Calendar': 'Google Calendar API error: 500' } }));
    expect(screen.getByText('Google Calendar events for this day could not be loaded.')).toBeInTheDocument();
    act(() => useSettingsStore.setState({ googleCalendarToken: '' }));
    expect(screen.queryByText('Google Calendar events for this day could not be loaded.')).toBeNull();
  });

  it('fetches the day that is shown', async () => {
    const user = userEvent.setup();
    google.mockImplementation(async () => Response.json({ items: [{ id: 'g', summary: 'Dentist', start: { date: key(1) } }] }));
    render(<MyDayPage />, { wrapper: MemoryRouter });
    await user.click(screen.getByRole('button', { name: 'Previous day' }));
    expect(await screen.findByText('Dentist')).toBeInTheDocument();
    const url = new URL(google.mock.lastCall![0]);
    expect(new Date(url.searchParams.get('timeMin')!)).toEqual(startOfDay(subDays(new Date(), 1)));
    expect(new Date(url.searchParams.get('timeMax')!)).toEqual(startOfDay(new Date()));
  });

  it('tries a failed day again once back online', async () => {
    const user = userEvent.setup();
    google.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    google.mockImplementation(async () => Response.json({ items: [{ id: 'g', summary: 'Dentist', start: { date: key(1) } }] }));
    render(<MyDayPage />, { wrapper: MemoryRouter });
    await user.click(screen.getByRole('button', { name: 'Previous day' }));
    expect(await screen.findByText('Google Calendar events for this day could not be loaded.')).toBeInTheDocument();
    fireEvent(window, new Event('online'));
    expect(await screen.findByText('Dentist')).toBeInTheDocument();
    expect(screen.queryByText('Google Calendar events for this day could not be loaded.')).toBeNull();
  });

  it('says so when Google cannot be reached', async () => {
    const user = userEvent.setup();
    google.mockImplementation(async () => new Response('', { status: 401 }));
    render(<MyDayPage />, { wrapper: MemoryRouter });
    await user.click(screen.getByRole('button', { name: 'Next day' }));
    expect(await screen.findByText('Google sign-in expired. Reconnect it in Settings.')).toBeInTheDocument();
  });
});
