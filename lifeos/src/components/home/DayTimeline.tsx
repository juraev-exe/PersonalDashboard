import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { AlarmClock, CalendarClock, Check, Moon, Sun, Sunrise, WandSparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import DayPlanCard from '../day/DayPlanCard';
import { toneAt, type Tone } from '../layout/navConfig';
import CardHead from '../ui/CardHead';
import Modal from '../ui/Modal';
import { useDay, type Day } from '../../hooks/useDay';
import { useIsMobile } from '../../hooks/useMediaQuery';
import { canMove, LATE_CHOICES, moveItem, moveToTomorrow, placeTask, planMyDay, runningLate, toggleItem } from '../../services/dayActions';
import { formatMinutes } from '../../services/dayLog';
import { clockOf, estimateMinutes, freeMinutes, minutesOf, movedTo, plannedMinutes, PLAN_UNTIL, type Block, type Span } from '../../services/dayPlanner';
import { useDayStore } from '../../stores/dayStore';
import { useTaskStore } from '../../stores/taskStore';
import { useToastStore } from '../../stores/toastStore';
import type { Task } from '../../types';
import { categoryTone, toneFor } from '../../utils/tones';
import { removeWithUndo } from '../day/DayCard';

const HOUR = 60;
const LANE = 50;
/** Room above the blocks for the hours. */
const HOURS = 26;
const MAX_CHIPS = 6;

interface Row extends Span {
  name: string;
  icon: typeof Sun;
  tone: Tone;
}

/** Three parts of the day. The morning starts earlier when something is on earlier. */
function rowsFor(blocks: Block[]): Row[] {
  const first = Math.min(6 * HOUR, ...blocks.map((b) => Math.floor(b.start / HOUR) * HOUR));
  return [
    { name: 'Morning', icon: Sunrise, tone: 'coral', start: first, end: 12 * HOUR },
    { name: 'Afternoon', icon: Sun, tone: 'sun', start: 12 * HOUR, end: 18 * HOUR },
    { name: 'Evening', icon: Moon, tone: 'violet', start: 18 * HOUR, end: 24 * HOUR },
  ];
}

/** Puts blocks that overlap under each other. */
function lanes(blocks: Block[]): { block: Block; lane: number }[] {
  const ends: number[] = [];
  return blocks.map((block) => {
    let lane = ends.findIndex((end) => end <= block.start);
    if (lane < 0) lane = ends.length;
    ends[lane] = block.end;
    return { block, lane };
  });
}

const percent = (minute: number, row: Row) => ((minute - row.start) / (row.end - row.start)) * 100;
const within = (row: Row, { start, end }: Span) => {
  const from = Math.max(start, row.start);
  return { left: `${percent(from, row)}%`, width: `${percent(Math.min(end, row.end), row) - percent(from, row)}%` };
};

function BlockDialog({ block, onClose }: { block: Block; onClose: () => void }) {
  const id = useId();
  const navigate = useNavigate();
  const { item } = block;
  const [start, setStart] = useState(item.start);
  const [end, setEnd] = useState(item.end);
  const [error, setError] = useState('');
  const movable = canMove(item);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (end && end <= start) return setError('The end has to be after the start.');
    void moveItem(block, { start: minutesOf(start), end: end ? minutesOf(end) : block.end }, Boolean(end));
    onClose();
  };
  const remove = () => {
    const entry = useDayStore.getState().entries.find((e) => e.id === item.id);
    if (entry) removeWithUndo(entry, item.title);
    onClose();
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={item.title}
      subtitle={item.source === 'event' ? (movable ? 'From your calendar.' : 'From your calendar. Its time is fixed here.') : item.taskId ? 'Made from a task.' : undefined}
      maxWidth={420}
      footer={
        <>
          {item.source === 'plan' ? (
            <button type="button" className="btn btn-ghost" style={{ marginRight: 'auto' }} onClick={remove}>Take off the plan</button>
          ) : (
            <button type="button" className="btn btn-ghost" style={{ marginRight: 'auto' }} onClick={() => navigate('/calendar')}>Open calendar</button>
          )}
          {item.source !== 'event' && (
            <button type="button" className="btn btn-secondary" onClick={() => { void toggleItem(item); onClose(); }}>{item.done ? 'Not done' : 'Mark done'}</button>
          )}
          {movable && <button type="submit" form={id} className="btn btn-primary">Save time</button>}
        </>
      }
    >
      <form id={id} onSubmit={submit} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="text-[12px] font-medium text-muted-foreground flex flex-col gap-1.5">
            From
            <input className="input" type="time" required disabled={!movable} value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label className="text-[12px] font-medium text-muted-foreground flex flex-col gap-1.5">
            To
            <input className="input" type="time" disabled={!movable} value={end === '24:00' ? '' : end} onChange={(e) => setEnd(e.target.value)} />
          </label>
        </div>
        {error && <p role="alert" className="text-[12.5px]" style={{ color: 'var(--color-danger)' }}>{error}</p>}
      </form>
    </Modal>
  );
}

function LateButton() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  return (
    <div ref={ref} className="relative" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button type="button" className="btn btn-secondary btn-sm" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <AlarmClock size={14} /> Running late
      </button>
      {open && (
        <div className="late-picker home-pop" role="dialog" aria-label="How late are you?">
          <p className="text-[13px] font-medium text-foreground">How late are you?</p>
          <div className="flex gap-1.5">
            {LATE_CHOICES.map((m) => (
              <button key={m} type="button" className="pick" onClick={() => { setOpen(false); tell(runningLate(m)); }}>{formatMinutes(m)}</button>
            ))}
          </div>
          <p className="text-[12px] text-muted-foreground leading-snug">What is on now gets longer and the rest of your plan moves. Calendar events and prayers stay where they are.</p>
        </div>
      )}
    </div>
  );
}

/** Shows an answer that did not already come with its own message. */
function tell(message: string) {
  const { toast, show } = useToastStore.getState();
  if (toast?.message !== message) show({ id: `plan-${Date.now()}`, message });
}

function PlanButtons({ day }: { day: Day }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <LateButton />
      <button type="button" className="btn btn-magic btn-sm" onClick={() => tell(planMyDay())} disabled={day.todo.length === 0}>
        <WandSparkles size={14} /> Plan my day
      </button>
    </div>
  );
}

function FullNotice({ tasks }: { tasks: Task[] }) {
  const [busy, setBusy] = useState(false);
  if (tasks.length === 0) return null;
  const one = tasks.length === 1;
  return (
    <div className="tendly-subtile pl-4 pr-2 py-2 flex flex-wrap items-center justify-between gap-2 text-[13px]">
      <p className="text-foreground">{one ? `"${tasks[0].title}" does` : `${tasks.length} tasks do`} not fit in what is left of today.</p>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void moveToTomorrow(tasks).finally(() => setBusy(false));
        }}
      >
        Move {one ? 'it' : 'them'} to tomorrow
      </button>
    </div>
  );
}

/** What is being dragged, and where it would land. */
type Drag =
  | { kind: 'block'; block: Block; grab: number; span: Span | null; x: number }
  | { kind: 'task'; task: Task; span: Span | null; x: number; y: number };

export default function DayTimeline() {
  const day = useDay();
  const { blocks, todo, left, minute, slots } = day;
  const tasks = useTaskStore((s) => s.tasks);
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const [open, setOpen] = useState<Block | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [allChips, setAllChips] = useState(false);
  const tracks = useRef<(HTMLDivElement | null)[]>([]);
  /** Set once the pointer has really moved, so a press still opens the details. */
  const moved = useRef(false);

  const rows = rowsFor(blocks);

  /** The minute under the pointer, or null away from the rows. */
  const minuteAt = (x: number, y: number): number | null => {
    for (const [i, row] of rows.entries()) {
      const box = tracks.current[i]?.getBoundingClientRect();
      if (!box || y < box.top - 6 || y > box.bottom + 6 || x < box.left - 30 || x > box.right + 30) continue;
      const share = Math.min(1, Math.max(0, (x - box.left) / box.width));
      return row.start + share * (row.end - row.start);
    }
    return null;
  };

  const begin = (e: ReactPointerEvent<HTMLElement>, next: Drag) => {
    if (e.button !== 0) return;
    const from = { x: e.clientX, y: e.clientY };
    moved.current = false;
    let current = next;
    const move = (ev: PointerEvent) => {
      if (!moved.current && Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < 5) return;
      moved.current = true;
      const at = minuteAt(ev.clientX, ev.clientY);
      if (current.kind === 'block') {
        current = { ...current, span: at === null ? null : movedTo(current.block, at - current.grab), x: ev.clientX };
      } else {
        const length = estimateMinutes(current.task);
        current = { ...current, span: at === null ? null : movedTo({ start: 0, end: length }, at - length / 2), x: ev.clientX, y: ev.clientY };
      }
      setDrag(current);
    };
    const stop = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      setDrag(null);
      if (ev.type === 'pointercancel' || !moved.current || !current.span) return;
      if (current.kind === 'block') void moveItem(current.block, current.span);
      else placeTask(current.task, current.span.start, current.span.end);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
  };

  /** The click a drag ends with. One from the keyboard has no detail and always counts. */
  const endsDrag = (e: MouseEvent) => moved.current && e.detail > 0;

  const nudge = (e: KeyboardEvent, block: Block) => {
    const step = { ArrowLeft: -15, ArrowRight: 15 }[e.key];
    if (!step || !canMove(block.item)) return;
    e.preventDefault();
    void moveItem(block, movedTo(block, block.start + step, 1));
  };

  const planned = plannedMinutes(blocks);
  /** A task keeps its category's colour, everything else always gets the same one. */
  const toneOf = ({ item }: Block): Tone => {
    const task = item.taskId && tasks.find((t) => t.id === item.taskId);
    return task ? categoryTone(task.category) : toneFor(item.title);
  };
  /** What is left of a part of the day. */
  const roomIn = (row: Row): string => {
    const until = Math.min(row.end, PLAN_UNTIL);
    if (minute >= until) return 'Done';
    const free = freeMinutes(blocks, Math.max(minute, row.start), until);
    return free ? `${formatMinutes(free)} free` : 'Full';
  };

  if (isMobile) {
    return (
      <div className="flex flex-col gap-3">
        <div className="tendly-card p-4 flex flex-col gap-3">
          <PlanButtons day={day} />
          <FullNotice tasks={left} />
        </div>
        <DayPlanCard
          date={day.today}
          limit={6}
          action={<button type="button" onClick={() => navigate('/day')} className="btn btn-secondary btn-sm">Open My Day</button>}
        />
      </div>
    );
  }

  const chips = allChips ? todo : todo.slice(0, MAX_CHIPS);

  return (
    <section className="tendly-card p-5 flex flex-col gap-4 min-w-0" aria-label="Your day" data-no-swipe>
      <CardHead
        icon={CalendarClock}
        tone="blue"
        title="Your day"
        subtitle={planned ? `${formatMinutes(planned)} planned. Drag a block to move it.` : 'Nothing has a time yet. Drag a task in, or let the app place them.'}
      >
        <PlanButtons day={day} />
      </CardHead>

      {todo.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Tasks without a time">
          <span className="text-[13px] font-semibold text-foreground mr-1 tabular-nums">{todo.length} to plan</span>
          {chips.map((task) => {
            const fit = day.fits.find((p) => p.task.id === task.id);
            return (
              <button
                key={task.id}
                type="button"
                className="plan-chip"
                data-tone={categoryTone(task.category)}
                title={fit ? `Drag it into the day, or press to place it at ${clockOf(fit.start)}` : 'Drag it into the day'}
                onPointerDown={(e) => begin(e, { kind: 'task', task, span: null, x: 0, y: 0 })}
                onClick={(e) => {
                  if (endsDrag(e)) return;
                  if (fit) placeTask(task, fit.start, fit.end);
                  else tell(`"${task.title}" does not fit in what is left of today.`);
                }}
              >
                <span className="tone-dot" />
                <span className="truncate">{task.title}</span>
                <span className="text-muted-foreground tabular-nums shrink-0">{formatMinutes(estimateMinutes(task))}</span>
              </button>
            );
          })}
          {todo.length > MAX_CHIPS && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAllChips((v) => !v)}>
              {allChips ? 'Show fewer' : `${todo.length - MAX_CHIPS} more`}
            </button>
          )}
        </div>
      )}

      <FullNotice tasks={left} />

      <div className="flex flex-col gap-2">
        {rows.map((row, i) => {
          const inRow = lanes(blocks.filter((b) => b.start < row.end && b.end > row.start));
          const height = Math.max(1, ...inRow.map((l) => l.lane + 1)) * LANE + HOURS + 2;
          const hours = (row.end - row.start) / HOUR;
          const isNow = minute >= row.start && minute < row.end;
          return (
            <div key={row.name} className="day-row" data-tone={row.tone}>
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="tone-icon"><row.icon size={18} /></span>
                <div className="min-w-0">
                  <div className="text-[13.5px] font-semibold text-foreground">{row.name}</div>
                  <div className="text-[12px] text-muted-foreground tabular-nums whitespace-nowrap">{roomIn(row)}</div>
                </div>
              </div>
                <div
                  ref={(el) => { tracks.current[i] = el; }}
                  className="day-track"
                  style={{ height, backgroundSize: `${100 / hours}% 100%` }}
                >
                  {Array.from({ length: hours }, (_, h) => (
                    <span key={h} className="day-hour" aria-hidden="true" style={{ left: `${(h / hours) * 100}%` }}>{(row.start / HOUR + h) % 24}</span>
                  ))}
                  {slots
                    .map((s) => ({ s, at: s.start.getHours() * HOUR + s.start.getMinutes() }))
                    .filter(({ at }) => at >= row.start && at < row.end)
                    .map(({ s, at }) => (
                      <span key={s.prayer} className="day-prayer" style={{ left: `${percent(at, row)}%` }}><span>{s.prayer}</span></span>
                    ))}
                  {inRow.map(({ block, lane }) => {
                    const { item } = block;
                    const movable = canMove(item);
                    const past = item.done || block.end <= minute;
                    const active = !item.done && block.start <= minute && minute < block.end;
                    const held = drag?.kind === 'block' && drag.block.item.key === item.key;
                    return (
                      <div
                        key={item.key}
                        data-tone={toneOf(block)}
                        className={`day-block${past ? ' is-past' : ''}${active ? ' is-current' : ''}${held ? ' is-held' : ''}`}
                        style={{ ...within(row, block), left: `min(${within(row, block).left}, 100% - 26px)`, top: HOURS + lane * LANE, height: LANE - 6, cursor: movable ? 'grab' : 'default' }}
                        onPointerDown={(e) => {
                          if (!movable || (e.target as HTMLElement).closest('[role="checkbox"]')) return;
                          const at = minuteAt(e.clientX, e.clientY) ?? block.start;
                          begin(e, { kind: 'block', block, grab: at - block.start, span: null, x: e.clientX });
                        }}
                      >
                        {item.source !== 'event' && (
                          <button type="button" role="checkbox" aria-checked={item.done} aria-label={`${item.title} done`} className="day-check" onClick={() => void toggleItem(item)}>
                            {item.done && <Check size={11} strokeWidth={3} />}
                          </button>
                        )}
                        <button
                          type="button"
                          className="day-block-text"
                          title={`${item.title}, ${clockOf(block.start)}${item.end ? ` to ${item.end}` : ''}`}
                          aria-label={`${item.title}, ${clockOf(block.start)}${item.end ? ` to ${item.end}` : ''}.${movable ? ' Arrow keys move it by 15 minutes.' : ''}`}
                          onKeyDown={(e) => nudge(e, block)}
                          onClick={(e) => !endsDrag(e) && setOpen(block)}
                          onPointerDown={() => { moved.current = false; }}
                        >
                          <span className={`block truncate text-[13px] font-semibold ${item.done ? 'line-through' : ''}`}>{item.title}</span>
                          <span className="block truncate text-[11.5px] tabular-nums">{clockOf(block.start)}{item.end && ` to ${item.end}`}</span>
                        </button>
                      </div>
                    );
                  })}
                  {drag?.span && drag.span.start < row.end && drag.span.end > row.start && (
                    <div className="day-ghost" style={within(row, drag.span)}>
                      {drag.span.start >= row.start && <span>{clockOf(drag.span.start)}</span>}
                    </div>
                  )}
                  {isNow && <span className="day-now" style={{ left: `${percent(minute, row)}%` }}><span>{clockOf(minute)}</span></span>}
                </div>
            </div>
          );
        })}
      </div>

      {drag?.kind === 'task' && createPortal(
        <div className="plan-chip is-flying" data-tone={toneAt(window.location.pathname)} style={{ transform: `translate(${drag.x + 10}px, ${drag.y + 10}px)` }}>{drag.task.title}</div>,
        document.body
      )}
      {open && <BlockDialog block={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
