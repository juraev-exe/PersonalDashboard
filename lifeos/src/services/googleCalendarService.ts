import { format, parseISO, subDays } from 'date-fns';
import { useSettingsStore } from '../stores/settingsStore';
import type { CalendarEvent } from '../types';

const GOOGLE_CALENDAR_API = 'https://www.googleapis.com/calendar/v3';

/**
 * Helper to get the headers for Google API requests.
 */
const getHeaders = () => {
  const token = useSettingsStore.getState().googleCalendarToken;
  if (!token) throw new Error('Google Calendar token not configured');
  
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
};

/** Google sign-ins last about an hour, and only the user can start a new one. */
export const GOOGLE_EXPIRED_MESSAGE = 'Google sign-in expired. Reconnect it in Settings.';

/** Convert a Google event to a LifeOS one. All-day events have no start time. */
export function mapGoogleEvent(item: any): CalendarEvent | null {
  if (item.status === 'cancelled') return null;
  const startsAt = item.start?.dateTime ? new Date(item.start.dateTime) : null;
  const date = startsAt ? format(startsAt, 'yyyy-MM-dd') : item.start?.date;
  if (!date) return null;
  const endsAt = item.end?.dateTime ? new Date(item.end.dateTime) : null;
  // Google gives the day after the last one as the end of an all-day event. An event until midnight has no part on the next day either.
  const lastDay = endsAt
    ? format(new Date(endsAt.getTime() - 1), 'yyyy-MM-dd')
    : item.end?.date && format(subDays(parseISO(item.end.date), 1), 'yyyy-MM-dd');
  return {
    id: `google-${item.id}`,
    title: item.summary || 'Untitled event',
    description: item.description || '',
    date,
    endDate: lastDay > date ? lastDay : undefined,
    startTime: startsAt ? format(startsAt, 'HH:mm') : undefined,
    endTime: endsAt ? format(endsAt, 'HH:mm') : undefined,
    type: 'event',
    color: '#486640',
  };
}

/**
 * Fetch upcoming events from primary calendar, up to timeMax when given
 */
export const getUpcomingEvents = async (timeMin = new Date().toISOString(), maxResults = 10, timeMax?: string) => {
  try {
    const url = new URL(`${GOOGLE_CALENDAR_API}/calendars/primary/events`);
    url.searchParams.append('timeMin', timeMin);
    if (timeMax) url.searchParams.append('timeMax', timeMax);
    url.searchParams.append('maxResults', maxResults.toString());
    url.searchParams.append('singleEvents', 'true');
    url.searchParams.append('orderBy', 'startTime');

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: getHeaders(),
      signal: AbortSignal.timeout(30_000),
    });

    if (response.status === 401) throw new Error(GOOGLE_EXPIRED_MESSAGE);
    if (!response.ok) throw new Error(`Google Calendar API error: ${response.status}`);
    const data = await response.json();
    return data.items || [];
  } catch (error) {
    console.error('Failed to fetch Google Calendar events:', error);
    throw error;
  }
};

/**
 * Create a new event
 */
export const createEvent = async (summary: string, description: string, startTime: string, endTime: string) => {
  try {
    const response = await fetch(`${GOOGLE_CALENDAR_API}/calendars/primary/events`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({
        summary,
        description,
        start: { dateTime: startTime },
        end: { dateTime: endTime },
      })
    });
    
    if (!response.ok) throw new Error(`Google Calendar API error: ${response.status}`);
    return await response.json();
  } catch (error) {
    console.error('Failed to create Google Calendar event:', error);
    throw error;
  }
};
