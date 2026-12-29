// ============================================
// LifeOS — The three tasks that matter most today
// ============================================

import { useEffect, useState } from 'react';
import { getValue, setValue } from './storage';

const KEY = 'top_three_v1';
const CHANGED = 'lifeos:top-three';
const KEEP_DAYS = 30;
export const TOP_COUNT = 3;

type ByDay = Record<string, string[]>;

export function topThree(date: string): string[] {
  const ids = getValue<ByDay>(KEY, {})?.[date];
  return Array.isArray(ids) ? ids : [];
}

export function setTopThree(date: string, ids: string[]): void {
  // Older days are of no use and would only grow.
  const days = Object.entries({ ...getValue<ByDay>(KEY, {}), [date]: ids.slice(0, TOP_COUNT) });
  setValue(KEY, Object.fromEntries(days.sort(([a], [b]) => a.localeCompare(b)).slice(-KEEP_DAYS)));
  window.dispatchEvent(new Event(CHANGED));
}

export function useTopThree(date: string): string[] {
  const [ids, setIds] = useState(() => topThree(date));
  useEffect(() => {
    const read = () => setIds(topThree(date));
    read();
    const events = [CHANGED, 'lifeos:synced', 'storage'];
    for (const e of events) window.addEventListener(e, read);
    return () => {
      for (const e of events) window.removeEventListener(e, read);
    };
  }, [date]);
  return ids;
}
