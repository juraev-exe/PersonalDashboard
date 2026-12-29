import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import WeeklyReviewPage from './WeeklyReviewPage';
import { useNoteStore } from '../stores/noteStore';
import { useTaskStore } from '../stores/taskStore';
import { useToastStore } from '../stores/toastStore';
import { defaultWeekStart, findReviewNote, reviewTags, shiftDays } from '../services/weeklyReview';
import { toLocalDateKey } from '../utils/activityDates';
import { TaskCategory, TaskPriority, TaskStatus } from '../types';

const today = toLocalDateKey(new Date())!;
const weekStart = defaultWeekStart(today);
const box = (name: string) => screen.getByRole('textbox', { name });

beforeEach(() => {
  useNoteStore.setState({ notes: [], loaded: true, activeNoteId: null });
  useTaskStore.setState({ tasks: [] });
  useToastStore.setState({ toast: null });
});

it('saves reflections into one note, however many boxes are filled', async () => {
  const user = userEvent.setup();
  render(<WeeklyReviewPage />, { wrapper: MemoryRouter });
  await user.click(box('What went well'));
  await user.paste('Shipped');
  await user.click(box('Focus for next week'));
  await user.paste('Rest');
  await user.tab();

  await waitFor(() => expect(useNoteStore.getState().notes[0]?.content).toContain('Rest'));
  const { notes, activeNoteId } = useNoteStore.getState();
  expect(notes).toHaveLength(1);
  expect(notes[0].content).toContain('Shipped');
  expect(findReviewNote(notes, weekStart)).toBe(notes[0]);
  expect(activeNoteId).toBeNull();
});

it('saves when the page closes with a box still focused', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<WeeklyReviewPage />, { wrapper: MemoryRouter });
  await user.type(box('What went well'), 'Shipped');
  unmount();
  await waitFor(() => expect(useNoteStore.getState().notes).toHaveLength(1));
});

it('writes nothing for an untouched review, and keeps text when saving fails', async () => {
  const user = userEvent.setup();
  const addNote = vi.fn().mockRejectedValue(new Error('offline'));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const original = useNoteStore.getState().addNote;
  useNoteStore.setState({ addNote });
  try {
    render(<WeeklyReviewPage />, { wrapper: MemoryRouter });
    await user.click(box('What went well'));
    await user.tab();
    expect(addNote).not.toHaveBeenCalled();

    await user.type(box('What went well'), 'Shipped');
    await user.tab();
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(box('What went well')).toHaveValue('Shipped');
  } finally {
    useNoteStore.setState({ addNote: original });
  }
});

it('shows what was planned the week before', () => {
  const start = shiftDays(weekStart, -7);
  useNoteStore.setState({
    notes: [{ id: 'n', title: '', content: '## Focus for next week\nSleep by 11', tags: reviewTags(start), pinned: false, archived: false, createdAt: '', updatedAt: '' }],
  });
  render(<WeeklyReviewPage />, { wrapper: MemoryRouter });
  expect(within(screen.getByRole('region', { name: 'Planned focus' })).getByText('Sleep by 11')).toBeInTheDocument();
});

it('moves an unfinished task and can undo it', async () => {
  const user = userEvent.setup();
  const old = shiftDays(weekStart, -3);
  useTaskStore.setState({
    tasks: [{
      id: 't', title: 'Essay', description: '', status: TaskStatus.TODO, priority: TaskPriority.MEDIUM,
      category: TaskCategory.STUDY, recurring: false, createdAt: '', dueDate: old,
    }],
  });
  render(<WeeklyReviewPage />, { wrapper: MemoryRouter });
  const due = () => useTaskStore.getState().tasks[0].dueDate;

  await user.click(screen.getByRole('button', { name: 'Move Essay to today' }));
  await waitFor(() => expect(due()).toBe(today));
  await waitFor(() => expect(useToastStore.getState().toast).not.toBeNull());
  useToastStore.getState().toast!.onUndo!();
  await waitFor(() => expect(due()).toBe(old));
});
