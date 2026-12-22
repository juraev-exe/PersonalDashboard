// ============================================
// LifeOS — Daily mood check-ins (kept on this device)
// ============================================

export type MoodChoice = 'great' | 'okay' | 'tough';
export type Checkins = Record<string, MoodChoice>;

const CHECKIN_STORAGE_KEY = 'lifeos_daily_checkin_v1';
const UPDATED_EVENT = 'lifeos:checkin-updated';

export function loadCheckins(): Checkins {
  try {
    return JSON.parse(localStorage.getItem(CHECKIN_STORAGE_KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

/** Set or (with null) clear the mood for a day. */
export function saveCheckin(date: string, mood: MoodChoice | null): void {
  const map = loadCheckins();
  if (mood) map[date] = mood;
  else delete map[date];
  try {
    localStorage.setItem(CHECKIN_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Storage is full or blocked. The check-in is lost, the page still works.
  }
  window.dispatchEvent(new Event(UPDATED_EVENT));
}

/** Calls back on every change, from this tab or another one. */
export function onCheckinsChange(callback: () => void): () => void {
  window.addEventListener(UPDATED_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(UPDATED_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}
