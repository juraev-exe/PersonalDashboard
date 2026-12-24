import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { useTaskStore } from '../stores/taskStore';
import UnsavedTasksNotice from './UnsavedTasksNotice';

it('shows nothing when the account has every task', () => {
  useTaskStore.setState({ unsavedIds: [] });
  render(<UnsavedTasksNotice />);
  expect(screen.queryByRole('status')).toBeNull();
});

it('says how many tasks are only here, and goes away once a retry saves them', async () => {
  const saveUnsavedTasks = vi.fn(async () => useTaskStore.setState({ unsavedIds: [] }));
  useTaskStore.setState({ unsavedIds: ['a', 'b'], saveUnsavedTasks });
  render(<UnsavedTasksNotice />);
  expect(screen.getByRole('status')).toHaveTextContent('did not save 2 tasks');
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(saveUnsavedTasks).toHaveBeenCalledOnce();
  expect(screen.queryByRole('status')).toBeNull();
});
