// ============================================
// LifeOS — What an earlier sign-in left in this browser
// ============================================
// LifeOS used to have accounts, and kept tasks, My Day and focus
// sessions that were not sent yet under the account's id. Without accounts
// nothing reads those, so they move to where everything is now.

import type { DayEntry, PomodoroSession, Task } from '../types';
import { mergeEntries } from '../stores/dayStore';
import * as storage from './storage';

const FROM_ACCOUNT = /^lifeos_((tasks|day_entries|pomodoro_pending)_[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/;

/** Adds the tasks that are not here yet. One that both took from Notion or Microsoft To Do counts as here. */
function joinTasks(here: Task[], left: Task[]): Task[] {
  const known = new Set(here.flatMap((t) => [t.id, t.notionId, t.todoId]).filter(Boolean));
  return [...here, ...left.filter((t) => ![t.id, t.notionId, t.todoId].some((id) => id && known.has(id)))];
}

/** Call before anything loads. */
export function keepAccountData(): void {
  const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? '');
  for (const key of keys) {
    const [, collection, kind] = FROM_ACCOUNT.exec(key) ?? [];
    if (!collection) continue;
    try {
      // Read here and not with getAll, which would turn a damaged list into an empty one.
      const left = JSON.parse(localStorage.getItem(key) ?? '[]') as unknown;
      if (!Array.isArray(left)) continue;
      if (kind === 'tasks') storage.setAll('tasks', joinTasks(storage.getAll<Task>('tasks'), left as Task[]));
      else if (kind === 'pomodoro_pending') {
        const here = storage.getAll<PomodoroSession>('pomodoro_sessions');
        const known = new Set(here.map((s) => s.id));
        storage.setAll('pomodoro_sessions', [...here, ...(left as PomodoroSession[]).filter((s) => !known.has(s.id))]);
      } else {
        const name = 'day_entries_guest';
        storage.setAll(name, mergeEntries(storage.getAll<DayEntry>(name), left as DayEntry[]));
      }
      // Only after it was saved in its new place.
      localStorage.removeItem(key);
    } catch (e) {
      console.error(`Could not move ${collection}. It stays where it is:`, e);
    }
  }
}
