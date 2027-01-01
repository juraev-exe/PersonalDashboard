// ============================================
// LifeOS — Quick capture: one sentence in, one item out
// ============================================
// Pure text parsing. The caller always shows the result before it is saved, so
// a wrong guess costs a glance, not a wrong record. Words that are not
// understood stay in the title: nothing typed is ever silently dropped.

import { addDays, addMonths, addWeeks, format, isValid, parseISO, startOfMonth, startOfWeek } from 'date-fns';
import { TaskCategory, TaskPriority } from '../types';
import { guessFinanceCategory } from '../data/financeCategories';
import { money } from './money';

export interface TaskCapture {
  kind: 'task';
  title: string;
  dueDate?: string;
  /** Left out when the text does not say. */
  priority?: TaskPriority;
  category?: TaskCategory;
  recurringPattern?: 'daily' | 'weekly' | 'monthly';
}

export interface EventCapture {
  kind: 'event';
  title: string;
  date: string;
  startTime: string;
  endTime?: string;
}

export interface TransactionCapture {
  kind: 'transaction';
  type: 'income' | 'expense';
  amount: number;
  category: string;
  description: string;
  date: string;
}

export interface NoteCapture {
  kind: 'note';
  title: string;
  content: string;
}

export type Capture = TaskCapture | EventCapture | TransactionCapture | NoteCapture;

type Daypart = 'morning' | 'afternoon' | 'evening' | 'night';

const DAYPART = '(morning|afternoon|evening|night)';
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const WEEKDAY = `(${WEEKDAYS.join('|')})`;
const WEEKDAY_SHORT = '(sun|mon|tues?|wed|thu(?:rs?)?|fri|sat)';
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH =
  '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
/** What may follow a bare weekday that is a date, so "Prepare Friday report" keeps its name. */
const DAY_ENDS = `(?=\\s*(?:$|[,.;:!#]|\\d|(?:at|from|for|with|in|on|by|to|about|before|after|every)\\b|${DAYPART.replace('(', '(?:')}\\b))`;
const LEAD = '(?:due\\s+)?(?:(?:on|by|for)\\s+)?';
const NUMBER_WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };

const toKey = (date: Date) => format(date, 'yyyy-MM-dd');
const pad = (n: number) => String(n).padStart(2, '0');
const tidy = (text: string) =>
  text
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?]+)(?=\s|$)/g, '$1')
    .replace(/^[\s,;:.-]+|[\s,;:-]+$/g, '');

/** `text` without the match, optionally with something in its place. */
const cut = (text: string, match: RegExpExecArray, replacement = '') =>
  `${text.slice(0, match.index)} ${replacement} ${text.slice(match.index + match[0].length)}`;

const weekdayIndex = (word: string) => WEEKDAYS.findIndex((d) => d.startsWith(word.toLowerCase().slice(0, 3)));

/** A real calendar day, or null for things like 31 February. */
function calendarDay(year: number, month: number, day: number): Date | null {
  const date = new Date(year, month, day);
  return date.getMonth() === month && date.getDate() === day ? date : null;
}

interface FoundDate {
  date: string;
  rest: string;
  daypart?: Daypart;
}

/**
 * The first date in the text. `lean` decides what an ambiguous day such as
 * "friday" means: the coming one for plans, the last one for spending.
 */
function findDate(text: string, now: Date, lean: 'future' | 'past'): FoundDate | null {
  const today = parseISO(toKey(now));
  const past = lean === 'past';

  const rules: [pattern: string, resolve: (m: RegExpExecArray) => Date | null][] = [
    [`${LEAD}(\\d{4}-\\d{2}-\\d{2})`, (m) => (isValid(parseISO(m[1])) ? parseISO(m[1]) : null)],
    [`${LEAD}(?:the )?day after tomorrow`, () => addDays(today, 2)],
    [`${LEAD}(?:tomorrow|tmrw|tmr)`, () => addDays(today, 1)],
    [`${LEAD}today`, () => today],
    ['tonight', () => today],
    [`this(?= ${DAYPART}\\b)`, () => today],
    ...(past ? ([['yesterday', () => addDays(today, -1)]] as typeof rules) : []),
    [
      '(?:due )?in (\\d{1,3}|an?|one|two|three|four|five|six|seven) (day|week|month)s?',
      (m) => {
        const n = NUMBER_WORDS[m[1].toLowerCase()] ?? Number(m[1]);
        const unit = m[2].toLowerCase();
        return unit === 'day' ? addDays(today, n) : unit === 'week' ? addWeeks(today, n) : addMonths(today, n);
      },
    ],
    [
      `${LEAD}next (?:${WEEKDAY}|${WEEKDAY_SHORT})`,
      (m) => addDays(startOfWeek(addWeeks(today, 1), { weekStartsOn: 1 }), (weekdayIndex(m[1] ?? m[2]) + 6) % 7),
    ],
    [`${LEAD}next week`, () => startOfWeek(addWeeks(today, 1), { weekStartsOn: 1 })],
    [`${LEAD}next month`, () => startOfMonth(addMonths(today, 1))],
    [
      // Short names only after a preposition, so "sat exam" and "sun cream" survive.
      `(?:(?:on|by|for|this|last|due) (?:(?:on|by|this|last) )?${WEEKDAY}|(?:on|by|this|last|due) ${WEEKDAY_SHORT}|${WEEKDAY}\\b${DAY_ENDS})`,
      (m) => {
        const ahead = (weekdayIndex(m[1] ?? m[2] ?? m[3]) - today.getDay() + 7) % 7 || 7;
        return addDays(today, past || /\blast\b/i.test(m[0]) ? ahead - 7 || -7 : ahead);
      },
    ],
    [`${LEAD}${MONTH} (\\d{1,2})(?:st|nd|rd|th)?(?:,? (\\d{4}))?`, (m) => namedDay(m[1], m[2], m[3])],
    [`${LEAD}(\\d{1,2})(?:st|nd|rd|th)? (?:of )?${MONTH}(?: (\\d{4}))?`, (m) => namedDay(m[2], m[1], m[3])],
    [
      '(?:due )?(?:on|by) the (\\d{1,2})(?:st|nd|rd|th)',
      (m) => {
        const direction = past ? -1 : 1;
        for (let i = 0; i < 12; i++) {
          const month = new Date(today.getFullYear(), today.getMonth() + i * direction, 1);
          const day = calendarDay(month.getFullYear(), month.getMonth(), Number(m[1]));
          if (day && (past ? day <= today : day >= today)) return day;
        }
        return null;
      },
    ],
  ];

  function namedDay(monthName: string, day: string, year?: string): Date | null {
    const month = MONTHS.indexOf(monthName.toLowerCase().slice(0, 3));
    if (year) return calendarDay(Number(year), month, Number(day));
    const date = calendarDay(today.getFullYear(), month, Number(day));
    if (!date) return null;
    if (past && date > today) return calendarDay(today.getFullYear() - 1, month, Number(day));
    if (!past && date < today) return calendarDay(today.getFullYear() + 1, month, Number(day));
    return date;
  }

  for (const [pattern, resolve] of rules) {
    const match = new RegExp(`\\b${pattern}\\b(?: ${DAYPART}\\b)?`, 'i').exec(text);
    if (!match) continue;
    const date = resolve(match);
    if (!date) continue;
    // The part of day is always the last group.
    const spoken = match[match.length - 1]?.toLowerCase() as Daypart | undefined;
    const isTonight = match[0].toLowerCase().startsWith('tonight');
    return { date: toKey(date), rest: cut(text, match), daypart: spoken ?? (isTonight ? 'night' : undefined) };
  }
  return null;
}

/** 24-hour value of a spoken hour, or null when it is not a time. */
function toHour(hour: number, meridiem: string | undefined, daypart?: Daypart): number | null {
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    return (hour % 12) + (meridiem.toLowerCase() === 'pm' ? 12 : 0);
  }
  if (hour > 23) return null;
  if (hour === 0 || hour > 12) return hour;
  if (daypart === 'morning') return hour % 12;
  if (daypart) return (hour % 12) + 12;
  // Without am or pm, 1 to 6 is far more often the afternoon.
  return hour <= 6 ? hour + 12 : hour;
}

interface FoundTime {
  startTime: string;
  endTime?: string;
  rest: string;
}

function findTime(text: string, daypart?: Daypart): FoundTime | null {
  const at = (hour: number, minutes?: string) => `${pad(hour)}:${minutes ?? '00'}`;
  // "by 5pm" is a deadline, not an appointment, so it stays in the title.
  const isDeadline = (m: RegExpExecArray) => /\b(?:by|before|until|till|after|due)\s*$/i.test(text.slice(0, m.index));

  const range =
    /(\bfrom |\bat )?\b(\d{1,2})(?::([0-5]\d))?\s*(am|pm)?\s*(?:-|–|\bto\b|\buntil\b|\btill\b)\s*(\d{1,2})(?::([0-5]\d))?\s*(am|pm)?\b/i.exec(text);
  // "chapters 5-6" is not a time: something has to say it is one.
  if (range && (range[1] || range[3] || range[6] || range[4] || range[7]) && !isDeadline(range)) {
    const end = toHour(Number(range[5]), range[7], daypart);
    let start = toHour(Number(range[2]), range[4] ?? range[7], daypart);
    const minutes = (h: number, m?: string) => h * 60 + Number(m ?? 0);
    if (start !== null && end !== null) {
      // "11-1pm" starts in the morning.
      if (!range[4] && range[7] && minutes(start, range[3]) >= minutes(end, range[6])) {
        start = toHour(Number(range[2]), 'am') ?? start;
      }
      const finish = !range[7] && minutes(end, range[6]) <= minutes(start, range[3]) && end < 12 ? end + 12 : end;
      return { startTime: at(start, range[3]), endTime: at(finish, range[6]), rest: cut(text, range) };
    }
  }

  const singles: [pattern: RegExp, read: (m: RegExpExecArray) => string | null][] = [
    [
      /(?:\bat\s+)?\b(\d{1,2})(?::([0-5]\d))?\s*(am|pm)\b/i,
      (m) => {
        const hour = toHour(Number(m[1]), m[3]);
        return hour === null ? null : at(hour, m[2]);
      },
    ],
    [
      /(?:\bat\s+)?\b(\d{1,2}):([0-5]\d)\b/i,
      (m) => {
        // A leading zero means the 24-hour clock.
        const hour = m[1].startsWith('0') ? Number(m[1]) : toHour(Number(m[1]), undefined, daypart);
        return hour === null ? null : at(hour, m[2]);
      },
    ],
    [/\bat\s+noon\b/i, () => '12:00'],
    [
      // A bare "at 5" only where a number of things cannot follow it.
      /\bat\s+(\d{1,2})(?=\s*(?:$|[,.;]|for\b|with\b|in\b|on\b))/i,
      (m) => {
        const hour = toHour(Number(m[1]), undefined, daypart);
        return hour === null ? null : at(hour);
      },
    ],
  ];

  for (const [pattern, read] of singles) {
    const match = pattern.exec(text);
    if (!match || isDeadline(match)) continue;
    const startTime = read(match);
    if (!startTime) continue;

    const rest = cut(text, match);
    const length = /\bfor\s+(half an|\d+(?:\.\d+)?|an?|one|two|three)\s*(hours?|hrs?|h|minutes?|mins?|m)\b/i.exec(rest);
    if (!length) return { startTime, rest };

    const word = length[1].toLowerCase();
    const amount = word === 'half an' ? 0.5 : NUMBER_WORDS[word] ?? Number(word);
    const start = Number(startTime.slice(0, 2)) * 60 + Number(startTime.slice(3));
    const end = start + Math.round(amount * (length[2].toLowerCase().startsWith('h') ? 60 : 1));
    // An event past midnight would need a second date, so its length stays in the title.
    if (end >= 24 * 60 || end <= start) return { startTime, rest };
    return { startTime, endTime: `${pad(Math.floor(end / 60))}:${pad(end % 60)}`, rest: cut(rest, length) };
  }
  return null;
}

function findPriority(text: string): { priority: TaskPriority; rest: string } | null {
  const match =
    /(?:^|\s)!(urgent|high|medium|low)\b/i.exec(text) ??
    /\b(urgent|high|medium|low)[\s-]priority\b/i.exec(text) ??
    /\bpriority (urgent|high|medium|low)\b/i.exec(text) ??
    // Needs the punctuation, so "Urgent care visit" keeps its name.
    /^(urgent)[:,!]/i.exec(text) ??
    /\b(urgent)[.!]*$/i.exec(text);
  return match && { priority: match[1].toLowerCase() as TaskPriority, rest: cut(text, match) };
}

function findRepeat(
  text: string,
  now: Date
): { pattern: 'daily' | 'weekly' | 'monthly'; date?: string; rest: string } | null {
  const daily = new RegExp(`\\bevery(?: ?day| ${DAYPART})\\b`, 'i').exec(text) ?? /\S\s+(daily)$/i.exec(text);
  if (daily) {
    const part = /^every/i.test(daily[0]) ? daily[1] : undefined;
    return { pattern: 'daily', rest: repeatRest(text, daily, part) };
  }

  const weekday = new RegExp(`\\bevery (?:${WEEKDAY}|${WEEKDAY_SHORT})\\b(?: ${DAYPART}\\b)?`, 'i').exec(text);
  if (weekday) {
    const ahead = (weekdayIndex(weekday[1] ?? weekday[2]) - now.getDay() + 7) % 7;
    return { pattern: 'weekly', date: toKey(addDays(now, ahead)), rest: repeatRest(text, weekday, weekday[3]) };
  }

  const longer = /\bevery (week|month)\b/i.exec(text) ?? /\S\s+(week|month)ly(?=$|\s+on\b)/i.exec(text);
  return longer && {
    pattern: longer[1].toLowerCase() === 'week' ? 'weekly' : 'monthly',
    rest: repeatRest(text, longer),
  };
}

/** Removes the repeat words but keeps "in the morning", which has no field of its own. */
function repeatRest(text: string, match: RegExpExecArray, daypart?: string): string {
  // The "weekly" patterns include one letter of the word before them.
  const keep = /^every/i.test(match[0]) ? '' : match[0][0];
  const start = keep ? match.index + 1 : match.index;
  const words = daypart ? (daypart.toLowerCase() === 'night' ? 'at night' : `in the ${daypart.toLowerCase()}`) : '';
  return `${text.slice(0, start)} ${words} ${text.slice(match.index + match[0].length)}`;
}

const stripOpening = (text: string) =>
  text.replace(/^(?:please\s+)?(?:remind me to|remember to|i (?:need|have) to|add (?:a )?task(?: to)?:?|(?:task|to-?do)\s*:)\s+/i, '');

function parsePlan(input: string, now: Date, allowEvent: boolean): { capture: TaskCapture | EventCapture; explicit: boolean } {
  const original = tidy(input);
  const opened = stripOpening(original);
  let text = opened;

  const priority = findPriority(text);
  if (priority) text = tidy(priority.rest);

  let category: TaskCategory | undefined;
  const tag = /(?:^|\s)#([a-z]+)\b/i.exec(text);
  // "#uni" is enough for University, as long as it can only mean one category.
  const fits = tag && tag[1].length > 2 ? Object.values(TaskCategory).filter((c) => c.toLowerCase().startsWith(tag[1].toLowerCase())) : [];
  const named = fits.length === 1 ? fits[0] : undefined;
  if (tag && named) {
    category = named;
    text = tidy(cut(text, tag));
  }

  // "every other week" has no matching pattern, so its words are left alone.
  const unsupportedRepeat = /\bevery (?:other|second|\d+|weekday|weekend|few)\b/i.test(text);
  const repeat = unsupportedRepeat ? null : findRepeat(text, now);
  if (repeat) text = tidy(repeat.rest);

  const day = unsupportedRepeat ? null : findDate(text, now, 'future');
  if (day) text = tidy(day.rest);

  // Events cannot repeat, so a repeating item is a task with its time in the title.
  const time = allowEvent && !repeat && !unsupportedRepeat && !priority && !category ? findTime(text, day?.daypart) : null;
  if (time) text = tidy(time.rest);
  else if (day?.daypart && !/tonight/i.test(opened)) {
    text = `${text} ${day.daypart === 'night' ? 'at night' : `in the ${day.daypart}`}`.trim();
  }

  const explicit = Boolean(priority || category || repeat || day || time || opened !== original);
  // A sentence that is only a date or a time has nothing to name the item with.
  if (!text || (day?.daypart && !tidy(day.rest))) {
    return {
      explicit: false,
      capture: { kind: 'task', title: original },
    };
  }

  if (time) {
    const alreadyPassed = time.startTime <= format(now, 'HH:mm');
    return {
      explicit,
      capture: {
        kind: 'event',
        title: text,
        date: day?.date ?? toKey(alreadyPassed ? addDays(now, 1) : now),
        startTime: time.startTime,
        endTime: time.endTime,
      },
    };
  }

  return {
    explicit,
    capture: {
      kind: 'task',
      title: text,
      dueDate: day?.date ?? repeat?.date ?? (repeat ? toKey(now) : undefined),
      priority: priority?.priority,
      category,
      recurringPattern: repeat?.pattern,
    },
  };
}

const AMOUNT = '[$€£]?\\s*(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)\\s*(?:[$€£]|dollars?|usd|bucks)?';

function parseTransaction(input: string, now: Date): TransactionCapture | null {
  const day = findDate(input, now, 'past');
  const text = tidy(day ? day.rest : input);

  const forms: ['income' | 'expense', amountAt: number, whatAt: number, RegExp][] = [
    // "paid 3 invoices" has no "for", so it is not an amount.
    ['expense', 1, 2, new RegExp(`^(?:i )?(?:spent|paid)\\s+${AMOUNT}(?:\\s+(?:on|for|to|at)\\s+(.+))?$`, 'i')],
    ['expense', 2, 1, new RegExp(`^(?:i )?(?:bought|paid for)\\s+(.+?)\\s+for\\s+${AMOUNT}$`, 'i')],
    ['income', 1, 2, new RegExp(`^(?:i )?(?:earned|received|got paid|was paid)\\s+${AMOUNT}(?:\\s+(?:from|for|by)\\s+(.+))?$`, 'i')],
  ];
  for (const [type, amountAt, whatAt, pattern] of forms) {
    const match = pattern.exec(text);
    if (!match) continue;
    const amount = Number(match[amountAt].replace(/,/g, ''));
    if (!(amount > 0)) return null;
    const description = tidy(match[whatAt] ?? '');
    return {
      kind: 'transaction',
      type,
      amount,
      description,
      category: guessFinanceCategory(type, description),
      date: day?.date ?? toKey(now),
    };
  }
  return null;
}

export function noteFrom(text: string): NoteCapture {
  const content = text.trim();
  const firstLine = content.split('\n')[0];
  return { kind: 'note', content, title: firstLine.length > 60 ? `${firstLine.slice(0, 57).trimEnd()}...` : firstLine };
}

/** Reads the text as a task only. A time of day stays in the title. */
export function parseTask(text: string, now: Date = new Date()): TaskCapture {
  return parsePlan(text, now, false).capture as TaskCapture;
}

/**
 * What the text most likely is. `explicit` is true when something in it said so
 * (a date, an amount, "note:"), rather than it falling back to a plain task.
 */
export function parseCapture(text: string, now: Date = new Date()): { capture: Capture; explicit: boolean } | null {
  const input = text.trim();
  if (!input) return null;

  const note = /^(?:note(?: to self)?|idea|memo)\s*[:,]\s*(\S[\s\S]*)$/i.exec(input) ?? /^note to self\s+(\S[\s\S]*)$/i.exec(input);
  if (note) return { capture: noteFrom(note[1]), explicit: true };

  const transaction = parseTransaction(input, now);
  if (transaction) return { capture: transaction, explicit: true };

  return parsePlan(input, now, true);
}

/** The first choice, then the other things the same text could be saved as. */
export function captureOptions(text: string, now: Date = new Date()): { options: Capture[]; explicit: boolean } {
  const parsed = parseCapture(text, now);
  if (!parsed) return { options: [], explicit: false };
  const options: Capture[] = [parsed.capture];
  if (parsed.capture.kind !== 'task') options.push(parseTask(text, now));
  if (parsed.capture.kind !== 'note') options.push(noteFrom(text));
  return { options, explicit: parsed.explicit };
}

function dayLabel(date: string, now: Date): string {
  if (date === toKey(now)) return 'Today';
  if (date === toKey(addDays(now, 1))) return 'Tomorrow';
  if (date === toKey(addDays(now, -1))) return 'Yesterday';
  const parsed = parseISO(date);
  return format(parsed, parsed.getFullYear() === now.getFullYear() ? 'EEE d MMM' : 'EEE d MMM yyyy');
}

export const captureTitle = (capture: Capture): string =>
  capture.kind === 'transaction'
    ? `${money(capture.amount, 'exact')}${capture.description ? `, ${capture.description}` : ''}`
    : capture.title;

/** Everything that will be saved besides the title, in one line. */
export function describeCapture(capture: Capture, now: Date = new Date()): string {
  switch (capture.kind) {
    case 'task':
      return [
        'Task',
        capture.dueDate && dayLabel(capture.dueDate, now),
        capture.recurringPattern && `Repeats ${capture.recurringPattern}`,
        capture.priority && `${capture.priority[0].toUpperCase()}${capture.priority.slice(1)} priority`,
        capture.category,
      ]
        .filter(Boolean)
        .join(', ');
    case 'event':
      return `Event, ${dayLabel(capture.date, now)}, ${capture.startTime}${capture.endTime ? `–${capture.endTime}` : ''}`;
    case 'transaction':
      return `${capture.type === 'income' ? 'Income' : 'Expense'}, ${capture.category}, ${dayLabel(capture.date, now)}`;
    case 'note':
      return 'Note';
  }
}
