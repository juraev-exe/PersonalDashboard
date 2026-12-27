// ============================================
// LifeOS — Reminders on Android
// ============================================
// Android stops the app soon after it leaves the screen, so reminders are handed
// to the system ahead of time and arrive even when LifeOS is closed.

import { LocalNotifications } from '@capacitor/local-notifications';
import { addDays, setHours, startOfDay } from 'date-fns';
import { TimerMode } from '../types';
import { useCalendarStore } from '../stores/calendarStore';
import { usePomodoroStore } from '../stores/pomodoroStore';
import { usePrayerStore } from '../stores/prayerStore';
import { useSettingsStore } from '../stores/settingsStore';
import { getPrayerSlots } from './prayerTimes';
import { getPermission, refreshAndroidPermission } from './notifications';
import { getPrayerPreferences } from '../hooks/usePrayerTimes';
import {
  EVENING_HOUR,
  EVENT_LEAD_MS,
  eveningReminder,
  openItems,
  prayerReminder,
  resolveEventStart,
  type Reminder,
} from '../hooks/useReminders';
import { toLocalDateKey } from '../utils/activityDates';
import { mergeGoogleEvents } from '../utils/calendarEvents';

const DAYS_AHEAD = 3;
const CHANNEL = 'reminders';

export type PlannedReminder = Reminder & { at: Date };

/** Everything to remind about from `now` on. */
export function planReminders(now: Date): PlannedReminder[] {
  const settings = useSettingsStore.getState();
  if (!settings.notificationsEnabled) return [];
  const until = addDays(startOfDay(now), DAYS_AHEAD);
  const days = Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(startOfDay(now), i));
  const planned: PlannedReminder[] = [];

  const { events, googleEvents } = useCalendarStore.getState();
  for (const event of mergeGoogleEvents(events, googleEvents)) {
    const start = resolveEventStart(event);
    if (!start) continue;
    planned.push({
      key: `${event.id}@${start.toISOString()}`,
      title: event.title,
      body: `Starts in ${EVENT_LEAD_MS / 60_000} minutes`,
      at: new Date(start.getTime() - EVENT_LEAD_MS),
    });
  }

  if (settings.prayerReminders) {
    const { isPrayerCompleted } = usePrayerStore.getState();
    const preferences = getPrayerPreferences(settings);
    for (const slot of days.flatMap((day) => getPrayerSlots(day, preferences))) {
      if (!isPrayerCompleted(slot.prayer, slot.dateKey)) planned.push({ ...prayerReminder(slot), at: slot.start });
    }
  }

  if (settings.eveningReview) {
    for (const day of days) {
      const date = toLocalDateKey(day)!;
      const reminder = eveningReminder(date, openItems(date));
      if (reminder) planned.push({ ...reminder, at: setHours(day, EVENING_HOUR) });
    }
  }

  const timer = usePomodoroStore.getState();
  if (timer.isRunning && timer.endsAt) {
    const focus = timer.mode === TimerMode.FOCUS;
    planned.push({
      key: `focus-${timer.endsAt}`,
      title: focus ? 'Focus session complete' : 'Break is over',
      body: focus ? 'Time for a break.' : 'Ready to focus again?',
      at: new Date(timer.endsAt),
    });
  }

  return planned.filter((r) => r.at > now && r.at < until).sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** Android names a notification by a 32-bit number. */
function idFor(key: string): number {
  let id = 0;
  for (let i = 0; i < key.length; i++) id = (Math.imul(id, 31) + key.charCodeAt(i)) | 0;
  return id;
}

let handedOver = '';

/** Replaces what the system was given earlier, when something changed. */
export async function scheduleReminders(): Promise<void> {
  await refreshAndroidPermission();
  const plan = getPermission() === 'granted' ? planReminders(new Date()) : [];
  const fingerprint = JSON.stringify(plan);
  if (fingerprint === handedOver) return;

  const { notifications } = await LocalNotifications.getPending();
  if (notifications.length > 0) {
    await LocalNotifications.cancel({ notifications: notifications.map(({ id }) => ({ id })) });
  }
  if (plan.length > 0) {
    await LocalNotifications.createChannel({ id: CHANNEL, name: 'Reminders', importance: 4 });
    await LocalNotifications.schedule({
      notifications: plan.map((r) => ({
        id: idFor(r.key),
        channelId: CHANNEL,
        title: r.title,
        body: r.body,
        schedule: { at: r.at, allowWhileIdle: true },
      })),
    });
  }
  handedOver = fingerprint;
}
