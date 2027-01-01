// ============================================
// LifeOS — The look someone picked: theme, colour, background, font and bar
// ============================================
// Everything here ends up as an attribute on <html>; src/look.css does the rest.
// public/theme.js sets the same attributes before the page is drawn, so change both together.

import type { AppSettings } from '../types';

/** The first one is the default. The others come from WhereDidItGo. */
export const ACCENTS = [
  { id: 'cobalt', name: 'Cobalt', color: '#3451e8' },
  { id: 'teal', name: 'Emerald Teal', color: '#0b6e6a' },
  { id: 'blue', name: 'Ocean Blue', color: '#1d4ed8' },
  { id: 'amber', name: 'Sunset Amber', color: '#b45309' },
  { id: 'obsidian', name: 'Obsidian Slate', color: '#334155' },
  { id: 'midnight-coral', name: 'Midnight Coral', color: '#c2410c' },
  { id: 'navy-cyan', name: 'Navy Cyan', color: '#0e7490' },
  { id: 'rose', name: 'Rose Coral', color: '#be123c' },
] as const;

/** The same fonts as in WhereDidItGo. The families are repeated in src/look.css. */
export const FONTS = [
  { id: 'inter', name: 'Inter', family: "'Inter Variable', system-ui, sans-serif" },
  { id: 'system', name: 'Your device', family: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  { id: 'outfit', name: 'Outfit', family: "'Outfit Variable', system-ui, sans-serif" },
  { id: 'jakarta', name: 'Plus Jakarta', family: "'Plus Jakarta Sans Variable', system-ui, sans-serif" },
  { id: 'poppins', name: 'Poppins', family: "'Poppins', system-ui, sans-serif" },
  { id: 'manrope', name: 'Manrope', family: "'Manrope Variable', system-ui, sans-serif" },
  { id: 'space-grotesk', name: 'Space Grotesk', family: "'Space Grotesk Variable', system-ui, sans-serif" },
  { id: 'fraunces', name: 'Fraunces', family: "'Fraunces Variable', Georgia, serif" },
  { id: 'jetbrains-mono', name: 'JetBrains Mono', family: "'JetBrains Mono Variable', ui-monospace, monospace" },
] as const;

export type Accent = (typeof ACCENTS)[number]['id'];
export type AppFont = (typeof FONTS)[number]['id'];
export type Paper = 'cool' | 'warm';

export type Look = Pick<AppSettings, 'theme' | 'blackDark' | 'accent' | 'paper' | 'font' | 'barClear'>;

/** How see-through the phone's bar is, from 0 (solid) to 100 (clear). */
export const BAR_CLEAR = 20;

export const DEFAULT_LOOK = {
  blackDark: false,
  accent: 'cobalt',
  paper: 'cool',
  font: 'inter',
  barClear: BAR_CLEAR as number,
} satisfies Omit<Look, 'theme'>;

export const LOOK_KEYS = ['theme', ...Object.keys(DEFAULT_LOOK)] as (keyof Look)[];

/** Saved settings can be old, or come from a backup file. Anything unknown becomes the default. */
export function cleanLook(saved: Partial<AppSettings>): Look {
  const { theme, accent, font, barClear } = saved;
  return {
    theme: theme === 'dark' ? 'dark' : 'light',
    blackDark: saved.blackDark === true,
    accent: ACCENTS.some((a) => a.id === accent) ? accent : DEFAULT_LOOK.accent,
    paper: saved.paper === 'warm' ? 'warm' : DEFAULT_LOOK.paper,
    font: FONTS.some((f) => f.id === font) ? font : DEFAULT_LOOK.font,
    barClear: typeof barClear === 'number' && barClear >= 0 && barClear <= 100 ? barClear : BAR_CLEAR,
  };
}

/** The colour behind the page, for the browser's own bar around it. */
export function pageColor({ theme, blackDark, paper }: Look): string {
  if (theme === 'dark') return blackDark ? '#000000' : paper === 'warm' ? '#0F0F10' : '#0B0F1E';
  return paper === 'warm' ? '#F7F4EE' : '#F2F4FA';
}

/** The page behind the bar gets clearer with it. A little blur stays, so the names can be read. */
export function barGlass(clear: number = BAR_CLEAR) {
  const part = Math.min(100, Math.max(0, clear)) / 100;
  return {
    '--bar-fill': `${Math.round(100 - part * 100)}%`,
    '--bar-blur': `${Math.round(32 - part * 30)}px`,
    '--bar-scrim': `${Math.round(100 - part * 100)}%`,
  };
}

export function applyLook(look: Look): void {
  const root = document.documentElement;
  const put = (name: string, value: string | undefined, usual?: string) =>
    value && value !== usual ? root.setAttribute(name, value) : root.removeAttribute(name);

  root.setAttribute('data-theme', look.theme);
  put('data-black', look.theme === 'dark' && look.blackDark ? 'on' : undefined);
  put('data-accent', look.accent, DEFAULT_LOOK.accent);
  put('data-paper', look.paper, DEFAULT_LOOK.paper);
  put('data-font', look.font, DEFAULT_LOOK.font);
  for (const [name, value] of Object.entries(barGlass(look.barClear))) root.style.setProperty(name, value);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', pageColor(look));
}
