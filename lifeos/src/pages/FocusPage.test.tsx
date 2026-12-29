import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import { usePomodoroStore } from '../stores/pomodoroStore';
import FocusPage from './FocusPage';

afterEach(() => act(() => usePomodoroStore.getState().stopTimer()));

it('keeps the same music player when the timer starts and stops', async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><FocusPage /></MemoryRouter>);
  const player = screen.getByTitle('Spotify');
  await user.click(screen.getByRole('button', { name: 'Start' }));
  expect(screen.getByRole('region', { name: 'Timer' })).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Set a timer' })).toBeNull();
  expect(screen.getByTitle('Spotify')).toBe(player);
  await user.click(screen.getByRole('button', { name: 'Stop' }));
  expect(screen.getByRole('region', { name: 'Set a timer' })).toBeInTheDocument();
  expect(screen.getByTitle('Spotify')).toBe(player);
});
