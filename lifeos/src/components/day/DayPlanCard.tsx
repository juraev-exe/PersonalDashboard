import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { format, parseISO } from 'date-fns';
import { CalendarClock, Check, Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import { useGoogleDay } from '../../hooks/useGoogleDay';
import { useToday } from '../../hooks/useToday';
import { toggleItem } from '../../services/dayActions';
import { buildSchedule, entriesOf, isNow, lastPlannedDay, type ScheduleItem } from '../../services/dayLog';
import { useCalendarStore } from '../../stores/calendarStore';
import { useDayStore } from '../../stores/dayStore';
import { useTaskStore } from '../../stores/taskStore';
import { mergeGoogleEvents } from '../../utils/calendarEvents';
import { toneFor } from '../../utils/tones';
import CardHead from '../ui/CardHead';
import { removeWithUndo } from './DayCard';

const SOURCE_LABELS = { plan: '', event: 'Calendar', task: 'Task due' } as const;

const clock = () => format(new Date(), 'HH:mm');

function useClock(): string {
  const [time, setTime] = useState(clock);
  useEffect(() => {
    const timer = setInterval(() => setTime(clock()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return time;
}

/** With `limit`, only what is still ahead today, for the dashboard. */
export default function DayPlanCard({ date, limit, action }: { date: string; limit?: number; action?: ReactNode }) {
  const id = useId();
  const today = useToday();
  const time = useClock();
  const entries = useDayStore((s) => s.entries);
  const events = useCalendarStore((s) => s.events);
  const { events: googleEvents, error: googleError } = useGoogleDay(date);
  const tasks = useTaskStore((s) => s.tasks);

  const [editing, setEditing] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [error, setError] = useState('');
  const titleRef = useRef<HTMLInputElement>(null);

  const items = useMemo(
    () => buildSchedule(date, entries, mergeGoogleEvents(events, googleEvents), tasks),
    [date, entries, events, googleEvents, tasks]
  );
  const copyFrom = useMemo(
    () => (entriesOf(entries, 'plan', date).length === 0 ? lastPlannedDay(entries, date) : null),
    [entries, date]
  );
  const ahead = items.filter((i) => !i.done && (!i.start || i.start >= time || isNow(i, time)));
  const shown = limit ? ahead.slice(0, limit) : items;
  const checkable = items.filter((i) => i.source !== 'event');
  const doneCount = checkable.filter((i) => i.done).length;

  const reset = () => {
    setEditing(null);
    setTitle('');
    setStart('');
    setEnd('');
    setError('');
  };
  useEffect(reset, [date]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (start && end && end <= start) {
      setError('The end has to be after the start.');
      return;
    }
    const fields = { title: title.trim(), startTime: start || undefined, endTime: (start && end) || undefined };
    const { addEntries, updateEntry } = useDayStore.getState();
    if (editing) updateEntry(editing, fields);
    else addEntries([{ kind: 'plan', date, ...fields }]);
    reset();
    titleRef.current?.focus();
  };

  const edit = (item: ScheduleItem) => {
    setEditing(item.id);
    setTitle(item.title);
    setStart(item.start);
    setEnd(item.end);
    setError('');
    titleRef.current?.focus();
  };

  const copyPlan = () => {
    if (!copyFrom) return;
    useDayStore.getState().addEntries(
      entriesOf(entries, 'plan', copyFrom).map(({ title, startTime, endTime }) => ({ kind: 'plan', date, title, startTime, endTime }))
    );
  };

  const remove = (item: ScheduleItem) => {
    const entry = entries.find((e) => e.id === item.id);
    if (entry) removeWithUndo(entry);
    if (editing === item.id) reset();
  };

  return (
    <section className="tendly-card p-5 flex flex-col gap-4 min-w-0" aria-label="Daily plan">
      <CardHead icon={CalendarClock} tone="brand" title="Daily plan" subtitle={checkable.length > 0 ? `${doneCount} of ${checkable.length} done` : undefined}>{action}</CardHead>

      {!limit && (
        <form onSubmit={submit} className="tendly-subtile p-3 flex flex-wrap items-end gap-2">
          <div style={{ flex: '1 1 100%' }}>
            <label htmlFor={`${id}-title`} className="block text-[12px] font-medium text-muted-foreground mb-1.5">What</label>
            <input ref={titleRef} id={`${id}-title`} className="input" maxLength={200} placeholder="Study for the exam" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div style={{ flex: '1 1 104px' }}>
            <label htmlFor={`${id}-start`} className="block text-[12px] font-medium text-muted-foreground mb-1.5">From</label>
            <input id={`${id}-start`} className="input" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div style={{ flex: '1 1 104px' }}>
            <label htmlFor={`${id}-end`} className="block text-[12px] font-medium text-muted-foreground mb-1.5">To</label>
            <input id={`${id}-end`} className="input" type="time" value={start ? end : ''} disabled={!start} onChange={(e) => setEnd(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={!title.trim()}>
            {editing ? 'Save' : <><Plus size={14} /> Add</>}
          </button>
          {editing && <button type="button" className="btn btn-ghost" onClick={reset}>Cancel</button>}
          {error && <p role="alert" className="w-full text-[12.5px]" style={{ color: 'var(--color-danger)' }}>{error}</p>}
        </form>
      )}

      {googleError && <p role="status" className="text-[12.5px] text-muted-foreground">{googleError}</p>}

      {shown.length === 0 ? (
        <p className="text-[13px] text-muted-foreground py-2">
          {limit && items.length > 0 ? 'Nothing left on the plan today.' : 'Nothing planned yet. Calendar events and tasks due show up here too.'}
        </p>
      ) : (
        <ul className="flex flex-col">
          {shown.map((item) => {
            const current = date === today && !item.done && isNow(item, time);
            return (
              <li
                key={item.key}
                aria-current={current ? 'time' : undefined}
                className="list-row"
                data-tone={toneFor(item.title)}
                style={current ? { background: 'var(--tone-soft)' } : undefined}
              >
                <span className="w-[44px] shrink-0 text-[12px] leading-tight text-muted-foreground tabular-nums">
                  {item.start ? (
                    <>
                      <span className="block font-semibold text-foreground">{item.start}</span>
                      {item.end}
                    </>
                  ) : item.source === 'event' ? 'All day' : 'Any time'}
                </span>
                {item.source === 'event' ? (
                  <span className="size-6 shrink-0 flex items-center justify-center" aria-hidden="true">
                    <span className="tone-dot" />
                  </span>
                ) : (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={item.done}
                    aria-label={item.title}
                    onClick={() => void toggleItem(item)}
                    className="tap-area shrink-0 cursor-pointer"
                  >
                    <span className={`task-tick${item.done ? ' is-done' : ''}`}>{item.done && <Check size={12} strokeWidth={3} />}</span>
                  </button>
                )}
                <span className="min-w-0 flex-1">
                  <span className={`block text-[14px] font-medium break-words ${item.done ? 'line-through text-muted-foreground' : 'text-foreground'}`}>{item.title}</span>
                  {(current || SOURCE_LABELS[item.source]) && (
                    <span className="block text-[12.5px] text-muted-foreground">
                      {[current && 'Now', SOURCE_LABELS[item.source]].filter(Boolean).join(', ')}
                    </span>
                  )}
                </span>
                {!limit && item.source === 'plan' && (
                  <span className="flex shrink-0">
                    <button type="button" className="btn btn-ghost btn-icon" style={{ width: 32, height: 32 }} aria-label={`Edit ${item.title}`} onClick={() => edit(item)}>
                      <Pencil size={14} />
                    </button>
                    <button type="button" className="btn btn-ghost btn-icon" style={{ width: 32, height: 32 }} aria-label={`Remove ${item.title}`} onClick={() => remove(item)}>
                      <Trash2 size={14} />
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!limit && copyFrom && (
        <button type="button" className="btn btn-secondary btn-sm self-start" onClick={copyPlan}>
          <Copy size={13} /> Copy the plan from {format(parseISO(copyFrom), 'EEEE')}
        </button>
      )}
    </section>
  );
}
