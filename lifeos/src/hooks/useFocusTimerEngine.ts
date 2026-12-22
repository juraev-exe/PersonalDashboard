// ============================================
// LifeOS — Focus Timer Engine
// ============================================
// Mounted once at the app root, so the timer keeps running on every page.
// Time left always comes from the saved end time, never from counting ticks:
// browsers slow timers down in background tabs, and a reload stops them.

import { useEffect } from 'react';
import { v4 as uuid } from 'uuid';
import { readSavedTimer, usePomodoroStore } from '../stores/pomodoroStore';
import { useSettingsStore } from '../stores/settingsStore';
import { awardProgress } from '../services/achievements';
import { showNotification } from '../services/notifications';
import { toLocalDateKey } from '../utils/activityDates';
import { TimerMode } from '../types';

// Helper to play a beautiful sound using Web Audio API
function playChime() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
    osc1.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.15); // E5
    osc1.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.3); // G5
    osc1.frequency.exponentialRampToValueAtTime(1046.50, ctx.currentTime + 0.45); // C6

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(261.63, ctx.currentTime); // C4
    osc2.frequency.exponentialRampToValueAtTime(329.63, ctx.currentTime + 0.15); // E4
    osc2.frequency.exponentialRampToValueAtTime(392.00, ctx.currentTime + 0.3); // G4

    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.8);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start();
    osc2.start();
    osc1.stop(ctx.currentTime + 0.8);
    osc2.stop(ctx.currentTime + 0.8);
  } catch (e) {
    console.error('Audio context error:', e);
  }
}

/** Log the finished phase and set up the next one. */
export function completePhase(): void {
  const store = usePomodoroStore.getState();
  const { endsAt } = store;
  if (!store.isRunning || !endsAt) return;

  // Another tab may have finished this phase already. Adopt its result instead
  // of logging the same session twice.
  if (readSavedTimer()?.endsAt !== endsAt) {
    store.syncTimerFromStorage();
    return;
  }

  const settings = useSettingsStore.getState();
  const preset = settings.pomodoroPreset;
  // A phase that ended while the app was closed must not start another one now.
  const endedJustNow = Date.now() - endsAt < 60_000;
  if (settings.soundEnabled && endedJustNow) playChime();

  if (store.mode === TimerMode.FOCUS) {
    const minutes = Math.max(1, Math.round(store.totalTime / 60));
    const done = store.sessionCount + 1;
    const longBreak = done >= preset.sessionsBeforeLongBreak;
    const breakMinutes = longBreak ? preset.longBreakMinutes : preset.breakMinutes;

    store.beginPhase(
      longBreak ? TimerMode.LONG_BREAK : TimerMode.SHORT_BREAK,
      breakMinutes * 60,
      settings.autoStartBreaks && endedJustNow,
      longBreak ? 0 : done
    );

    void store
      .addSession({
        id: uuid(),
        date: toLocalDateKey(endsAt)!,
        startTime: store.currentSessionStart ?? new Date(endsAt - store.totalTime * 1000).toISOString(),
        endTime: new Date(endsAt).toISOString(),
        duration: minutes,
        category: store.currentCategory,
        notes: store.currentNotes,
        completed: true,
      })
      .then(() => awardProgress(25));

    if (settings.notificationsEnabled) {
      void showNotification('Focus session complete', {
        body: `${minutes} minutes logged. Take ${breakMinutes} minutes off.`,
        tag: `focus-${endsAt}`,
      });
    }
  } else {
    store.beginPhase(
      TimerMode.FOCUS,
      preset.focusMinutes * 60,
      settings.autoStartFocus && endedJustNow,
      store.sessionCount
    );
    if (settings.notificationsEnabled) {
      void showNotification('Break is over', {
        body: `Ready for ${preset.focusMinutes} minutes of focus?`,
        tag: `focus-${endsAt}`,
      });
    }
  }
}

const formatClock = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

export function useFocusTimerEngine() {
  const isRunning = usePomodoroStore((s) => s.isRunning);
  const loaded = usePomodoroStore((s) => s.loaded);
  const mode = usePomodoroStore((s) => s.mode);
  const timeRemaining = usePomodoroStore((s) => s.timeRemaining);

  useEffect(() => {
    // Wait for saved sessions, or the load would overwrite the one being logged.
    if (!isRunning || !loaded) return;
    const step = () => {
      const store = usePomodoroStore.getState();
      store.tick();
      if (store.endsAt && Date.now() >= store.endsAt) completePhase();
    };
    step();
    const timer = setInterval(step, 500);
    document.addEventListener('visibilitychange', step);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', step);
    };
  }, [isRunning, loaded]);

  // Keep open tabs showing the same timer.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'lifeos_focus_timer') usePomodoroStore.getState().syncTimerFromStorage();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Show the countdown in the tab title.
  useEffect(() => {
    if (!isRunning) return;
    const original = document.title;
    return () => {
      document.title = original;
    };
  }, [isRunning]);
  useEffect(() => {
    if (isRunning) {
      document.title = `${formatClock(timeRemaining)} · ${mode === TimerMode.FOCUS ? 'Focus' : 'Break'}`;
    }
  }, [isRunning, mode, timeRemaining]);
}
