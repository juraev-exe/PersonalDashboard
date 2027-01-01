import { beforeEach, describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import BottomNav from './BottomNav';
import { barTabs, groupsOutsideBar } from './navConfig';
import { useSettingsStore } from '../../stores/settingsStore';

const usual = barTabs();
const outside = groupsOutsideBar(usual);

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <BottomNav />
    </MemoryRouter>
  );

beforeEach(() => useSettingsStore.setState({ barTabs: undefined, barIconsOnly: undefined }));

describe('BottomNav', () => {
  it('renders every pinned destination plus More', () => {
    renderAt('/');
    const bar = screen.getByRole('navigation', { name: 'Primary' });

    for (const item of usual) {
      expect(within(bar).getByRole('button', { name: item.label })).toBeInTheDocument();
    }
    expect(within(bar).getByRole('button', { name: 'More' })).toBeInTheDocument();
  });

  it('marks only the current route as active', () => {
    renderAt('/tasks');
    const bar = screen.getByRole('navigation', { name: 'Primary' });

    expect(within(bar).getByRole('button', { name: 'Tasks' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(within(bar).getByRole('button', { name: 'Home' })).not.toHaveAttribute('aria-current');
  });

  it('does not mark Home active on a nested route', () => {
    renderAt('/settings');
    const bar = screen.getByRole('navigation', { name: 'Primary' });

    expect(within(bar).getByRole('button', { name: 'Home' })).not.toHaveAttribute('aria-current');
  });

  it('opens a sheet listing the remaining destinations', async () => {
    const user = userEvent.setup();
    renderAt('/');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'More' }));

    const sheet = await screen.findByRole('dialog', { name: 'All sections' });
    const firstSecondary = outside[0].items[0];
    expect(within(sheet).getByRole('button', { name: firstSecondary.label })).toBeInTheDocument();
  });

  it('keeps pinned destinations out of the More sheet', () => {
    const others = outside.flatMap((g) => g.items.map((i) => i.path));
    for (const item of usual) {
      expect(others).not.toContain(item.path);
    }
  });

  it('puts another page in the bar and can hide the names', async () => {
    const user = userEvent.setup();
    renderAt('/');
    const bar = screen.getByRole('navigation', { name: 'Primary' });

    await user.click(within(bar).getByRole('button', { name: 'More' }));
    await user.click(await screen.findByRole('button', { name: 'Change the bottom bar' }));
    const pages = await screen.findByRole('group', { name: 'Pages in the bar' });
    // Five is the limit, so one has to go first.
    expect(within(pages).getByRole('button', { name: 'Finance' })).toBeDisabled();
    await user.click(within(pages).getByRole('button', { name: 'Habits' }));
    await user.click(within(pages).getByRole('button', { name: 'Finance' }));

    expect(within(bar).getByRole('button', { name: 'Finance' })).toBeInTheDocument();
    expect(within(bar).queryByRole('button', { name: 'Habits' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: 'Names under the icons' }));
    expect(within(bar).queryByText('Finance')).not.toBeInTheDocument();
    expect(within(bar).getByRole('button', { name: 'Finance' })).toBeInTheDocument();
  });

  it('always keeps a page in the bar', () => {
    expect(barTabs([]).length).toBeGreaterThan(0);
    expect(barTabs(['/gone']).length).toBeGreaterThan(0);
    // In the order of the menu, however they were picked.
    expect(barTabs(['/finance', '/']).map((t) => t.path)).toEqual(['/', '/finance']);
  });
});
