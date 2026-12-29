import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, Calendar, CheckSquare, Clock, Compass, Moon, Repeat, Timer } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCalendarStore } from '../stores/calendarStore';
import { useHabitStore } from '../stores/habitStore';
import { usePomodoroStore } from '../stores/pomodoroStore';
import { usePrayerStore } from '../stores/prayerStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useSyncStore } from '../stores/syncStore';
import { useTaskStore } from '../stores/taskStore';
import { useWeatherStore } from '../stores/weatherStore';
import { usePrayerTimes } from '../hooks/usePrayerTimes';
import { buildBrief, type BriefAction, type BriefItem } from '../services/dailyBrief';
import { startFocusOnTask } from '../services/focusTask';
import { formatDuration } from '../services/prayerTimes';
import { TimerMode } from '../types';
import type { Tone } from './layout/navConfig';
import type { UndoToastState } from './ui/BotanicalPrimitives';
import CardHead from './ui/CardHead';
import { mergeGoogleEvents } from '../utils/calendarEvents';

const LOOK: Record<BriefItem['id'], { icon: typeof Timer; tone: Tone }> = {
  timer: { icon: Timer, tone: 'coral' },
  event: { icon: Calendar, tone: 'sky' },
  prayer: { icon: Moon, tone: 'violet' },
  overdue: { icon: AlertTriangle, tone: 'coral' },
  task: { icon: CheckSquare, tone: 'green' },
  habits: { icon: Repeat, tone: 'violet' },
  focus: { icon: Clock, tone: 'coral' },
};

const MAX_ITEMS = 4;

export default function DailyBrief({
  today,
  focusMinutesToday,
  focusMinutesWeek,
  onToast,
}: {
  today: string;
  focusMinutesToday: number;
  focusMinutesWeek: number;
  onToast: (toast: UndoToastState) => void;
}) {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [busy, setBusy] = useState(false);

  const tasks = useTaskStore((s) => s.tasks);
  const updateTask = useTaskStore((s) => s.updateTask);
  const events = useCalendarStore((s) => s.events);
  const googleEvents = useCalendarStore((s) => s.googleEvents);
  const habits = useHabitStore((s) => s.habits);
  const habitLogs = useHabitStore((s) => s.logs);
  const prayerLogs = usePrayerStore((s) => s.logs);
  const togglePrayer = usePrayerStore((s) => s.togglePrayer);
  const running = usePomodoroStore((s) => s.isRunning);
  const paused = usePomodoroStore((s) => s.isPaused);
  const mode = usePomodoroStore((s) => s.mode);
  // Whole minutes are all the brief shows, so do not re-render every second.
  const minutesLeft = usePomodoroStore((s) => Math.floor(s.timeRemaining / 60));
  const weeklyGoalHours = useSettingsStore((s) => s.weeklyFocusGoalHours) ?? 14;
  const weather = useWeatherStore((s) => s.weather);
  const { isSyncing, lastSyncAt, errors } = useSyncStore();
  const { now, current, next, location } = usePrayerTimes();

  const isPrayerDone = (prayer: string, date: string) =>
    prayerLogs.some((l) => l.prayer === prayer && l.date === date && l.completed);

  const items = buildBrief({
    now,
    today,
    tasks,
    events: mergeGoogleEvents(events, googleEvents),
    openHabits: habits
      .filter((h) => !h.archived && !habitLogs.some((l) => l.habitId === h.id && l.date === today && l.completed))
      .map((h) => h.name),
    openPrayer: current && !isPrayerDone(current.prayer, current.dateKey) ? current : null,
    timer: { running, paused, isBreak: mode !== TimerMode.FOCUS, secondsLeft: minutesLeft * 60 },
    focusMinutesToday,
    focusMinutesWeek,
    weeklyGoalHours,
  }).slice(0, MAX_ITEMS);

  const run = async (action: BriefAction) => {
    if (action.kind === 'open') return navigate(action.path);
    if (action.kind === 'start-focus') {
      startFocusOnTask(action.task);
      return navigate('/focus');
    }
    if (busy) return;
    setBusy(true);
    try {
      if (action.kind === 'mark-prayer') {
        const { prayer, dateKey } = action.slot;
        await togglePrayer(prayer, dateKey);
        onToast({
          id: `prayer-${prayer}-${dateKey}`,
          message: `${prayer} marked done.`,
          onUndo: () => void togglePrayer(prayer, dateKey),
        });
      } else {
        const previous = tasks
          .filter((t) => action.taskIds.includes(t.id))
          .map((t) => ({ id: t.id, dueDate: t.dueDate }));
        for (const { id } of previous) await updateTask(id, { dueDate: today });
        onToast({
          id: `moved-${Date.now()}`,
          message: `Moved ${previous.length} ${previous.length === 1 ? 'task' : 'tasks'} to today.`,
          onUndo: () =>
            void Promise.all(previous.map(({ id, dueDate }) => updateTask(id, { dueDate }))).catch(() =>
              onToast({ id: `undo-error-${Date.now()}`, message: 'Could not undo that for every task.' })
            ),
        });
      }
    } catch {
      onToast({ id: `brief-error-${Date.now()}`, message: 'Could not save that. Try again.' });
    } finally {
      setBusy(false);
    }
  };

  const failedSources = Object.keys(errors);
  const rain = weather?.rainChance ?? 0;
  const summary = [
    weather && `${weather.temp}°, ${weather.text.toLowerCase()}${rain >= 30 ? `, ${rain}% chance of ${weather.temp <= 0 ? 'snow' : 'rain'}` : ''}`,
    next && `${next.prayer} in ${formatDuration(next.start.getTime() - now.getTime())}`,
  ].filter(Boolean).join('. ');

  return (
    <section className="tendly-card p-5 flex flex-col gap-3 min-w-0" aria-label="Right now">
      <CardHead icon={Compass} tone="sky" title="Right now" subtitle={summary}>
        {!failedSources.length && (isSyncing || lastSyncAt) && (
          <span className="text-[12.5px] text-muted-foreground tabular-nums">{isSyncing ? 'Syncing' : `Synced ${formatDuration(now.getTime() - lastSyncAt!)} ago`}</span>
        )}
      </CardHead>
      {failedSources.length > 0 && (
        <button
          type="button"
          onClick={() => navigate('/settings')}
          title={Object.values(errors).join(' ')}
          className="self-start inline-flex items-center gap-2 px-3 py-2 rounded-xl text-[13px] font-medium cursor-pointer"
          style={{ background: 'var(--coral-soft)', color: 'var(--coral-ink)' }}
        >
          <AlertTriangle size={14} /> {failedSources.join(', ')} not syncing
        </button>
      )}

      {items.length === 0 ? (
        <p className="text-[14px] text-foreground py-2">Nothing needs you right now.</p>
      ) : (
        <ul className="flex flex-col">
          <AnimatePresence initial={false}>
            {items.map((item) => {
              const { icon: Icon, tone } = LOOK[item.id];
              return (
                <motion.li
                  key={item.id}
                  layout={!reduceMotion}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                  className="list-row"
                  data-tone={tone}
                >
                  <span className="tone-icon"><Icon size={17} /></span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-medium text-foreground truncate">{item.title}</div>
                    <div className="text-[12.5px] text-muted-foreground truncate tabular-nums" title={item.detail}>{item.detail}</div>
                  </div>
                  <button
                    onClick={() => void run(item.action)}
                    disabled={busy}
                    className="btn btn-secondary btn-sm shrink-0"
                  >
                    {item.action.label}
                  </button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
}
