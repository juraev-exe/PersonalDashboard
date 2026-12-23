import { describe, expect, it } from 'vitest';
import { TaskCategory, TaskPriority, TaskStatus } from '../types';
import { parseQuickTask, toTaskData } from './quickTask';

// Wednesday
const today = new Date(2026, 11, 23, 15, 0);
const parse = (text: string) => parseQuickTask(text, today);

describe('parseQuickTask', () => {
  it('leaves plain text alone', () => {
    expect(parse('  Buy   milk ')).toEqual({ title: 'Buy milk' });
  });

  it('reads date, priority and category together, in any order', () => {
    const expected = {
      title: 'Submit essay',
      dueDate: '2026-12-24',
      priority: TaskPriority.HIGH,
      category: TaskCategory.UNIVERSITY,
    };
    expect(parse('Submit essay tomorrow !high #university')).toEqual(expected);
    expect(parse('#uni Submit essay !HIGH by tomorrow')).toEqual(expected);
  });

  it.each([
    ['today', '2026-12-23'],
    ['tomorrow', '2026-12-24'],
    ['friday', '2026-12-25'],
    ['on fri', '2026-12-25'],
    // Naming today's weekday means the next one, because "today" says today.
    ['wednesday', '2026-12-30'],
    ['next friday', '2027-01-01'],
    ['next week', '2026-12-28'],
    ['next month', '2027-01-01'],
    ['in 3 days', '2026-12-26'],
    ['in 2 weeks', '2027-01-06'],
    ['in a month', '2027-01-23'],
    ['2027-02-05', '2027-02-05'],
    ['due 31 dec', '2026-12-31'],
    ['December 31st', '2026-12-31'],
    // Already past this year, so it means next year.
    ['5 jan', '2027-01-05'],
    ['5 jan 2028', '2028-01-05'],
  ])('understands "%s"', (phrase, dueDate) => {
    expect(parse(`Call bank ${phrase}`)).toEqual({ title: 'Call bank', dueDate });
  });

  it.each([
    ['daily', 'daily', '2026-12-23'],
    ['every week', 'weekly', '2026-12-23'],
    ['every monday', 'weekly', '2026-12-28'],
    ['every wednesday', 'weekly', '2026-12-23'],
    ['monthly', 'monthly', '2026-12-23'],
    ['monthly on 1 jan', 'monthly', '2027-01-01'],
    ['tomorrow every day', 'daily', '2026-12-24'],
  ])('repeats for "%s"', (phrase, recurringPattern, dueDate) => {
    expect(parse(`Review budget ${phrase}`)).toEqual({ title: 'Review budget', recurringPattern, dueDate });
  });

  it('reads a leading "tomorrow" and a trailing "high priority"', () => {
    expect(parse('Tomorrow call mom high priority')).toEqual({
      title: 'call mom',
      dueDate: '2026-12-24',
      priority: TaskPriority.HIGH,
    });
  });

  it('keeps the time in the title, since tasks have no time of day', () => {
    expect(parse('Call mom tomorrow at 5pm')).toEqual({ title: 'Call mom at 5pm', dueDate: '2026-12-24' });
    expect(parse('Call mom at 17:30 tomorrow')).toEqual({ title: 'Call mom at 17:30', dueDate: '2026-12-24' });
  });

  it.each([
    'Prepare Friday report',
    'Write weekly summary',
    'Enjoy the sun',
    'Fix issue #42',
    'Learn #c',
    'Wow!',
    'Meet on 31 feb',
    'Release 2026-13-45',
    'Review day every weekday',
  ])('does not misread "%s"', (text) => {
    expect(parse(text)).toEqual({ title: text });
  });

  it('never leaves a task without a title', () => {
    expect(parse('tomorrow')).toEqual({ title: 'tomorrow' });
    expect(parse('!high #study')).toEqual({ title: '!high #study' });
    expect(parse('   ')).toEqual({ title: '' });
  });
});

describe('toTaskData', () => {
  it('fills defaults, and a typed date beats the default one', () => {
    expect(toTaskData(parse('Buy milk'), { dueDate: '2026-12-23' })).toEqual({
      title: 'Buy milk',
      description: '',
      status: TaskStatus.TODO,
      priority: TaskPriority.MEDIUM,
      category: TaskCategory.PERSONAL,
      dueDate: '2026-12-23',
      recurring: false,
      recurringPattern: undefined,
    });
    expect(toTaskData(parse('Gym every monday'), { dueDate: '2026-12-23' })).toMatchObject({
      dueDate: '2026-12-28',
      recurring: true,
      recurringPattern: 'weekly',
    });
  });
});
