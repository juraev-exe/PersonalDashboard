import { renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { useSettingsStore } from '../stores/settingsStore';
import { useFirstDay } from '../utils/firstDay';
import { CURRENCIES, money } from './money';

const use = (patch: { currency?: (typeof CURRENCIES)[number]; hideCents?: boolean }) => useSettingsStore.setState(patch);
afterEach(() => use({ currency: undefined, hideCents: undefined }));

it('writes dollars until another currency is picked', () => {
  expect(money(1250.5)).toBe('$1,250.50');
  expect(money(-3)).toBe('-$3.00');
  use({ currency: 'EUR' });
  expect(money(1250.5)).toBe('€1,250.50');
  use({ currency: 'TJS' });
  expect(money(12)).toContain('с.');
  expect(money(12)).not.toContain('TJS');
});

it('hides cents, but not on an amount that is about to be saved', () => {
  expect(money(40, 'short')).toBe('$40');
  expect(money(40.5, 'short')).toBe('$40.50');
  expect(money(40.5, 'none')).toBe('$41');
  use({ hideCents: true });
  expect(money(40.25)).toBe('$40');
  expect(money(40.25, 'exact')).toBe('$40.25');
});

it('does not round a yen amount that was saved with cents', () => {
  use({ currency: 'JPY' });
  expect(money(12)).toBe('¥12');
  expect(money(12.5)).toBe('¥12.50');
  use({ hideCents: true });
  expect(money(12.5)).toBe('¥13');
  expect(money(12.5, 'exact')).toBe('¥12.50');
});

it('can write every currency in the list', () => {
  for (const currency of CURRENCIES) {
    use({ currency });
    expect(money(5, 'none')).toMatch(/5/);
  }
});

it('keeps working when a backup file or another device brings a wrong value', () => {
  for (const currency of ['US', '', 'ABC', 7, null] as never[]) {
    use({ currency });
    expect(money(5)).toBe('$5.00');
  }
  for (const firstDay of ['x', 9, -1, null] as never[]) {
    useSettingsStore.setState({ firstDay });
    expect(renderHook(useFirstDay).result.current).toBe(1);
  }
  useSettingsStore.setState({ firstDay: 0 });
  expect(renderHook(useFirstDay).result.current).toBe(0);
  useSettingsStore.setState({ firstDay: undefined });
});
