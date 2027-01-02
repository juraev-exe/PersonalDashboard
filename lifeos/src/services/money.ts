// ============================================
// LifeOS — Amounts, in the currency picked in Settings
// ============================================

import { useSettingsStore } from '../stores/settingsStore';

/** The same list as in WhereDidItGo. */
export const CURRENCIES = ['TJS', 'RUB', 'USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'INR', 'BRL', 'MXN', 'CHF', 'SEK', 'PLN', 'TRY', 'UAH', 'KZT'] as const;
export type Currency = (typeof CURRENCIES)[number];

/** A backup file or another device can bring anything, and a wrong code would stop the page. */
export const knownCurrency = (code: unknown): Currency => CURRENCIES.find((c) => c === code) ?? 'USD';

/** Browsers only know the letters TJS for it. */
const SIGNS: Partial<Record<Currency, string>> = { TJS: 'с.' };

/**
 * "usual" follows the cents setting. "short" also drops them from whole amounts, "none" always
 * does, and "exact" never does, for an amount that is about to be saved.
 */
export function money(amount: number, cents: 'usual' | 'short' | 'none' | 'exact' = 'usual'): string {
  const { currency: saved, hideCents = false } = useSettingsStore.getState();
  const currency = knownCurrency(saved);
  const without = cents === 'none' || (cents !== 'exact' && hideCents) || (cents === 'short' && Number.isInteger(amount));
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    // Yen has no cents of its own, but an amount saved with them must not be rounded.
    ...(without ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : !Number.isInteger(amount) && { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  })
    .formatToParts(amount)
    .map((part) => (part.type === 'currency' ? SIGNS[currency] ?? part.value : part.value))
    .join('');
}

const names = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames('en', { type: 'currency' }) : undefined;
export const currencyName = (code: Currency): string => names?.of(code) ?? code;
