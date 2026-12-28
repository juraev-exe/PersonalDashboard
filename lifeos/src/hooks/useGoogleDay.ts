import { useEffect, useState } from 'react';
import { addDays, parseISO } from 'date-fns';
import { getUpcomingEvents, GOOGLE_EXPIRED_MESSAGE, mapGoogleEvent } from '../services/googleCalendarService';
import { useCalendarStore } from '../stores/calendarStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useSyncStore } from '../stores/syncStore';
import type { CalendarEvent } from '../types';
import { useToday } from './useToday';

const MAX_PER_DAY = 250;

const errorText = (message: string) =>
  message === GOOGLE_EXPIRED_MESSAGE ? message : 'Google Calendar events for this day could not be loaded.';

/**
 * Google events to show for a day. The background refresh keeps only the next
 * 50 from today on, so any other day is fetched when it is opened.
 */
export function useGoogleDay(date: string): { events: CalendarEvent[]; error: string } {
  const today = useToday();
  const token = useSettingsStore((s) => s.googleCalendarToken);
  const upcoming = useCalendarStore((s) => s.googleEvents);
  const refreshError = useSyncStore((s) => s.errors['Google Calendar']);
  const [day, setDay] = useState<{ date: string; events?: CalendarEvent[]; error: string } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setDay(null);
    if (!token || date === today) return;
    let current = true;
    const start = parseISO(date);
    getUpcomingEvents(start.toISOString(), MAX_PER_DAY, addDays(start, 1).toISOString())
      .then((items) => {
        const events = items.map(mapGoogleEvent).filter((e: CalendarEvent | null) => e !== null);
        if (current) setDay({ date, events, error: '' });
      })
      .catch((e) => {
        if (current) setDay({ date, error: errorText(e instanceof Error ? e.message : '') });
      });
    return () => {
      current = false;
    };
  }, [date, today, token, attempt]);

  const failed = Boolean(day?.error);
  useEffect(() => {
    if (!failed) return;
    const retry = () => setAttempt((n) => n + 1);
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [failed]);

  // Today comes from the background refresh, so its error does too.
  if (date === today) return { events: upcoming, error: token && refreshError ? errorText(refreshError) : '' };
  const shown = day?.date === date ? day : null;
  return { events: shown?.events ?? upcoming, error: shown?.error ?? '' };
}
