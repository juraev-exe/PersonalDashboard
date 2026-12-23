import { describe, expect, it } from 'vitest';
import { captureOptions, describeCapture, parseCapture, parseTask } from './quickCapture';

// A Wednesday, 10:30 local time.
const NOW = new Date(2026, 11, 23, 10, 30);
const parse = (text: string) => parseCapture(text, NOW)!.capture;

describe('dates', () => {
  it.each([
    ['Finish essay today', '2026-12-23'],
    ['Finish essay tonight', '2026-12-23'],
    ['Finish essay tomorrow', '2026-12-24'],
    ['tomorrow Finish essay', '2026-12-24'],
    ['Finish essay by tomorrow', '2026-12-24'],
    ['Finish essay day after tomorrow', '2026-12-25'],
    ['Finish essay in 3 days', '2026-12-26'],
    ['Finish essay in two weeks', '2027-01-06'],
    ['Finish essay on friday', '2026-12-25'],
    ['Finish essay by fri', '2026-12-25'],
    ['Finish essay wednesday', '2026-12-30'],
    ['Finish essay next friday', '2027-01-01'],
    ['Finish essay next sunday', '2027-01-03'],
    ['Finish essay next week', '2026-12-28'],
    ['Finish essay next month', '2027-01-01'],
    ['Finish essay on Dec 28', '2026-12-28'],
    ['Finish essay 28th of december', '2026-12-28'],
    ['Finish essay jan 5', '2027-01-05'],
    ['Finish essay March 3, 2028', '2028-03-03'],
    ['Finish essay due 2027-02-01', '2027-02-01'],
    ['Finish essay on the 5th', '2027-01-05'],
  ])('%s', (text, dueDate) => {
    expect(parse(text)).toMatchObject({ kind: 'task', title: 'Finish essay', dueDate });
  });

  it.each(['Buy sun cream', 'Prepare for sat exam', 'Read chapters 5-6', 'Pay 3 invoices', 'Urgent care visit', 'Meet on feb 31', 'Buy 2 books', 'Prepare Friday report'])(
    'leaves "%s" alone',
    (text) => {
      expect(parse(text)).toMatchObject({ kind: 'task', title: text, dueDate: undefined, priority: undefined });
    }
  );
});

describe('events', () => {
  it.each([
    ['Call mom tomorrow 5pm', 'Call mom', '2026-12-24', '17:00', undefined],
    ['Call mom tomorrow at 5', 'Call mom', '2026-12-24', '17:00', undefined],
    ['Call mom at 5 tomorrow', 'Call mom', '2026-12-24', '17:00', undefined],
    ['Call mom tomorrow morning at 6', 'Call mom', '2026-12-24', '06:00', undefined],
    ['Dinner tonight at 8', 'Dinner', '2026-12-23', '20:00', undefined],
    ['Standup 9:30', 'Standup', '2026-12-24', '09:30', undefined],
    ['Standup 14:30', 'Standup', '2026-12-23', '14:30', undefined],
    ['Lunch with Sam at noon', 'Lunch with Sam', '2026-12-23', '12:00', undefined],
    ['Gym friday 5-6pm', 'Gym', '2026-12-25', '17:00', '18:00'],
    ['Workshop friday from 11 to 1pm', 'Workshop', '2026-12-25', '11:00', '13:00'],
    ['Study group from 5 to 6', 'Study group', '2026-12-23', '17:00', '18:00'],
    ['Dentist on monday at 3pm for 45 minutes', 'Dentist', '2026-12-28', '15:00', '15:45'],
    ['remind me to stretch at 4pm', 'stretch', '2026-12-23', '16:00', undefined],
    ['Exam 12am', 'Exam', '2026-12-24', '00:00', undefined],
  ])('%s', (text, title, date, startTime, endTime) => {
    expect(parse(text)).toEqual({ kind: 'event', title, date, startTime, endTime });
  });

  it('keeps a deadline time in the title of a task', () => {
    expect(parse('Submit report by 5pm tomorrow')).toMatchObject({
      kind: 'task',
      title: 'Submit report by 5pm',
      dueDate: '2026-12-24',
    });
  });

  it('keeps a length that would run past midnight', () => {
    expect(parse('Party at 11pm for 3 hours')).toMatchObject({ title: 'Party for 3 hours', startTime: '23:00', endTime: undefined });
  });

  it('ignores impossible times', () => {
    expect(parse('Order 45pm cable')).toMatchObject({ kind: 'task', title: 'Order 45pm cable' });
  });
});

describe('tasks', () => {
  it('reads priority and category', () => {
    expect(parse('Fix login bug !high #programming tomorrow')).toMatchObject({
      title: 'Fix login bug',
      priority: 'high',
      category: 'Programming',
      dueDate: '2026-12-24',
    });
    expect(parse('urgent: call the bank')).toMatchObject({ title: 'call the bank', priority: 'urgent' });
    expect(parse('Reply to the urgent email')).toMatchObject({ title: 'Reply to the urgent email', priority: undefined });
    expect(parse('Follow up on highlights')).toMatchObject({ title: 'Follow up on highlights', priority: undefined });
    expect(parse('Clean room #home')).toMatchObject({ title: 'Clean room #home', category: undefined });
  });

  it.each([
    ['Water plants every day', 'Water plants', 'daily', '2026-12-23'],
    ['Read every morning', 'Read in the morning', 'daily', '2026-12-23'],
    ['Team sync every monday', 'Team sync', 'weekly', '2026-12-28'],
    ['Gym every wednesday at 6pm', 'Gym at 6pm', 'weekly', '2026-12-23'],
    ['Back up laptop weekly', 'Back up laptop', 'weekly', '2026-12-23'],
    ['Pay rent every month on the 1st', 'Pay rent', 'monthly', '2027-01-01'],
  ])('%s', (text, title, recurringPattern, dueDate) => {
    expect(parse(text)).toMatchObject({ kind: 'task', title, recurringPattern, dueDate });
  });

  it('does not half-read a repeat it cannot store', () => {
    expect(parse('Clean kitchen every other monday')).toMatchObject({
      title: 'Clean kitchen every other monday',
      recurringPattern: undefined,
      dueDate: undefined,
    });
    expect(parse('Weekly report')).toMatchObject({ title: 'Weekly report', recurringPattern: undefined });
  });

  it('keeps the part of day when there is no time for it', () => {
    expect(parse('Call mom tomorrow morning')).toMatchObject({ title: 'Call mom in the morning', dueDate: '2026-12-24' });
  });

  it('never ends up without a title', () => {
    for (const text of ['tomorrow', '5pm', 'every day', 'tomorrow morning', '!high', 'friday at 5pm']) {
      expect(parseCapture(text, NOW)).toMatchObject({ explicit: false, capture: { kind: 'task', title: text } });
    }
    expect(parseCapture('   ', NOW)).toBeNull();
  });

  it('parseTask never drops the time', () => {
    expect(parseTask('Call mom friday 5pm !high #uni', NOW)).toMatchObject({ title: 'Call mom 5pm', dueDate: '2026-12-25', priority: 'high', category: 'University' });
    expect(parseTask('Call mom tomorrow at 5pm', NOW)).toMatchObject({ title: 'Call mom at 5pm', dueDate: '2026-12-24' });
  });
});

describe('money', () => {
  it.each([
    ['spent 25 on lunch', 'expense', 25, 'lunch', 'Food', '2026-12-23'],
    ['spent $4.50 on coffee yesterday', 'expense', 4.5, 'coffee', 'Food', '2026-12-22'],
    ['paid 1,200 for rent', 'expense', 1200, 'rent', 'Rent & Bills', '2026-12-23'],
    ['bought headphones for 60 dollars on monday', 'expense', 60, 'headphones', 'Shopping', '2026-12-21'],
    ['received 500 from client', 'income', 500, 'client', 'Freelance', '2026-12-23'],
    ['got paid 900', 'income', 900, '', 'Other', '2026-12-23'],
  ])('%s', (text, type, amount, description, category, date) => {
    expect(parse(text)).toEqual({ kind: 'transaction', type, amount, description, category, date });
  });

  it.each(['spent 2 hours on math', 'paid 3 invoices', 'pay 50 for internet', 'bought a gift for 2 people'])(
    'does not treat "%s" as money',
    (text) => expect(parse(text).kind).toBe('task')
  );
});

describe('choices', () => {
  it('saves notes as written', () => {
    expect(parse('note: ask about the exam tomorrow')).toEqual({
      kind: 'note',
      title: 'ask about the exam tomorrow',
      content: 'ask about the exam tomorrow',
    });
  });

  it('offers the other readings after the likely one', () => {
    const { options, explicit } = captureOptions('Call mom tomorrow 5pm', NOW);
    expect(options.map((o) => o.kind)).toEqual(['event', 'task', 'note']);
    expect(explicit).toBe(true);
    expect(captureOptions('settings', NOW).explicit).toBe(false);
  });

  it('describes what will be saved', () => {
    const describe = (text: string) => describeCapture(parse(text), NOW);
    expect(describe('Gym friday 5-6pm')).toBe('Event · Fri 25 Dec · 17:00–18:00');
    expect(describe('Fix bug !high #study every day')).toBe('Task · Today · Repeats daily · High priority · Study');
    expect(describe('spent 25 on lunch')).toBe('Expense · Food · Today');
  });
});
