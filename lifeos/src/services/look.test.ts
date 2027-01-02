import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { useSettingsStore } from '../stores/settingsStore';
import type { AppSettings } from '../types';
import { ACCENTS, applyLook, barGlass, cleanLook, FONTS, type Look } from './look';

const root = document.documentElement;
const css = readFileSync('src/look.css', 'utf8');
const startScript = readFileSync('public/theme.js', 'utf8');

const reset = () => {
  for (const name of root.getAttributeNames()) root.removeAttribute(name);
  document.head.innerHTML = '<meta name="theme-color" content="">';
};
const shown = () => ({
  ...Object.fromEntries(root.getAttributeNames().filter((n) => n.startsWith('data-')).map((n) => [n, root.getAttribute(n)])),
  bar: document.querySelector('meta')!.content,
});

beforeEach(reset);

describe('the look', () => {
  it('has styles for every colour and font that can be picked', () => {
    for (const { id } of ACCENTS.slice(1)) expect(css).toContain(`[data-accent='${id}'] { --deep`);
    for (const { id, family } of FONTS.slice(1)) expect(css).toContain(`[data-font='${id}'] { --${id === 'fraunces' ? 'font-title' : 'font-sans'}: ${family}`);
  });

  it('starts the page with the same look as the app', () => {
    for (const theme of ['light', 'dark'] as const)
      for (const blackDark of [false, true])
        for (const paper of ['cool', 'warm'] as const)
          for (const [accent, font] of [['cobalt', 'inter'], ['rose', 'fraunces']] as const) {
            const look: Look = { theme, blackDark, paper, accent, font, barClear: 20 };
            reset();
            applyLook(look);
            const app = shown();
            reset();
            localStorage.setItem('lifeos_settings', JSON.stringify(look));
            new Function(startScript)();
            expect(shown(), JSON.stringify(look)).toEqual(app);
          }
  });

  it('uses the usual look for anything it does not know', () => {
    const broken = { theme: 'neon', accent: 'pink', font: 'papyrus', paper: 3, barClear: 900, blackDark: 'yes' } as unknown as AppSettings;
    const usual = { theme: 'light', blackDark: false, accent: 'cobalt', paper: 'cool', font: 'inter', barClear: 20 };
    expect(cleanLook(broken)).toEqual(usual);
    expect(cleanLook({})).toEqual(usual);
  });

  it('keeps a little blur under a clear bar', () => {
    expect(barGlass(0)).toEqual({ '--bar-fill': '100%', '--bar-blur': '32px', '--bar-scrim': '100%' });
    expect(barGlass(100)).toEqual({ '--bar-fill': '0%', '--bar-blur': '2px', '--bar-scrim': '0%' });
  });

  it('shows a change at once, and brings black back with the dark mode button', () => {
    const { updateSettings, toggleTheme } = useSettingsStore.getState();
    updateSettings({ theme: 'dark', blackDark: true, accent: 'teal' });
    expect(shown()).toMatchObject({ 'data-theme': 'dark', 'data-black': 'on', 'data-accent': 'teal', bar: '#000000' });
    toggleTheme();
    expect(root).not.toHaveAttribute('data-black');
    toggleTheme();
    expect(root).toHaveAttribute('data-black', 'on');
    updateSettings({ theme: 'light', blackDark: false, accent: 'cobalt' });
    expect(root).not.toHaveAttribute('data-accent');
  });
});
