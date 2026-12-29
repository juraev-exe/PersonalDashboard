import { useMemo } from 'react';
import { buildSchedule } from '../services/dayLog';
import { prayerSpans } from '../services/dayActions';
import { planTasks, tasksToPlan, toBlocks } from '../services/dayPlanner';
import { useTopThree } from '../services/topThree';
import { useCalendarStore } from '../stores/calendarStore';
import { useDayStore } from '../stores/dayStore';
import { useTaskStore } from '../stores/taskStore';
import { mergeGoogleEvents } from '../utils/calendarEvents';
import { usePrayerTimes } from './usePrayerTimes';
import { useToday } from './useToday';

/** Today's plan, what still needs a time, and what no longer fits. */
export function useDay() {
  const today = useToday();
  const { now, slots } = usePrayerTimes();
  const entries = useDayStore((s) => s.entries);
  const events = useCalendarStore((s) => s.events);
  const googleEvents = useCalendarStore((s) => s.googleEvents);
  const tasks = useTaskStore((s) => s.tasks);
  const starred = useTopThree(today);
  const minute = now.getHours() * 60 + now.getMinutes();

  const plan = useMemo(() => {
    const items = buildSchedule(today, entries, mergeGoogleEvents(events, googleEvents), tasks);
    return { items, blocks: toBlocks(items), todo: tasksToPlan(tasks, items, starred, today) };
  }, [today, entries, events, googleEvents, tasks, starred]);

  return useMemo(() => {
    const { placed, left } = planTasks(plan.todo, [...plan.blocks, ...prayerSpans(slots)], minute);
    return { ...plan, today, now, minute, slots, starred, fits: placed, left };
    // `now` is a new object every few seconds. Only the minute matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, today, minute, slots, starred]);
}

export type Day = ReturnType<typeof useDay>;
