// ============================================
// LifeOS — Weekly Review: look back at a week, clear what is left, plan the next
// ============================================

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { format, parseISO, startOfISOWeek } from 'date-fns';
import { Check, CheckSquare, ChevronLeft, ChevronRight, CircleCheck, ListTodo, Moon, PenLine, Repeat, Target, Timer } from 'lucide-react';
import type { Tone } from '../components/layout/navConfig';
import PageBanner from '../components/scene/PageBanner';
import type { UndoToastState } from '../components/ui/BotanicalPrimitives';
import CardHead from '../components/ui/CardHead';
import StatTile from '../components/ui/StatTile';
import { useToastStore } from '../stores/toastStore';
import { useToday } from '../hooks/useToday';
import { describeDue } from '../services/dailyBrief';
import {
  REVIEW_PROMPTS,
  defaultWeekStart,
  findReviewNote,
  formatReview,
  getWeek,
  parseReview,
  reviewTags,
  shiftDays,
  summarizeWeek,
  unfinishedTasks,
  type Review,
} from '../services/weeklyReview';
import { useHabitStore } from '../stores/habitStore';
import { useJournalStore } from '../stores/journalStore';
import { useNoteStore } from '../stores/noteStore';
import { usePomodoroStore } from '../stores/pomodoroStore';
import { usePrayerStore } from '../stores/prayerStore';
import { useTaskStore } from '../stores/taskStore';
import { TaskStatus, type Task } from '../types';

const EMPTY: Review = { wins: '', blockers: '', next: '' };

const PLACEHOLDERS: Record<keyof Review, string> = {
  wins: 'Finished the lab report two days early.',
  blockers: 'Started late most mornings.',
  next: 'Two focus sessions before noon.',
};

const shortDate = (day: string) => format(parseISO(day), 'd MMM');
const hours = (minutes: number) => `${parseFloat((minutes / 60).toFixed(1))}h`;

function compare(now: number, before: number, show: (n: number) => string, basis: string): string {
  if (now === before) return `Same as ${basis}`;
  return `${show(Math.abs(now - before))} ${now > before ? 'more' : 'less'} than ${basis}`;
}

export default function WeeklyReviewPage() {
  const today = useToday();
  const [weekStart, setWeekStart] = useState(() => defaultWeekStart(today));
  const setToast = useToastStore((s) => s.show);

  const sessions = usePomodoroStore((s) => s.sessions);
  const tasks = useTaskStore((s) => s.tasks);
  const updateTask = useTaskStore((s) => s.updateTask);
  const completeTask = useTaskStore((s) => s.completeTask);
  const habits = useHabitStore((s) => s.habits);
  const habitLogs = useHabitStore((s) => s.logs);
  const prayerLogs = usePrayerStore((s) => s.logs);
  const journalEntries = useJournalStore((s) => s.entries);
  const notes = useNoteStore((s) => s.notes);

  const week = useMemo(() => getWeek(weekStart, today), [weekStart, today]);
  const { summary, previous } = useMemo(() => {
    const data = { sessions, tasks, habits, habitLogs, prayerLogs, journalEntries };
    return {
      summary: summarizeWeek(week, data),
      // The same days a week earlier, so a week in progress gets a fair comparison.
      previous: summarizeWeek({ days: week.days.map((day) => shiftDays(day, -7)) }, data),
    };
  }, [week, sessions, tasks, habits, habitLogs, prayerLogs, journalEntries]);
  const unfinished = useMemo(() => unfinishedTasks(tasks, week), [tasks, week]);

  const lastWeekNote = findReviewNote(notes, shiftDays(weekStart, -7));
  const plannedFocus = lastWeekNote ? parseReview(lastWeekNote.content).next : '';

  const nextMonday = shiftDays(format(startOfISOWeek(parseISO(today)), 'yyyy-MM-dd'), 7);
  const basis = week.isCurrent ? 'by this point last week' : 'the week before';

  // --- Unfinished tasks ---
  const [busy, setBusy] = useState(false);

  const attempt = async (work: () => Promise<UndoToastState>) => {
    if (busy) return;
    setBusy(true);
    try {
      setToast(await work());
    } catch (err) {
      console.error('Weekly review task update failed:', err);
      setToast({ id: `error-${Date.now()}`, message: 'Could not save that. Try again.' });
    } finally {
      setBusy(false);
    }
  };

  const reschedule = (list: Task[], dueDate: string) =>
    attempt(async () => {
      const before = list.map((t) => ({ id: t.id, dueDate: t.dueDate }));
      for (const { id } of before) await updateTask(id, { dueDate });
      return {
        id: `moved-${Date.now()}`,
        message: `Moved ${list.length === 1 ? `"${list[0].title}"` : `${list.length} tasks`} to ${
          dueDate === today ? 'today' : format(parseISO(dueDate), 'EEE d MMM')
        }.`,
        onUndo: () =>
          void Promise.all(before.map((t) => updateTask(t.id, { dueDate: t.dueDate }))).catch(() =>
            setToast({ id: `undo-error-${Date.now()}`, message: 'Could not undo that for every task.' })
          ),
      };
    });

  const finish = (task: Task) =>
    attempt(async () => {
      await completeTask(task.id);
      return {
        id: `done-${task.id}`,
        message: `Completed "${task.title}".`,
        // Completing a repeating task already created the next one, so undoing would leave two.
        onUndo: task.recurring
          ? undefined
          : () =>
              void updateTask(task.id, { status: TaskStatus.TODO, completedAt: undefined }).catch(() =>
                setToast({ id: `undo-error-${Date.now()}`, message: 'Could not undo that.' })
              ),
      };
    });

  const stats: { icon: typeof Check; tone: Tone; label: string; value: string; detail: string }[] = [
    {
      icon: Timer,
      tone: 'coral',
      label: 'Focus time',
      value: hours(summary.focusMinutes),
      detail: compare(summary.focusMinutes, previous.focusMinutes, hours, basis),
    },
    {
      icon: CheckSquare,
      tone: 'brand',
      label: 'Tasks done',
      value: String(summary.completedTasks.length),
      detail: compare(summary.completedTasks.length, previous.completedTasks.length, String, basis),
    },
    {
      icon: Repeat,
      tone: 'green',
      label: 'Habits kept',
      value: summary.habitRate === null ? 'None' : `${summary.habitRate}%`,
      detail:
        summary.habitRate === null
          ? `No habits to track ${week.isCurrent ? 'this' : 'that'} week`
          : previous.habitRate === null
            ? 'Nothing earlier to compare'
            : compare(summary.habitRate, previous.habitRate, (n) => `${n} points`, basis),
    },
    {
      icon: Moon,
      tone: 'sky',
      label: 'Prayers',
      value: `${summary.prayers} of ${week.days.length * 5}`,
      detail: compare(summary.prayers, previous.prayers, String, basis),
    },
    {
      icon: PenLine,
      tone: 'pink',
      label: 'Journal days',
      value: `${summary.journalDays} of ${week.days.length}`,
      detail: compare(summary.journalDays, previous.journalDays, String, basis),
    },
  ];

  return (
    <div className="animate-fade-in flex flex-col gap-5 max-md:gap-3.5">
      <PageBanner
        title="Weekly review"
        subtitle={`${week.isCurrent ? 'This week' : week.end === shiftDays(nextMonday, -8) ? 'Last week' : format(parseISO(week.start), 'yyyy')}, ${shortDate(week.start)} to ${shortDate(week.end)}`}
      >
        <button type="button" className="btn btn-icon btn-secondary" aria-label="Previous week" onClick={() => setWeekStart((s) => shiftDays(s, -7))}><ChevronLeft size={18} /></button>
        <button type="button" className="btn btn-icon btn-secondary" aria-label="Next week" disabled={week.isCurrent} onClick={() => setWeekStart((s) => shiftDays(s, 7))}><ChevronRight size={18} /></button>
      </PageBanner>

      {plannedFocus && (
        <section className="tendly-card p-5 flex flex-col gap-3" aria-label="Planned focus">
          <CardHead icon={Target} title="You planned to focus on" />
          <p className="text-[15px] leading-relaxed text-foreground whitespace-pre-wrap">{plannedFocus}</p>
        </section>
      )}

      <section aria-label="Week in numbers" className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 max-lg:[&>*:first-child]:col-span-2">
        {stats.map(({ icon, tone, label, value, detail }) => <StatTile key={label} icon={icon} tone={tone} label={label} value={value} note={detail} />)}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <section className="tendly-card p-5 sm:p-6" aria-label="Still open">
          <CardHead icon={ListTodo} title="Still open" subtitle={unfinished.length > 0 ? `${unfinished.length} due by ${shortDate(week.end)}` : undefined}>
            {unfinished.length > 1 && (
              <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => reschedule(unfinished, nextMonday)}>
                Move all to {format(parseISO(nextMonday), 'EEE d MMM')}
              </button>
            )}
          </CardHead>
          {unfinished.length === 0 ? (
            <p className="mt-3 text-[13.5px] text-muted-foreground">Nothing due {week.isCurrent ? 'this' : 'that'} week is left open.</p>
          ) : (
            <ul className="mt-2 divide-y divide-[var(--line)]">
              {unfinished.map((task) => (
                <li key={task.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
                  <div className="min-w-[140px] flex-1">
                    <div className="text-[14px] font-medium text-foreground break-words">{task.title}</div>
                    <div className="text-[12px] text-muted-foreground">{describeDue(task.dueDate, today)}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {task.dueDate !== today && (
                      <button
                        className="btn btn-secondary btn-sm"
                        disabled={busy}
                        aria-label={`Move ${task.title} to today`}
                        onClick={() => reschedule([task], today)}
                      >
                        Today
                      </button>
                    )}
                    <button
                      className="btn btn-secondary btn-sm"
                      disabled={busy}
                      aria-label={`Move ${task.title} to next Monday`}
                      onClick={() => reschedule([task], nextMonday)}
                    >
                      {format(parseISO(nextMonday), 'EEE d MMM')}
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      disabled={busy}
                      aria-label={`Complete ${task.title}`}
                      onClick={() => finish(task)}
                    >
                      <Check size={13} /> Done
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="tendly-card p-5 sm:p-6" aria-label="Finished">
          <CardHead icon={CircleCheck} tone="green" title="Finished" subtitle={summary.completedTasks.length > 0 ? `${summary.completedTasks.length} ${summary.completedTasks.length === 1 ? 'task' : 'tasks'}` : undefined} />
          {summary.completedTasks.length === 0 ? (
            <p className="mt-3 text-[13.5px] text-muted-foreground">No tasks finished {week.isCurrent ? 'yet this' : 'that'} week.</p>
          ) : (
            <ul className="mt-4 flex flex-col gap-2.5 max-h-[320px] overflow-y-auto">
              {summary.completedTasks.map((task) => (
                <li key={task.id} className="flex items-start gap-2.5 text-[13.5px] text-foreground">
                  <Check size={14} className="mt-[3px] shrink-0" style={{ color: 'var(--green)' }} />
                  <span className="break-words min-w-0">{task.title}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Reflections key={weekStart} weekStart={weekStart} weekEnd={week.end} />

    </div>
  );
}

/** Three prompts that save themselves when the user leaves a box. */
function Reflections({ weekStart, weekEnd }: { weekStart: string; weekEnd: string }) {
  const loaded = useNoteStore((s) => s.loaded);
  const note = useNoteStore((s) => findReviewNote(s.notes, weekStart));
  const [draft, setDraft] = useState<Review | null>(null);
  const [state, setState] = useState<'idle' | 'saving' | 'error'>('idle');
  const review = draft ?? (note ? parseReview(note.content) : EMPTY);

  const latest = useRef(draft);
  latest.current = draft;
  // One save at a time, so two quick edits can never create two notes.
  const queue = useRef<Promise<void>>(Promise.resolve());

  const save = useCallback(() => {
    queue.current = queue.current.then(async () => {
      const current = latest.current;
      if (!current) return;
      const { notes, addNote, updateNote, activeNoteId, setActiveNote } = useNoteStore.getState();
      const existing = findReviewNote(notes, weekStart);
      const content = formatReview(current);
      if (existing ? content === formatReview(parseReview(existing.content)) : content === formatReview(EMPTY)) return;

      setState('saving');
      try {
        if (existing) {
          await updateNote(existing.id, { content });
        } else {
          await addNote({
            title: `Weekly review, ${shortDate(weekStart)} to ${format(parseISO(weekEnd), 'd MMM yyyy')}`,
            content,
            tags: reviewTags(weekStart),
          });
          // addNote also opens the note in Notes, which was not asked for here.
          setActiveNote(activeNoteId);
        }
        setState('idle');
      } catch (err) {
        console.error('Could not save the weekly review:', err);
        setState('error');
      }
    });
  }, [weekStart, weekEnd]);

  // Leaving by keyboard shortcut or browser back never blurs the box.
  useEffect(() => save, [save]);

  return (
    <section className="tendly-card p-5 sm:p-6 flex flex-col gap-5" aria-label="Reflections">
      <CardHead icon={PenLine} tone="pink" title="Reflections">
        <div className="text-[13px] text-muted-foreground tabular-nums" aria-live="polite">
          {state === 'error' ? (
            <span className="inline-flex items-center gap-2" style={{ color: 'var(--color-danger)' }}>
              Not saved.
              <button className="btn btn-secondary btn-sm" onClick={save}>
                Try again
              </button>
            </span>
          ) : state === 'saving' ? (
            'Saving'
          ) : note ? (
            `Saved to Notes ${format(parseISO(note.updatedAt), 'd MMM, HH:mm')}`
          ) : (
            'Saves to Notes as you go'
          )}
        </div>
      </CardHead>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {REVIEW_PROMPTS.map(({ key, heading }) => (
          <label key={key} className="flex flex-col gap-2 text-[13px] font-medium text-foreground">
            {heading}
            <textarea
              className="input font-normal"
              rows={5}
              style={{ height: 'auto', resize: 'vertical', lineHeight: 1.55, paddingTop: 10, paddingBottom: 10 }}
              value={review[key]}
              disabled={!loaded}
              placeholder={PLACEHOLDERS[key]}
              onChange={(e) => setDraft({ ...review, [key]: e.target.value })}
              onBlur={save}
            />
          </label>
        ))}
      </div>
    </section>
  );
}
