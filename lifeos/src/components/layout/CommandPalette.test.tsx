import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CommandPalette from './CommandPalette';
import { useCalendarStore } from '../../stores/calendarStore';
import { useFinanceStore } from '../../stores/financeStore';
import { useNoteStore } from '../../stores/noteStore';
import { useTaskStore } from '../../stores/taskStore';
import { useToastStore } from '../../stores/toastStore';

const onClose = vi.fn();

const open = () =>
  render(
    <MemoryRouter>
      <CommandPalette isOpen onClose={onClose} />
      <Routes>
        <Route path="/settings" element={<p>settings page</p>} />
        <Route path="*" element={null} />
      </Routes>
    </MemoryRouter>
  );

const type = async (text: string) => {
  const user = userEvent.setup();
  open();
  await user.type(screen.getByRole('textbox'), text);
  return user;
};

beforeEach(() => {
  onClose.mockReset();
  Element.prototype.scrollIntoView = vi.fn();
  useTaskStore.setState({ tasks: [] });
  useCalendarStore.setState({ events: [] });
  useFinanceStore.setState({ transactions: [] });
  useNoteStore.setState({ notes: [] });
  useToastStore.setState({ toast: null });
});

describe('CommandPalette quick add', () => {
  it('saves an event on Enter and can undo it', async () => {
    await type('Call mom tomorrow 5pm{Enter}');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(useCalendarStore.getState().events).toMatchObject([{ title: 'Call mom', startTime: '17:00' }]);

    useToastStore.getState().toast!.onUndo!();
    await waitFor(() => expect(useCalendarStore.getState().events).toEqual([]));
  });

  it('saves an expense and a note', async () => {
    const user = await type('spent 25 on lunch{Enter}');
    await waitFor(() => expect(useFinanceStore.getState().transactions).toMatchObject([{ amount: 25, category: 'Food' }]));
    await user.clear(screen.getByRole('textbox'));
    await user.type(screen.getByRole('textbox'), 'note: gift ideas{Enter}');
    await waitFor(() => expect(useNoteStore.getState().notes).toMatchObject([{ content: 'gift ideas' }]));
  });

  it('lets the same text be saved as something else', async () => {
    const user = await type('Call mom tomorrow 5pm');
    await user.click(screen.getByText('Call mom 5pm'));
    await waitFor(() => expect(useTaskStore.getState().tasks).toMatchObject([{ title: 'Call mom 5pm', recurring: false }]));
    expect(useCalendarStore.getState().events).toEqual([]);
  });

  it('still opens pages first when the text is a page name', async () => {
    await type('settings{Enter}');
    expect(await screen.findByText('settings page')).toBeInTheDocument();
    expect(useTaskStore.getState().tasks).toEqual([]);
  });

  it('keeps the text and says so when saving fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const addEvent = useCalendarStore.getState().addEvent;
    useCalendarStore.setState({ addEvent: () => Promise.reject(new Error('offline')) });
    await type('Call mom tomorrow 5pm{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save that');
    expect(screen.getByRole('textbox')).toHaveValue('Call mom tomorrow 5pm');
    expect(onClose).not.toHaveBeenCalled();
    useCalendarStore.setState({ addEvent });
  });
});
