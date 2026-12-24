import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { parseCalendarFile } from '../../services/calendarFile';
import { useCalendarStore } from '../../stores/calendarStore';
import CalendarFileActions from './CalendarFileActions';

const ics = (...titles: string[]) =>
  new File(
    [['BEGIN:VCALENDAR', 'VERSION:2.0', ...titles.flatMap((t, i) => [
      'BEGIN:VEVENT', `UID:${i}`, `SUMMARY:${t}`, 'DTSTART:20261228T090000', 'END:VEVENT',
    ]), 'END:VCALENDAR'].join('\r\n')],
    'timetable.ics',
  );
const real = useCalendarStore.getState();
const titles = () => useCalendarStore.getState().events.map((e) => e.title);
const choose = (file: File) => userEvent.upload(screen.getByLabelText('Calendar file'), file);

/** jsdom has no workers: this one reads the file with the real parser. */
class InstantWorker {
  onmessage?: (e: { data: unknown }) => void;
  terminate() {}
  postMessage(text: string) {
    try {
      this.onmessage?.({ data: { parsed: parseCalendarFile(text) } });
    } catch (error) {
      this.onmessage?.({ data: { problem: (error as Error).message } });
    }
  }
}

beforeEach(() => {
  vi.stubGlobal('Worker', InstantWorker);
  useCalendarStore.setState({ events: [], addEvents: real.addEvents, deleteEvents: real.deleteEvents });
});

it('adds the events of a file, and undoes exactly those', async () => {
  await real.addEvent({ title: 'Mine', date: '2026-12-01', type: 'event', color: '#3fb950' });
  render(<CalendarFileActions />);
  await choose(ics('Math', 'Physics'));
  expect(await screen.findByRole('status')).toHaveTextContent('Added 2 events from timetable.ics');
  expect(titles()).toEqual(['Mine', 'Math', 'Physics']);
  await userEvent.click(screen.getByRole('button', { name: 'Undo import' }));
  await waitFor(() => expect(titles()).toEqual(['Mine']));
});

it('adds only what is new when the same file comes again', async () => {
  render(<CalendarFileActions />);
  await choose(ics('Math'));
  await screen.findByText(/Added 1 event /);
  await choose(ics('Math', 'Physics'));
  expect(await screen.findByText(/1 was already here/)).toHaveTextContent('Added 1 event from');
  await choose(ics('Math'));
  expect(await screen.findByText(/Nothing new/)).toBeInTheDocument();
  expect(titles()).toEqual(['Math', 'Physics']);
});

it('keeps Undo after an export, a file with nothing new, and a file it cannot read', async () => {
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} }));
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  render(<CalendarFileActions />);
  await choose(ics('Math'));
  await screen.findByText(/Added 1 event /);
  await userEvent.click(screen.getByRole('button', { name: 'Export' }));
  await waitFor(() => expect(screen.queryByText(/Added 1 event /)).not.toBeInTheDocument());
  await choose(ics('Math'));
  await screen.findByText(/Nothing new/);
  await choose(new File(['hello'], 'notes.ics'));
  await screen.findByRole('alert');
  await userEvent.click(screen.getByRole('button', { name: 'Undo import' }));
  await waitFor(() => expect(titles()).toEqual([]));
  expect(screen.queryByRole('button', { name: 'Undo import' })).not.toBeInTheDocument();
});

it('lets a failed Undo be tried again', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  render(<CalendarFileActions />);
  await choose(ics('Math', 'Physics'));
  useCalendarStore.setState({ deleteEvents: () => Promise.reject(new Error('offline')) });
  await userEvent.click(await screen.findByRole('button', { name: 'Undo import' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Not all of those events could be removed');
  useCalendarStore.setState({ deleteEvents: real.deleteEvents });
  await userEvent.click(screen.getByRole('button', { name: 'Undo import' }));
  await waitFor(() => expect(titles()).toEqual([]));
});

it('explains a file it cannot read, and a save that failed', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  render(<CalendarFileActions />);
  await choose(new File(['hello'], 'notes.ics'));
  expect(await screen.findByRole('alert')).toHaveTextContent('not a calendar file');
  useCalendarStore.setState({ addEvents: () => Promise.reject(new Error('row-level security')) });
  await choose(ics('Math'));
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('could not be saved'));
});

it('offers a download only when there is something to export', () => {
  const { rerender } = render(<CalendarFileActions />);
  expect(screen.getByRole('button', { name: /Export/ })).toBeDisabled();
  useCalendarStore.setState({ events: [{ id: 'a', title: 'A', date: '2026-12-01', type: 'event', color: '#3fb950' }] });
  rerender(<CalendarFileActions />);
  expect(screen.getByRole('button', { name: /Export/ })).toBeEnabled();
});
