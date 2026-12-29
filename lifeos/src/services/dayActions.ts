// ============================================
// LifeOS — What the buttons on the home page do with the day
// ============================================

import { addDays, format } from 'date-fns';
import { getPrayerPreferences } from '../hooks/usePrayerTimes';
import { useCalendarStore } from '../stores/calendarStore';
import { useDayStore } from '../stores/dayStore';
import { useFinanceStore, type Transaction } from '../stores/financeStore';
import { usePomodoroStore } from '../stores/pomodoroStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useTaskStore } from '../stores/taskStore';
import { useToastStore } from '../stores/toastStore';
import { useUpkeepStore } from '../stores/upkeepStore';
import { TaskStatus, TimerMode, type DayEntry, type Task, type UpkeepItem } from '../types';
import { mergeGoogleEvents } from '../utils/calendarEvents';
import { describeDue } from './dailyBrief';
import { parseCommand } from './dayCommand';
import { buildSchedule, entriesOf, formatMinutes, GLASS_ML, type ScheduleItem } from './dayLog';
import {
  clockOf,
  estimateMinutes,
  planTasks,
  PRAYER_BLOCK,
  runLate,
  tasksToPlan,
  toBlocks,
  whatsOn,
  type Block,
  type Span,
} from './dayPlanner';
import { startFocusOnTask } from './focusTask';
import { getPrayerSlots, type PrayerSlot } from './prayerTimes';
import { parseCapture } from './quickCapture';
import { saveCapture } from './saveCapture';
import { setTopThree, topThree } from './topThree';
import { nextUpkeepDate } from './upkeep';

const toKey = (date: Date) => format(date, 'yyyy-MM-dd');
const minuteOf = (date: Date) => date.getHours() * 60 + date.getMinutes();
const things = (count: number, one: string) => `${count} ${count === 1 ? one : `${one}s`}`;

const say = (message: string, onUndo?: () => void, warning = false) =>
  useToastStore.getState().show({ id: `day-${Date.now()}-${Math.random()}`, message, onUndo, warning });

const sayFailed = (what: string) => (error: unknown) => {
  console.error(`${what}:`, error);
  say(`${what}. Try again.`, undefined, true);
};

/** The start of each prayer is kept free. */
export const prayerSpans = (slots: PrayerSlot[]): Span[] =>
  slots.map((s) => ({ start: minuteOf(s.start), end: minuteOf(s.start) + PRAYER_BLOCK }));

/** Today as it stands, read straight from the stores. */
function readDay(now: Date) {
  const date = toKey(now);
  const { events, googleEvents } = useCalendarStore.getState();
  const { tasks } = useTaskStore.getState();
  const items = buildSchedule(date, useDayStore.getState().entries, mergeGoogleEvents(events, googleEvents), tasks);
  const blocks = toBlocks(items);
  const prayers = prayerSpans(getPrayerSlots(now, getPrayerPreferences(useSettingsStore.getState())));
  return { date, minute: minuteOf(now), items, blocks, prayers, todo: tasksToPlan(tasks, items, topThree(date), date) };
}

/** Puts entries back as they were. */
function restore(entries: DayEntry[]) {
  const { updateEntry } = useDayStore.getState();
  for (const { id, startTime, endTime, deleted } of entries) updateEntry(id, { startTime, endTime, deleted: deleted ?? false });
}

/** Gives today's open tasks a time in the free gaps. */
export function planMyDay(now = new Date()): string {
  const { date, minute, blocks, prayers, todo } = readDay(now);
  if (todo.length === 0) return 'Every task for today already has a time.';
  const { placed, left } = planTasks(todo, [...blocks, ...prayers], minute);
  if (placed.length === 0) return `Today is full. ${things(left.length, 'task')} still to place.`;
  const added = useDayStore.getState().addEntries(
    placed.map(({ task, start, end }) => ({
      kind: 'plan', date, title: task.title, taskId: task.id, startTime: clockOf(start), endTime: clockOf(end),
    }))
  );
  const message = `Planned ${things(placed.length, 'task')}.${left.length ? ` ${left.length} did not fit today.` : ''}`;
  say(message, () => added.forEach((e) => useDayStore.getState().updateEntry(e.id, { deleted: true })));
  return message;
}

/** Gives one task a time today. */
export function placeTask(task: Task, start: number, end: number, now = new Date()) {
  const { addEntries, updateEntry } = useDayStore.getState();
  const [entry] = addEntries([
    { kind: 'plan', date: toKey(now), title: task.title, taskId: task.id, startTime: clockOf(start), endTime: clockOf(end) },
  ]);
  say(`"${task.title}" at ${clockOf(start)}.`, () => updateEntry(entry.id, { deleted: true }));
}

export function runningLate(minutes: number, now = new Date()): string {
  const { minute, blocks, prayers } = readDay(now);
  const { moves, left } = runLate(blocks, prayers.filter((p) => p.end > minute), minute, minutes);
  const rest = left.length ? ` ${things(left.length, 'item')} no longer ${left.length === 1 ? 'fits' : 'fit'} today.` : '';
  if (moves.length === 0) return `Nothing on your plan could move.${rest || ' Fixed times stay where they are.'}`;
  const { entries, updateEntry } = useDayStore.getState();
  const before = entries.filter((e) => moves.some((m) => m.id === e.id));
  for (const { id, start, end } of moves) updateEntry(id, { startTime: clockOf(start), endTime: clockOf(end) });
  const message = `Moved ${things(moves.length, 'item')} by ${formatMinutes(minutes)}. Fixed times stay where they are.${rest}`;
  say(message, () => restore(before));
  return message;
}

/** Calendar copies from Google are read-only here, and an event over several days has no single place to drop it. */
export function canMove(item: ScheduleItem): boolean {
  if (item.source !== 'event') return true;
  const event = useCalendarStore.getState().events.find((e) => e.id === item.id);
  return Boolean(event && item.start && item.end !== '24:00' && (event.endDate ?? event.date) === event.date);
}

/** Something without an end stays without one, unless `hasEnd` says otherwise. */
export async function moveItem({ item }: Block, { start, end }: Span, hasEnd = Boolean(item.end)): Promise<void> {
  const next = { startTime: clockOf(start), endTime: hasEnd ? clockOf(end) : undefined };
  if (item.start === next.startTime && item.end === (next.endTime ?? '')) return;
  const done = item.start === next.startTime ? `"${item.title}" now ends at ${next.endTime ?? 'any time'}.` : `"${item.title}" moved to ${next.startTime}.`;
  if (item.source === 'plan') {
    const { entries, updateEntry } = useDayStore.getState();
    const before = entries.filter((e) => e.id === item.id);
    updateEntry(item.id, next);
    say(done, () => restore(before));
    return;
  }
  const { events, updateEvent } = useCalendarStore.getState();
  const before = events.find((e) => e.id === item.id);
  if (!before) return;
  try {
    await updateEvent(item.id, next);
    say(done, () => {
      updateEvent(item.id, { startTime: before.startTime, endTime: before.endTime }).catch(sayFailed('Could not undo that'));
    });
  } catch (error) {
    sayFailed(`"${item.title}" was not moved`)(error);
  }
}

/** Ticks an item off, or takes the tick away. A planned task and its task always agree. */
export async function toggleItem(item: ScheduleItem): Promise<void> {
  const { tasks, completeTask, updateTask } = useTaskStore.getState();
  const task = tasks.find((t) => t.id === item.taskId);
  if (item.source === 'plan') useDayStore.getState().updateEntry(item.id, { done: !item.done });
  if (!task) return;
  try {
    if (item.done) await updateTask(task.id, { status: TaskStatus.TODO, completedAt: undefined });
    else await completeTask(task.id);
  } catch (error) {
    if (item.source === 'plan') useDayStore.getState().updateEntry(item.id, { done: item.done });
    sayFailed(`"${item.title}" was not updated`)(error);
  }
}

/** Finishes a task and offers to take it back. */
export async function finishTask(task: Task): Promise<void> {
  const { completeTask, updateTask } = useTaskStore.getState();
  try {
    await completeTask(task.id);
    say(`Completed "${task.title}".`, () => {
      updateTask(task.id, { status: TaskStatus.TODO, completedAt: undefined }).catch(sayFailed('Could not undo that'));
    });
  } catch (error) {
    sayFailed(`"${task.title}" was not updated`)(error);
  }
}

/** Moves tasks to tomorrow and takes them off today's plan and top three. */
export async function moveToTomorrow(tasks: Task[], now = new Date()): Promise<void> {
  const { updateTask } = useTaskStore.getState();
  const today = toKey(now);
  const tomorrow = toKey(addDays(now, 1));
  const planned = entriesOf(useDayStore.getState().entries, 'plan', today);
  const moved: Task[] = [];
  const removed: DayEntry[] = [];
  let error: unknown;
  for (const task of tasks) {
    try {
      await updateTask(task.id, { dueDate: tomorrow });
    } catch (e) {
      error = e;
      continue;
    }
    moved.push(task);
    for (const entry of planned.filter((e) => e.taskId === task.id)) {
      removed.push(entry);
      useDayStore.getState().updateEntry(entry.id, { deleted: true });
    }
  }
  const starred = topThree(today);
  const unstarred = moved.map((t) => t.id).filter((id) => starred.includes(id));
  const kept = starred.filter((id) => !unstarred.includes(id));
  if (unstarred.length > 0) setTopThree(today, kept);
  if (error) return sayFailed(`${things(tasks.length - moved.length, 'task')} could not be moved`)(error);
  if (moved.length === 0) return;
  say(`Moved ${things(moved.length, 'task')} to tomorrow.`, () => {
    restore(removed);
    // Stars set since then stay.
    const now = topThree(today);
    if (unstarred.length > 0) setTopThree(today, now.join() === kept.join() ? starred : [...new Set([...now, ...unstarred])]);
    Promise.all(moved.map((t) => updateTask(t.id, { dueDate: t.dueDate }))).catch(sayFailed('Could not undo that for every task'));
  });
}

/** The day's total, as read off a phone or watch. It replaces what was entered before. */
export function setSteps(steps: number, now = new Date()) {
  const date = toKey(now);
  const { entries, addEntries, updateEntry } = useDayStore.getState();
  const known = entriesOf(entries, 'steps', date)[0];
  if (known) updateEntry(known.id, { amount: steps });
  else addEntries([{ kind: 'steps', date, amount: steps }]);
}

export function logPages(pages: number, now = new Date()) {
  const { addEntries, updateEntry } = useDayStore.getState();
  const title = useSettingsStore.getState().currentBook?.title ?? '';
  const [entry] = addEntries([{ kind: 'reading', date: toKey(now), amount: pages, title }]);
  say(`Read ${things(pages, 'page')}${title ? ` of "${title}"` : ''}.`, () => updateEntry(entry.id, { deleted: true }));
}

function drink(glasses: number, now: Date) {
  const { addEntries, updateEntry } = useDayStore.getState();
  const [entry] = addEntries([{ kind: 'water', date: toKey(now), amount: glasses * GLASS_ML }]);
  say(`Added ${glasses === 1 ? 'a glass' : `${glasses} glasses`} of water.`, () => updateEntry(entry.id, { deleted: true }));
}

const finishing = new Set<string>();

/** Moves it to its next date. Paying a bill also goes into Finance. */
export async function finishUpkeep(item: UpkeepItem, now = new Date()): Promise<void> {
  // A second press while the expense is being saved would pay the bill twice.
  if (finishing.has(item.id)) return;
  finishing.add(item.id);
  const { put, remove } = useUpkeepStore.getState();
  const { addTransaction, deleteTransaction } = useFinanceStore.getState();
  const today = toKey(now);
  const removeExpense = (id: string) => deleteTransaction(id).catch(sayFailed('Could not remove the expense from Finance'));
  let paid: Transaction | undefined;
  try {
    if (item.kind === 'bill' && item.amount) {
      paid = await addTransaction({ type: 'expense', amount: item.amount, category: 'Rent & Bills', description: item.title, date: today });
    }
    const nextDate = nextUpkeepDate(item, today);
    if (nextDate) put({ ...item, nextDate });
    else remove(item.id);
    const done = item.kind === 'bill' ? `Paid "${item.title}"` : `Done: "${item.title}"`;
    say(`${done}${nextDate ? `. Next on ${format(new Date(`${nextDate}T00:00`), 'd MMM')}` : ''}.`, () => {
      put(item);
      if (paid) void removeExpense(paid.id);
    });
  } catch (error) {
    sayFailed(`"${item.title}" was not updated`)(error);
    // The bill still counts as open, so paying it again would add a second expense.
    if (paid) await removeExpense(paid.id);
  } finally {
    finishing.delete(item.id);
  }
}

/** Starts a focus session. Says so when one is already going. */
export function focusOn(task: Task | undefined, name = ''): string {
  const timer = usePomodoroStore.getState();
  if (timer.isRunning || timer.isPaused) return 'A timer is already going. Stop it first.';
  if (task) startFocusOnTask(task);
  else {
    timer.setMode(TimerMode.FOCUS);
    timer.setNotes(name);
    timer.startTimer(useSettingsStore.getState().pomodoroPreset.focusMinutes * 60);
  }
  const what = task?.title ?? name;
  return what ? `Focusing on "${what}".` : 'Focus started.';
}

export interface Reply {
  text: string;
  choices?: { label: string; run: () => string | void }[];
}

export const LATE_CHOICES = [15, 30, 45, 60];

/** The one whose title fits the words best. */
function match<T extends { title: string }>(list: T[], what: string): T | undefined {
  const wanted = what.toLowerCase();
  const title = (item: T) => item.title.toLowerCase();
  return (
    list.find((i) => title(i) === wanted) ??
    list.find((i) => title(i).startsWith(wanted)) ??
    list.find((i) => title(i).includes(wanted))
  );
}

function whatFirst(now: Date): Reply {
  const { date, minute, blocks, todo } = readDay(now);
  const { current, next } = whatsOn(blocks, minute);
  if (current) return { text: `"${current.item.title}" is on until ${clockOf(current.end)}.` };
  const task = todo[0];
  const soon = next && `"${next.item.title}" starts at ${clockOf(next.start)}`;
  if (!task) return { text: soon ? `Nothing until ${soon.replace(' starts', ', which starts')}.` : 'Nothing is waiting for you today.' };
  const why = topThree(date).includes(task.id) ? 'One of your top three' : describeDue(task.dueDate, date);
  return {
    text: `Start with "${task.title}". ${why}, about ${formatMinutes(estimateMinutes(task))}.${soon ? ` ${soon}.` : ''}`,
    choices: [{ label: 'Start focus', run: () => focusOn(task) }],
  };
}

/** Does what was typed or said. Anything that is not a command is saved as a task, event, expense or note. */
export async function askDay(text: string, closeDay: () => void, now = new Date()): Promise<Reply | null> {
  const command = parseCommand(text);
  switch (command?.kind) {
    case 'plan':
      return { text: planMyDay(now) };
    case 'late':
      if (command.minutes) return { text: runningLate(command.minutes, now) };
      return {
        text: 'How late are you?',
        choices: LATE_CHOICES.map((m) => ({ label: formatMinutes(m), run: () => runningLate(m) })),
      };
    case 'first':
      return whatFirst(now);
    case 'close':
      closeDay();
      return null;
    case 'move': {
      const { blocks, todo } = readDay(now);
      const block = match(blocks.filter((b) => !b.item.done).map((b) => ({ ...b, title: b.item.title })), command.what);
      if (block) {
        if (!canMove(block.item)) return { text: `"${block.title}" is fixed. Change it where it comes from.` };
        const length = block.end - block.start;
        if (command.start + length >= 1440) return { text: `"${block.title}" would run past midnight.` };
        await moveItem(block, { start: command.start, end: command.start + length });
        return null;
      }
      const task = match(todo, command.what);
      if (!task) return { text: `Nothing called "${command.what}" is on today.` };
      placeTask(task, command.start, Math.min(command.start + estimateMinutes(task), 1439), now);
      return null;
    }
    case 'focus': {
      const open = useTaskStore.getState().tasks.filter((t) => t.status !== TaskStatus.COMPLETED);
      return { text: focusOn(match(open, command.what), command.what) };
    }
    case 'water':
      drink(command.glasses, now);
      return null;
    case 'steps':
      setSteps(command.steps, now);
      return { text: `${command.steps.toLocaleString()} steps today.` };
    case 'reading':
      logPages(command.pages, now);
      return null;
  }
  const parsed = parseCapture(text, now);
  if (!parsed) return null;
  const { capture } = parsed;
  // Typed on today's page, so a task without a date is for today.
  await saveCapture(capture.kind === 'task' && !capture.dueDate ? { ...capture, dueDate: toKey(now) } : capture);
  return null;
}
