// ============================================
// LifeOS — Event, Prayer & Evening Reminders
// ============================================

import { useEffect } from 'react';
import type { CalendarEvent, PrayerName } from '../types';
import { useCalendarStore } from '../stores/calendarStore';
import { useHabitStore } from '../stores/habitStore';
import { usePrayerStore } from '../stores/prayerStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useTaskStore } from '../stores/taskStore';
import { getPermission, showNotification } from '../services/notifications';
import { getPrayerStatus, type PrayerSlot } from '../services/prayerTimes';
import { getPrayerPreferences } from './usePrayerTimes';
import { getValue, setValue } from '../services/storage';
import { toLocalDateKey } from '../utils/activityDates';
import { mergeGoogleEvents } from '../utils/calendarEvents';

/** How far ahead of an event to fire its reminder. */
const EVENT_LEAD_MS = 10 * 60 * 1000;
/** A prayer reminder is only useful near its start, not hours in. */
const PRAYER_WINDOW_MS = 15 * 60 * 1000;
const EVENING_HOUR = 20;
/** How often to re-scan for reminders that have come due. */
const POLL_MS = 30 * 1000;
/** Keys older than this are dropped so the "already notified" list stays small. */
const KEY_TTL_MS = 48 * 60 * 60 * 1000;

const FIRED_KEY = 'notified_events';

type FiredMap = Record<string, number>;

export interface Reminder {
  /** Stable per occurrence. A rescheduled event gets a new key. */
  key: string;
  title: string;
  body: string;
}

/**
 * Resolve an event's start instant.
 * `startTime` is 'HH:mm' for locally-created events but may be a full ISO
 * timestamp on older imported ones.
 */
export function resolveEventStart(event: CalendarEvent): Date | null {
  if (!event.startTime) return null; // All-day events get no timed reminder.

  if (event.startTime.includes('T')) {
    const parsed = new Date(event.startTime);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const match = /^(\d{1,2}):(\d{2})/.exec(event.startTime);
  if (!match || !event.date) return null;

  const parsed = new Date(`${event.date}T${match[1].padStart(2, '0')}:${match[2]}:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Every reminder that should be showing at `now`. */
export function collectDueReminders(input: {
  now: Date;
  events: CalendarEvent[];
  /** The prayer whose time it is, or null when prayer reminders are off. */
  prayer: PrayerSlot | null;
  isPrayerDone: (prayer: PrayerName, date: string) => boolean;
  /** Open items today, or null when the evening review is off. */
  evening: { tasks: number; habits: number } | null;
}): Reminder[] {
  const { now, events, prayer, isPrayerDone, evening } = input;
  const due: Reminder[] = [];

  for (const event of events) {
    const start = resolveEventStart(event);
    if (!start) continue;
    const msUntil = start.getTime() - now.getTime();
    // Inside the lead window and not already past.
    if (msUntil > EVENT_LEAD_MS || msUntil < 0) continue;
    due.push({
      key: `${event.id}@${start.toISOString()}`,
      title: event.title,
      body: `Starts in ${plural(Math.max(1, Math.round(msUntil / 60000)), 'minute')}`,
    });
  }

  if (
    prayer &&
    now.getTime() - prayer.start.getTime() < PRAYER_WINDOW_MS &&
    !isPrayerDone(prayer.prayer, prayer.dateKey)
  ) {
    due.push({
      key: `prayer-${prayer.prayer}@${prayer.dateKey}`,
      title: `Time for ${prayer.prayer}`,
      body: `Until ${prayer.end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
    });
  }

  if (evening && now.getHours() >= EVENING_HOUR && evening.tasks + evening.habits > 0) {
    const parts = [
      evening.tasks > 0 && plural(evening.tasks, 'task'),
      evening.habits > 0 && plural(evening.habits, 'habit'),
    ].filter(Boolean);
    due.push({
      key: `evening@${toLocalDateKey(now)}`,
      title: 'Still open today',
      body: parts.join(' and '),
    });
  }

  return due;
}

async function fireDueReminders(): Promise<void> {
  const settings = useSettingsStore.getState();
  if (!settings.notificationsEnabled || getPermission() !== 'granted') return;

  const now = new Date();
  const today = toLocalDateKey(now)!;
  const { events, googleEvents } = useCalendarStore.getState();
  const { habits, getHabitCompletionForDate } = useHabitStore.getState();

  const due = collectDueReminders({
    now,
    events: mergeGoogleEvents(events, googleEvents),
    prayer: settings.prayerReminders ? getPrayerStatus(now, getPrayerPreferences(settings)).current : null,
    isPrayerDone: usePrayerStore.getState().isPrayerCompleted,
    evening: settings.eveningReview
      ? {
          tasks: useTaskStore
            .getState()
            .tasks.filter((t) => t.status !== 'completed' && t.dueDate && t.dueDate <= today).length,
          habits: habits.filter((h) => !h.archived && !getHabitCompletionForDate(h.id, today)).length,
        }
      : null,
  });

  const saved = getValue<FiredMap>(FIRED_KEY, {});
  // Drop stale bookkeeping before writing anything back.
  const fired: FiredMap = Object.fromEntries(
    Object.entries(saved).filter(([, at]) => now.getTime() - at <= KEY_TTL_MS)
  );
  let changed = Object.keys(fired).length !== Object.keys(saved).length;

  for (const reminder of due) {
    if (fired[reminder.key]) continue;
    if (await showNotification(reminder.title, { body: reminder.body, tag: reminder.key })) {
      fired[reminder.key] = now.getTime();
      changed = true;
    }
  }
  if (changed) setValue(FIRED_KEY, fired);
}

/**
 * Shows local notifications as events, prayers and the evening review come due.
 *
 * Reminders only fire while LifeOS is running — see services/notifications.ts
 * for why this is not server-driven push.
 */
export function useReminders() {
  useEffect(() => {
    let busy = false;
    const scan = async () => {
      if (busy) return;
      busy = true;
      try {
        await fireDueReminders();
      } finally {
        busy = false;
      }
    };
    // The first scan waits one interval, so stores have loaded and items that
    // are already done are not announced.
    const timer = setInterval(scan, POLL_MS);
    return () => clearInterval(timer);
  }, []);
}
