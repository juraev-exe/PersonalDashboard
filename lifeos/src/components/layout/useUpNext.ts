import { useMemo } from 'react';
import { format, parseISO } from 'date-fns';
import { useCalendarStore } from '../../stores/calendarStore';
import { useTaskStore } from '../../stores/taskStore';
import { useToday } from '../../hooks/useToday';
import { mergeGoogleEvents } from '../../utils/calendarEvents';
import type { Tone } from './navConfig';

export interface UpNextItem {
  id: string;
  title: string;
  sub: string;
  path: string;
  tone: Tone;
}

/** The tasks that are due and the next two events. */
export function useUpNext(): UpNextItem[] {
  const today = useToday();
  const tasks = useTaskStore((s) => s.tasks);
  const events = useCalendarStore((s) => s.events);
  const googleEvents = useCalendarStore((s) => s.googleEvents);

  return useMemo(() => {
    const day = (date: string) => (date === today ? 'Today' : format(parseISO(date), 'EEE d MMM'));
    const due = tasks
      // A date from Notion can carry a time.
      .map((t) => ({ ...t, due: t.dueDate?.slice(0, 10) ?? '' }))
      .filter((t) => t.status !== 'completed' && t.due && t.due <= today)
      .slice(0, 4)
      .map((t): UpNextItem => ({
        id: t.id,
        title: t.title,
        sub: t.due === today ? 'Due today' : `Was due ${day(t.due)}`,
        path: '/tasks',
        tone: t.due === today ? 'blue' : 'coral',
      }));
    const soon = mergeGoogleEvents(events, googleEvents)
      .filter((e) => e.date >= today)
      .sort((a, b) => `${a.date}${a.startTime ?? ''}`.localeCompare(`${b.date}${b.startTime ?? ''}`))
      .slice(0, 2)
      .map((e): UpNextItem => ({ id: e.id, title: e.title, sub: `${day(e.date)}${e.startTime ? ` at ${e.startTime}` : ''}`, path: '/calendar', tone: 'sky' }));
    return [...due, ...soon];
  }, [tasks, events, googleEvents, today]);
}
