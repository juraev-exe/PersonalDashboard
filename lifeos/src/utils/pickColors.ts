import type { Tone } from '../components/layout/navConfig';

/** The colours someone can give an event or a tracker. The value is what gets saved; `was` is what earlier versions saved for it. */
export const PICK_COLORS: { value: string; name: string; tone: Tone; was: string[] }[] = [
  { value: '#0e9f6e', name: 'Green', tone: 'green', was: ['#3fb950', '#56d364', '#10b981', '#486640'] },
  { value: '#3451e8', name: 'Blue', tone: 'blue', was: ['#58a6ff'] },
  { value: '#e09600', name: 'Yellow', tone: 'sun', was: ['#d29922', '#ffc069', '#f59e0b'] },
  { value: '#e5486a', name: 'Red', tone: 'coral', was: ['#f85149', '#ff7b72'] },
  { value: '#7c5cff', name: 'Violet', tone: 'violet', was: ['#a371f7'] },
  { value: '#1d8fe1', name: 'Sky', tone: 'sky', was: ['#06b6d4'] },
];

export function toneOf(color: string | undefined): Tone {
  const hex = color?.toLowerCase() ?? '';
  return PICK_COLORS.find((c) => c.value === hex || c.was.includes(hex))?.tone ?? 'blue';
}
