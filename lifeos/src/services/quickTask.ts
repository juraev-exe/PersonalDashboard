// ============================================
// LifeOS — Quick task entry: "Submit essay tomorrow !high #university"
// ============================================

import {
  addDays,
  addMonths,
  addWeeks,
  format,
  isValid,
  parse,
  startOfISOWeek,
  startOfMonth,
} from 'date-fns';
import { TaskCategory, TaskPriority, TaskStatus, type Task } from '../types';

export interface QuickTask {
  title: string;
  dueDate?: string;
  priority?: TaskPriority;
  category?: TaskCategory;
  recurringPattern?: 'daily' | 'weekly' | 'monthly';
}

const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const DAY = `(?:${WEEKDAYS.join('|')})`;
const SHORT_DAY = '(?:mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)';
const MONTH =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

const toKey = (date: Date) => format(date, 'yyyy-MM-dd');
const weekdayIndex = (name: string) => WEEKDAYS.findIndex((d) => d.startsWith(name.slice(0, 3)));

/** The next such weekday, counting today only when `includeToday` is set. */
function upcoming(name: string, today: Date, includeToday: boolean): Date {
  const ahead = (weekdayIndex(name) - ((today.getDay() + 6) % 7) + 7) % 7;
  return addDays(today, ahead === 0 && !includeToday ? 7 : ahead);
}

function dayAndMonth(day: string, month: string, year: string | undefined, today: Date): string | null {
  const build = (y: number) => {
    const date = parse(`${y}-${MONTHS.indexOf(month.slice(0, 3)) + 1}-${day}`, 'yyyy-M-d', today);
    return isValid(date) ? toKey(date) : null;
  };
  if (year) return build(Number(year));
  const thisYear = build(today.getFullYear());
  return thisYear && thisYear < toKey(today) ? build(today.getFullYear() + 1) : thisYear;
}

type Match = Pick<QuickTask, 'dueDate' | 'recurringPattern' | 'priority'>;
type Rule = [pattern: string, read: (groups: string[], today: Date) => Match | null];

/** Phrases read from the end of the text, so "Prepare Friday report" keeps its Friday. */
const TRAILING_RULES: Rule[] = (
  [
    ['(urgent|high|medium|low) priority', ([p]) => ({ priority: p as TaskPriority })],
    [
      `every (${DAY}|${SHORT_DAY})`,
      ([d], today) => ({ recurringPattern: 'weekly', dueDate: toKey(upcoming(d, today, true)) }),
    ],
    ['(?:daily|every ?day)', () => ({ recurringPattern: 'daily' })],
    ['(?:weekly|every week)', () => ({ recurringPattern: 'weekly' })],
    ['(?:monthly|every month)', () => ({ recurringPattern: 'monthly' })],
    ['(?:(?:by|due) )?today', (_, today) => ({ dueDate: toKey(today) })],
    ['(?:(?:by|due) )?tomorrow', (_, today) => ({ dueDate: toKey(addDays(today, 1)) })],
    ['(?:(?:by|due) )?next week', (_, today) => ({ dueDate: toKey(addWeeks(startOfISOWeek(today), 1)) })],
    ['(?:(?:by|due) )?next month', (_, today) => ({ dueDate: toKey(addMonths(startOfMonth(today), 1)) })],
    [
      `(?:(?:by|on|due) )?next (${DAY}|${SHORT_DAY})`,
      ([d], today) => ({ dueDate: toKey(addDays(startOfISOWeek(today), 7 + weekdayIndex(d))) }),
    ],
    [`(?:(?:by|on|due) )?(${DAY})`, ([d], today) => ({ dueDate: toKey(upcoming(d, today, false)) })],
    // Short names are also words ("sun", "sat"), so they need "on", "by" or "due".
    [`(?:by|on|due) (${SHORT_DAY})`, ([d], today) => ({ dueDate: toKey(upcoming(d, today, false)) })],
    [
      '(?:due )?in (\\d{1,3}|an?) (day|week|month)s?',
      ([n, unit], today) => {
        const count = Number(n) || 1;
        const add = unit === 'day' ? addDays : unit === 'week' ? addWeeks : addMonths;
        return { dueDate: toKey(add(today, count)) };
      },
    ],
    [
      '(?:(?:by|on|due) )?(\\d{4}-\\d{2}-\\d{2})',
      ([iso], today) => (isValid(parse(iso, 'yyyy-MM-dd', today)) ? { dueDate: iso } : null),
    ],
    [
      `(?:(?:by|on|due) )?(\\d{1,2})(?:st|nd|rd|th)? (${MONTH})(?: (\\d{4}))?`,
      ([d, m, y], today) => {
        const dueDate = dayAndMonth(d, m, y, today);
        return dueDate ? { dueDate } : null;
      },
    ],
    [
      `(?:(?:by|on|due) )?(${MONTH}) (\\d{1,2})(?:st|nd|rd|th)?(?:,? (\\d{4}))?`,
      ([m, d, y], today) => {
        const dueDate = dayAndMonth(d, m, y, today);
        return dueDate ? { dueDate } : null;
      },
    ],
  ] satisfies Rule[]
);

const COMPILED = TRAILING_RULES.map(([pattern, read]) => ({
  regex: new RegExp(`(?:^|\\s)${pattern}$`, 'i'),
  read,
}));

const TIME_TAIL = /\sat \d{1,2}(?::\d{2})?(?: ?[ap]m)?$/i;

/** "#uni" matches University. A tag that fits no category, or several, stays in the title. */
function findCategory(tag: string): TaskCategory | undefined {
  if (tag.length < 3) return undefined;
  const matches = Object.values(TaskCategory).filter((c) => c.toLowerCase().startsWith(tag.toLowerCase()));
  return matches.length === 1 ? matches[0] : undefined;
}

export function parseQuickTask(text: string, today: Date = new Date()): QuickTask {
  const original = text.trim().replace(/\s+/g, ' ');
  const found: Omit<QuickTask, 'title'> = {};

  let rest = original
    .split(' ')
    .filter((word) => {
      const priority = /^!(urgent|high|medium|low)$/i.exec(word)?.[1].toLowerCase() as TaskPriority | undefined;
      if (priority && !found.priority) {
        found.priority = priority;
        return false;
      }
      const category = word.startsWith('#') ? findCategory(word.slice(1)) : undefined;
      if (category && !found.category) {
        found.category = category;
        return false;
      }
      return true;
    })
    .join(' ');

  // "tomorrow at 5pm": set the time aside so the date before it is still found.
  const time = TIME_TAIL.exec(rest)?.[0] ?? '';
  rest = rest.slice(0, rest.length - time.length);

  // Phrases can be stacked ("monthly on 1 jan"), so read until none is left.
  for (let again = true; again; ) {
    again = false;
    for (const { regex, read } of COMPILED) {
      const match = regex.exec(rest);
      const result = match && read(match.slice(1).map((g) => g?.toLowerCase()), today);
      if (!match || !result) continue;
      if (Object.keys(result).some((key) => found[key as keyof Match] !== undefined)) continue;
      Object.assign(found, result);
      rest = rest.slice(0, match.index).trim();
      again = true;
      break;
    }
  }

  const leading = !found.dueDate && /^(today|tomorrow)\s+(?=\S)/i.exec(rest);
  if (leading) {
    found.dueDate = toKey(addDays(today, leading[1].toLowerCase() === 'today' ? 0 : 1));
    rest = rest.slice(leading[0].length);
  }

  if (!rest) return { title: original };
  // A repeating task needs a first day.
  if (found.recurringPattern && !found.dueDate) found.dueDate = toKey(today);
  return { title: rest + time, ...found };
}

/** A complete new task, using `defaults` for whatever was not typed. */
export function toTaskData(
  quick: QuickTask,
  defaults: Partial<Pick<Task, 'dueDate' | 'category'>> = {}
): Omit<Task, 'id' | 'createdAt'> {
  return {
    title: quick.title,
    description: '',
    status: TaskStatus.TODO,
    priority: quick.priority ?? TaskPriority.MEDIUM,
    category: quick.category ?? defaults.category ?? TaskCategory.PERSONAL,
    dueDate: quick.dueDate ?? defaults.dueDate,
    recurring: quick.recurringPattern !== undefined,
    recurringPattern: quick.recurringPattern,
  };
}
