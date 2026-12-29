import type { Tone } from '../components/layout/navConfig';
import { TaskCategory } from '../types';

const CATEGORY_TONES: Record<TaskCategory, Tone> = {
  [TaskCategory.STUDY]: 'violet',
  [TaskCategory.UNIVERSITY]: 'sky',
  [TaskCategory.CYBERSECURITY]: 'coral',
  [TaskCategory.PROGRAMMING]: 'blue',
  [TaskCategory.BUSINESS]: 'sun',
  [TaskCategory.PERSONAL]: 'green',
};

/** Notion and Microsoft To Do can bring in other categories. */
export const categoryTone = (category: string): Tone => CATEGORY_TONES[category as TaskCategory] ?? toneFor(category);

export const TONES: Tone[] = ['blue', 'green', 'violet', 'coral', 'sky', 'sun', 'pink'];

/** A colour for anything that has none, always the same one for the same words. */
export function toneFor(text: string): Tone {
  let sum = 0;
  for (const char of text) sum = (sum * 31 + char.codePointAt(0)!) % 9973;
  return TONES[sum % TONES.length];
}

/** For parts of a whole. Neighbours stay apart for colour-blind eyes too, so keep the order. */
export const CHART_COLORS = [1, 2, 3, 4, 5, 6].map((n) => `var(--chart-${n})`);
export const CHART_OTHER = 'var(--slate)';

/** The same look for the box that follows the pointer in every chart. */
export const CHART_TOOLTIP = {
  cursor: { fill: 'var(--hover)', stroke: 'var(--line-2)' },
  contentStyle: { background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 14, boxShadow: 'var(--shadow-pop)', fontSize: 13, padding: '8px 12px' },
  labelStyle: { color: 'var(--foreground)', fontWeight: 600 },
  itemStyle: { color: 'var(--ink-2)', padding: 0 },
};
export const CHART_AXIS = { stroke: 'var(--ink-3)', fontSize: 12, tickLine: false, axisLine: false };
