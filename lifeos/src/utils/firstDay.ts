import { useSettingsStore } from '../stores/settingsStore';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** The first day of a row in the calendars: 0 is Sunday, 1 is Monday. */
export const useFirstDay = (): 0 | 1 => useSettingsStore((s) => (s.firstDay === 0 ? 0 : 1));

export const dayNames = (first: 0 | 1): string[] => DAYS.map((_, i) => DAYS[(i + first) % 7]);
