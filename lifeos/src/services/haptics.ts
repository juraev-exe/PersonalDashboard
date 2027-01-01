// ============================================
// LifeOS — Short vibrations on phones
// ============================================

import { useSettingsStore } from '../stores/settingsStore';

const PATTERNS = {
  /** Something moved or was picked. */
  tap: 8,
  /** Something is finished. */
  done: [12, 50, 18],
  /** Something is deleted. */
  remove: 24,
} as const;

/** iPhones have no vibration for web pages, and a computer has nothing to vibrate. */
export const canVibrate = (): boolean =>
  typeof navigator !== 'undefined' &&
  typeof navigator.vibrate === 'function' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(pointer: coarse)').matches;

export function buzz(kind: keyof typeof PATTERNS = 'tap'): void {
  if (useSettingsStore.getState().vibration === false || !canVibrate()) return;
  navigator.vibrate(PATTERNS[kind] as VibratePattern);
}
