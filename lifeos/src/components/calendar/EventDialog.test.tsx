import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CalendarEvent } from '../../types';
import { useCalendarStore } from '../../stores/calendarStore';
import EventDialog from './EventDialog';

const lab: CalendarEvent = {
  id: 'e1', title: 'Lab', description: 'Room 4', date: '2026-12-28', startTime: '09:00', endTime: '10:00', type: 'exam', color: '#d29922',
};
const real = useCalendarStore.getState();
const events = () => useCalendarStore.getState().events;
const set = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const save = (name: string) => userEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  localStorage.setItem('lifeos_calendar_events', JSON.stringify([lab]));
  useCalendarStore.setState({ events: [lab], addEvent: real.addEvent, updateEvent: real.updateEvent });
});

it('opens with the event filled in and saves the changes to it', async () => {
  const onClose = vi.fn();
  render(<EventDialog event={lab} date="2026-12-01" onClose={onClose} />);
  expect(screen.getByLabelText('Title')).toHaveValue('Lab');
  expect(screen.getByLabelText('Type')).toHaveValue('exam');
  set('Date', '2026-12-29');
  set('Starts', '11:00');
  set('Ends', '12:30');
  await save('Save changes');
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(events()).toEqual([{ ...lab, date: '2026-12-29', startTime: '11:00', endTime: '12:30' }]);
});

it('adds a new event on the chosen day', async () => {
  const onClose = vi.fn();
  render(<EventDialog event={null} date="2026-12-30" onClose={onClose} />);
  set('Title', '  Dinner ');
  await save('Add event');
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(events()[1]).toMatchObject({ title: 'Dinner', date: '2026-12-30', type: 'event', startTime: undefined });
});

it('turns a timed event into an all-day one', async () => {
  render(<EventDialog event={lab} date="2026-12-28" onClose={vi.fn()} />);
  set('Starts', '');
  await save('Save changes');
  await waitFor(() => expect(events()[0].startTime).toBeUndefined());
  expect(events()[0].endTime).toBeUndefined();
});

it('does not save an end before the start', async () => {
  const onClose = vi.fn();
  render(<EventDialog event={lab} date="2026-12-28" onClose={onClose} />);
  set('Ends', '08:00');
  await save('Save changes');
  expect(screen.getByRole('alert')).toHaveTextContent('end after it starts');
  expect(onClose).not.toHaveBeenCalled();
  expect(events()).toEqual([lab]);
});

it('stays open with what was typed when saving fails', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  useCalendarStore.setState({ updateEvent: () => Promise.reject(new Error('offline')) });
  const onClose = vi.fn();
  render(<EventDialog event={lab} date="2026-12-28" onClose={onClose} />);
  set('Title', 'Lab 2');
  await save('Save changes');
  expect(await screen.findByRole('alert')).toHaveTextContent('not saved');
  expect(screen.getByLabelText('Title')).toHaveValue('Lab 2');
  expect(onClose).not.toHaveBeenCalled();
});
