// ============================================
// LifeOS — Focus: set a timer, then a quiet screen while it runs
// ============================================

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowLeft, Coffee, History, Maximize2, Minimize2, Music, Pause, Play, SkipForward, Square, Timer, Volume2, VolumeX } from 'lucide-react';
import SpotifyWidget from '../components/layout/SpotifyWidget';
import LivingScene from '../components/scene/LivingScene';
import PageBanner from '../components/scene/PageBanner';
import CardHead from '../components/ui/CardHead';
import Field from '../components/ui/Field';
import { usePrayerTimes } from '../hooks/usePrayerTimes';
import { useToday } from '../hooks/useToday';
import { formatMinutes } from '../services/dayLog';
import { skyAt, skyWeather } from '../services/sky';
import { usePomodoroStore } from '../stores/pomodoroStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useWeatherStore } from '../stores/weatherStore';
import { PomodoroCategory, TimerMode } from '../types';
import { toneFor } from '../utils/tones';
import './focus.css';

const LENGTHS = [15, 25, 45, 50, 60, 90];
const R = 150;
const AROUND = 2 * Math.PI * R;

const clockOf = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** What the timer runs over: today's sky, the clock, and the few buttons it needs. */
function RunningTimer({ onSkip, showMusic, onToggleMusic }: { onSkip: () => void; showMusic: boolean; onToggleMusic: () => void }) {
  const navigate = useNavigate();
  const { isRunning, mode, timeRemaining, totalTime, currentCategory, currentNotes, pauseTimer, resumeTimer, stopTimer } = usePomodoroStore();
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);
  const setSoundEnabled = useSettingsStore((s) => s.setSoundEnabled);
  const hasMusic = useSettingsStore((s) => !!s.spotifyPlaylistUrl);
  const { now, slots } = usePrayerTimes();
  const { part, progress } = skyAt(now, slots);
  const weather = skyWeather(useWeatherStore((s) => s.weather?.code));
  const [isFullscreen, setIsFullscreen] = useState(!!document.fullscreenElement);

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = () => {
    const change = document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.();
    change?.catch(() => {});
  };

  const focusing = mode === TimerMode.FOCUS;
  const left = totalTime ? timeRemaining / totalTime : 1;

  // Placed on the body, so it covers the menu and the page around it.
  return createPortal(
    <div className={`focus-live${hasMusic && showMusic ? ' has-music' : ''}`} data-tone={focusing ? 'violet' : 'green'} role="region" aria-label="Timer">
      <div className="focus-live-scene"><LivingScene part={part} progress={progress} weather={weather} /></div>
      <div className="focus-live-bar">
        <button type="button" className="focus-round" onClick={() => navigate('/')} aria-label="Back to home, the timer keeps going" title="Back to home, the timer keeps going"><ArrowLeft size={19} /></button>
        <button type="button" className="focus-round" onClick={toggleFullscreen} aria-label={isFullscreen ? 'Leave full screen' : 'Full screen'} title={isFullscreen ? 'Leave full screen' : 'Full screen'}>
          {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
        </button>
      </div>
      <div className="focus-live-body">
        <div className="focus-live-main">
          <h1 className="focus-live-task font-title">{focusing ? currentNotes || 'One thing at a time' : 'Take a break'}</h1>
          <div className="focus-ring">
            <svg viewBox="0 0 340 340" aria-hidden="true">
              <circle cx="170" cy="170" r={R} fill="none" stroke="rgba(12, 18, 62, 0.5)" strokeWidth="38" />
              <circle cx="170" cy="170" r={R} fill="none" stroke="#fff" strokeWidth="12" strokeLinecap="round" strokeDasharray={AROUND} strokeDashoffset={AROUND * (1 - left)} style={{ transition: 'stroke-dashoffset 1s linear' }} />
              <circle cx="170" cy="170" r="132" fill="var(--card)" />
            </svg>
            <div className="focus-ring-center">
              <span role="timer" className="figure tabular-nums text-[76px]">{clockOf(timeRemaining)}</span>
              <span className="tone-pill">{isRunning ? (focusing ? currentCategory : 'Break') : 'Paused'}</span>
            </div>
          </div>
          <div className="flex items-center gap-3.5">
            <button type="button" className="focus-round" onClick={() => setSoundEnabled(!soundEnabled)} aria-pressed={!soundEnabled} aria-label="Mute the sound at the end" title={soundEnabled ? 'Mute the sound at the end' : 'Play a sound at the end'}>
              {soundEnabled ? <Volume2 size={19} /> : <VolumeX size={19} />}
            </button>
            <button type="button" className="focus-round" onClick={stopTimer} aria-label="Stop" title="Stop"><Square size={17} fill="currentColor" /></button>
            <button type="button" className="focus-round is-main" onClick={isRunning ? pauseTimer : resumeTimer} aria-label={isRunning ? 'Pause' : 'Continue'} title={isRunning ? 'Pause' : 'Continue'}>
              {isRunning ? <Pause size={27} fill="currentColor" /> : <Play size={27} fill="currentColor" style={{ marginLeft: 3 }} />}
            </button>
            <button type="button" className="focus-round" onClick={onSkip} aria-label={focusing ? 'Skip to the break' : 'Skip the break'} title={focusing ? 'Skip to the break' : 'Skip the break'}><SkipForward size={18} /></button>
            {hasMusic && <button type="button" className="focus-round" onClick={onToggleMusic} aria-pressed={showMusic} aria-label="Show the music player" title={showMusic ? 'Hide the player, the music keeps playing' : 'Show the player'}><Music size={18} /></button>}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function FocusPage() {
  const { isRunning, isPaused, timeRemaining, mode, currentCategory, currentNotes, sessions, sessionCount, startTimer, stopTimer, setCategory, setNotes, setTimeRemaining, setMode } = usePomodoroStore();
  const preset = useSettingsStore((s) => s.pomodoroPreset);
  const today = useToday();
  const [focusMinutes, setFocusMinutes] = useState(preset.focusMinutes);
  const active = isRunning || isPaused;
  const [showMusic, setShowMusic] = useState(true);
  const player = useRef<HTMLDivElement>(null);

  // Lifts the player over the running timer. It is the same one all the time,
  // because a new one, or one moved elsewhere in the page, would stop the music.
  useLayoutEffect(() => {
    if (active) player.current?.togglePopover?.(showMusic);
  }, [active, showMusic]);

  useEffect(() => {
    // Only for focus: a break waiting to start keeps its own length.
    if (!active && mode === TimerMode.FOCUS) setTimeRemaining(focusMinutes * 60);
  }, [focusMinutes, active, mode, setTimeRemaining]);

  const choose = (next: TimerMode) => {
    setMode(next);
    setTimeRemaining((next === TimerMode.FOCUS ? focusMinutes : next === TimerMode.SHORT_BREAK ? preset.breakMinutes : preset.longBreakMinutes) * 60);
  };

  const skip = () => {
    const next = mode === TimerMode.FOCUS ? TimerMode.SHORT_BREAK : TimerMode.FOCUS;
    stopTimer();
    choose(next);
  };

  const done = sessions.filter((s) => s.date === today);
  const minutes = Math.round(done.reduce((sum, s) => sum + s.duration, 0));
  const round = preset.sessionsBeforeLongBreak;
  const toLong = round - (sessionCount % round);
  const focusing = mode === TimerMode.FOCUS;
  const lengths = LENGTHS.includes(focusMinutes) ? LENGTHS : [...LENGTHS, focusMinutes].sort((a, b) => a - b);

  return (
    <div className="animate-fade-in flex flex-col gap-5 max-md:gap-3.5">
      {active ? (
        <RunningTimer onSkip={skip} showMusic={showMusic} onToggleMusic={() => setShowMusic(!showMusic)} />
      ) : (
        <PageBanner title="Focus" subtitle="Pick one thing and set a timer for it." />
      )}

      <div className="grid gap-5 items-start max-md:gap-3.5 lg:grid-cols-[minmax(0,1fr)_360px]">
        {!active && <section className="tendly-card p-5 md:p-8 flex flex-col gap-6 min-w-0" aria-label="Set a timer">
          <div className="segmented self-start max-sm:w-full" role="group" aria-label="Timer">
            {([[TimerMode.FOCUS, 'Focus'], [TimerMode.SHORT_BREAK, 'Short break'], [TimerMode.LONG_BREAK, 'Long break']] as const).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={mode === id} onClick={() => choose(id)} className="max-sm:flex-1">{label}</button>
            ))}
          </div>

          <div className="flex flex-wrap items-end justify-between gap-5">
            <p className="figure tabular-nums text-foreground text-[96px] max-sm:text-[80px]">{clockOf(timeRemaining)}</p>
            <button type="button" onClick={() => startTimer(timeRemaining)} className="btn btn-primary h-[54px]! px-8! text-[15px]! max-sm:w-full">
              {focusing ? <Play size={17} fill="currentColor" /> : <Coffee size={17} />} {focusing ? 'Start' : 'Start the break'}
            </button>
          </div>

          {focusing && (
            <>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Length">
                {lengths.map((n) => (
                  <button key={n} type="button" aria-pressed={focusMinutes === n} onClick={() => setFocusMinutes(n)} className={`btn btn-sm ${focusMinutes === n ? 'btn-primary' : 'btn-secondary'}`}>{n} min</button>
                ))}
              </div>
              <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_200px]">
                <Field label="What are you working on?" htmlFor="focus-notes">
                  <input id="focus-notes" type="text" value={currentNotes} onChange={(e) => setNotes(e.target.value)} placeholder="Chapter 4 exercises" className="input" />
                </Field>
                <Field label="Category" htmlFor="focus-category">
                  <select id="focus-category" value={currentCategory} onChange={(e) => setCategory(e.target.value as PomodoroCategory)} className="input">
                    {Object.values(PomodoroCategory).map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                  </select>
                </Field>
              </div>
            </>
          )}
        </section>}

        <div className="flex flex-col gap-5 min-w-0 max-md:gap-3.5">
          {!active && <section className="stat" data-tone="violet" aria-label="Focused today">
            <div className="stat-top">
              <span className="stat-icon"><Timer size={17} /></span>
              <h2 className="stat-title">Focused today</h2>
            </div>
            <p className="stat-value figure">{minutes ? formatMinutes(minutes) : '0m'}</p>
            <p className="stat-note mb-3">{toLong} more {toLong === 1 ? 'session' : 'sessions'} until a long break</p>
            <div className="progress-bar"><div className="progress-bar-fill" style={{ width: `${((round - toLong) / round) * 100}%` }} /></div>
          </section>}

          {!active && <section className="tendly-card p-5 flex flex-col gap-2 min-w-0" aria-label="Sessions today">
            <CardHead icon={History} title="Sessions" subtitle={done.length ? `${done.length} today` : 'The ones you finish today are listed here'} />
            <ul className="flex flex-col overflow-y-auto max-h-[320px] px-2.5 -mx-2.5">
              {[...done].reverse().map((s) => (
                <li key={s.id} className="list-row" data-tone={toneFor(s.category)}>
                  <span className="tone-dot" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[14px] font-medium text-foreground truncate">{s.notes || s.category}</span>
                    <span className="block text-[12.5px] text-muted-foreground">{format(new Date(s.startTime), 'HH:mm')}{s.notes ? `, ${s.category}` : ''}</span>
                  </span>
                  <span className="text-[13.5px] tabular-nums text-foreground">{formatMinutes(Math.round(s.duration))}</span>
                </li>
              ))}
            </ul>
          </section>}

          <div ref={player} popover={active ? 'manual' : undefined} className={`empty:hidden${active ? ' focus-live-music' : ''}`}><SpotifyWidget height={152} /></div>
        </div>
      </div>
    </div>
  );
}
