import { beforeEach, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ACCENTS, DEFAULT_LOOK, FONTS } from '../../services/look';
import { useSettingsStore } from '../../stores/settingsStore';
import { dayNames } from '../../utils/firstDay';
import BarOptions from '../layout/BarOptions';
import { barTabs } from '../layout/navConfig';
import LookSettings from './LookSettings';
import MoneyAndCalendar from './MoneyAndCalendar';

const saved = () => JSON.parse(localStorage.getItem('lifeos_settings')!);
beforeEach(() => useSettingsStore.setState({ ...DEFAULT_LOOK, theme: 'light', currency: undefined, hideCents: undefined, firstDay: undefined }));

it('offers every colour and font, and saves the one that is picked', async () => {
  render(<LookSettings />);
  const colours = within(screen.getByRole('group', { name: 'Colour' }));
  const fonts = within(screen.getByRole('group', { name: 'Font' }));
  expect(colours.getAllByRole('button')).toHaveLength(ACCENTS.length);
  expect(fonts.getAllByRole('button')).toHaveLength(FONTS.length);
  expect(colours.getByRole('button', { name: 'Cobalt' })).toHaveAttribute('aria-pressed', 'true');

  await userEvent.click(colours.getByRole('button', { name: 'Rose Coral' }));
  await userEvent.click(fonts.getByRole('button', { name: 'Poppins' }));
  expect(colours.getByRole('button', { name: 'Rose Coral' })).toHaveAttribute('aria-pressed', 'true');
  expect(colours.getByRole('button', { name: 'Cobalt' })).toHaveAttribute('aria-pressed', 'false');
  expect(saved()).toMatchObject({ accent: 'rose', font: 'poppins' });
});

it('has a black theme with one background', async () => {
  render(<LookSettings />);
  expect(screen.getByRole('button', { name: 'Warm paper' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Black' }));
  expect(saved()).toMatchObject({ theme: 'dark', blackDark: true });
  expect(screen.queryByRole('group', { name: 'Background' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Dark' }));
  expect(saved()).toMatchObject({ theme: 'dark', blackDark: false });
  expect(screen.getByRole('button', { name: 'Plain grey' })).toBeInTheDocument();
});

it('changes the currency, the cents and the first day', async () => {
  render(<MoneyAndCalendar />);
  await userEvent.selectOptions(screen.getByLabelText('Currency'), 'TJS');
  await userEvent.click(screen.getByLabelText('Hide cents'));
  await userEvent.click(screen.getByRole('button', { name: 'Sunday' }));
  expect(saved()).toMatchObject({ currency: 'TJS', hideCents: true, firstDay: 0 });
  expect(dayNames(0)[0]).toBe('Sun');
  expect(dayNames(1)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
});

it('makes the bottom bar clearer', () => {
  render(<BarOptions tabs={barTabs()} />);
  fireEvent.change(screen.getByRole('slider', { name: /Transparency/ }), { target: { value: '60' } });
  expect(saved().barClear).toBe(60);
  expect(document.documentElement.style.getPropertyValue('--bar-fill')).toBe('40%');
});
