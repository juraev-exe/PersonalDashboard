import { Pause, Play, Square, Timer } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import CardHead from '../ui/CardHead';
import { useToday } from '../../hooks/useToday';
import { focusOn } from '../../services/dayActions';
import { formatMinutes } from '../../services/dayLog';
import { usePomodoroStore } from '../../stores/pomodoroStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { pomodoroPresets } from '../../data/seed';
import { TimerMode } from '../../types';

const R = 70;
const AROUND = 2 * Math.PI * R;

/** The focus timer, small enough to keep an eye on from the home page. */
export default function FocusCard() {
  const navigate = useNavigate();
  const today = useToday();
  const preset = useSettingsStore((s) => s.pomodoroPreset);
  const { isRunning, isPaused, mode, timeRemaining, totalTime, currentNotes, pauseTimer, resumeTimer, stopTimer } = usePomodoroStore();
  const minutes = usePomodoroStore((s) => s.sessions.filter((x) => x.date === today).reduce((sum, x) => sum + x.duration, 0));
  const active = isRunning || isPaused;
  const seconds = active ? timeRemaining : preset.focusMinutes * 60;
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <section className="tendly-card p-5 flex flex-col gap-4 min-w-0" data-tone="coral" aria-label="Focus timer">
      <CardHead icon={Timer} title={active && mode !== TimerMode.FOCUS ? 'Break' : 'Focus timer'} subtitle={minutes ? `${formatMinutes(Math.round(minutes))} today` : 'Nothing yet today'}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/focus')}>Open</button>
      </CardHead>
      <div className="flex-1 flex flex-col items-center justify-center gap-4 py-1">
        <div className="relative size-[172px]">
          <svg viewBox="0 0 160 160" className="size-full -rotate-90" aria-hidden="true">
            <circle cx="80" cy="80" r={R} fill="none" stroke="var(--track)" strokeWidth="11" />
            <circle cx="80" cy="80" r={R} fill="none" stroke="var(--tone)" strokeWidth="11" strokeLinecap="round" opacity={active ? 1 : 0} strokeDasharray={AROUND} strokeDashoffset={AROUND * (1 - (totalTime ? timeRemaining / totalTime : 1))} style={{ transition: 'stroke-dashoffset 1s linear' }} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center px-7 text-center">
            <span role="timer" className="figure tabular-nums text-[34px] text-foreground">{clock}</span>
            <span className="max-w-full truncate text-[12px] text-muted-foreground mt-1" title={currentNotes}>{active ? currentNotes || (isPaused ? 'Paused' : 'Running') : 'Ready'}</span>
          </div>
        </div>
        {active ? (
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary" onClick={isRunning ? pauseTimer : resumeTimer}>
              {isRunning ? <><Pause size={15} /> Pause</> : <><Play size={15} /> Resume</>}
            </button>
            <button type="button" className="btn btn-secondary" onClick={stopTimer}><Square size={13} /> Stop</button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <div className="segmented" role="group" aria-label="Minutes">
              {pomodoroPresets.map((p) => (
                <button key={p.label} type="button" aria-pressed={p.label === preset.label} onClick={() => useSettingsStore.getState().updateSettings({ pomodoroPreset: p })}>{p.focusMinutes} min</button>
              ))}
            </div>
            <button type="button" className="btn btn-primary" onClick={() => focusOn(undefined)}><Play size={15} /> Start</button>
          </div>
        )}
      </div>
    </section>
  );
}
