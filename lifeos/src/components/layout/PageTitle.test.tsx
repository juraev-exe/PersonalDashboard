import { expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { usePomodoroStore } from '../../stores/pomodoroStore';
import { TimerMode } from '../../types';
import PageTitle, { pageTitle } from './PageTitle';
import { pageAt } from './pages';
import { navGroups } from './navConfig';

it('names every page differently', () => {
  const titles = navGroups.flatMap((g) => g.items).map((i) => pageTitle(i.path));
  expect(new Set(titles).size).toBe(titles.length);
  expect(pageTitle('/')).toBe('LifeOS');
  expect(pageTitle('/tasks/')).toBe('Tasks - LifeOS');
  expect(titles).not.toContain('Page not found - LifeOS');
});

it('shows the time left while the focus timer runs, then the page again', () => {
  usePomodoroStore.setState({ isRunning: true, mode: TimerMode.FOCUS, timeRemaining: 65 });
  render(<MemoryRouter initialEntries={['/tasks']}><PageTitle /></MemoryRouter>);
  expect(document.title).toBe('01:05, Focus');
  act(() => usePomodoroStore.setState({ isRunning: false }));
  expect(document.title).toBe('Tasks - LifeOS');
});

it.each(['/taks', '/tasks/old'])('says that there is no page at %s and offers the others', async (path) => {
  expect(pageTitle(path)).toBe('Page not found - LifeOS');
  render(<MemoryRouter initialEntries={[path]}>{pageAt(path)}</MemoryRouter>);
  expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  expect(screen.getByText(path)).toBeVisible();
  expect(screen.getByRole('link', { name: 'Go to Home' })).toHaveAttribute('href', '/');
  expect(screen.getByRole('link', { name: 'Tasks' })).toHaveAttribute('href', '/tasks');
});
