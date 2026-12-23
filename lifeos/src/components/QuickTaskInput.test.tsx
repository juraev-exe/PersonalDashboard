import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import QuickTaskInput from './QuickTaskInput';
import { TaskPriority } from '../types';

const box = () => screen.getByRole('textbox', { name: 'New task' });

it('shows what it understood, then adds it and clears the box', async () => {
  const user = userEvent.setup();
  const onAdd = vi.fn(async () => {});
  render(<QuickTaskInput onAdd={onAdd} />);

  await user.type(box(), 'Read chapter 4 tomorrow !high');
  expect(screen.getByText('Due tomorrow')).toBeInTheDocument();
  expect(screen.getByText('High priority')).toBeInTheDocument();

  await user.keyboard('{Enter}');
  expect(onAdd).toHaveBeenCalledWith(
    expect.objectContaining({ title: 'Read chapter 4', priority: TaskPriority.HIGH, dueDate: expect.any(String) })
  );
  expect(box()).toHaveValue('');
  expect(screen.getByText('Added "Read chapter 4".')).toBeInTheDocument();
});

it('can take the text literally', async () => {
  const user = userEvent.setup();
  const onAdd = vi.fn(async () => {});
  render(<QuickTaskInput onAdd={onAdd} />);

  await user.type(box(), 'Watch Black Friday');
  await user.click(screen.getByRole('button', { name: 'Keep as plain text' }));
  await user.click(screen.getByRole('button', { name: 'Add task' }));
  expect(onAdd).toHaveBeenCalledWith({ title: 'Watch Black Friday' });
});

it('keeps the text when saving fails', async () => {
  const user = userEvent.setup();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  render(<QuickTaskInput onAdd={vi.fn().mockRejectedValue(new Error('full'))} />);

  await user.type(box(), 'Buy milk{Enter}');
  expect(await screen.findByText('Could not add that task. Try again.')).toBeInTheDocument();
  expect(box()).toHaveValue('Buy milk');
});
