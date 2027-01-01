import { useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import { ChevronDown, Cloud, CloudRain, CloudSnow, Moon, Sun } from 'lucide-react';
import { DAY_PARTS, SKY_WEATHERS, type DayPart, type SkyWeather } from '../../services/sky';
import { clockOf } from '../../services/dayPlanner';
import { useWeatherStore } from '../../stores/weatherStore';

export interface SkyChoice {
  part: DayPart | null;
  weather: SkyWeather | null;
  /** A time dragged to, in minutes since midnight. */
  minute: number | null;
}

const LABELS: Record<DayPart | SkyWeather, string> = {
  dawn: 'Dawn', day: 'Day', afternoon: 'Afternoon', dusk: 'Dusk', night: 'Night', clear: 'Clear', cloudy: 'Cloudy', rain: 'Rain', snow: 'Snow',
};

function Choices<T extends DayPart | SkyWeather>({ name, options, value, onChange }: { name: string; options: T[]; value: T | null; onChange: (value: T | null) => void }) {
  return (
    <div role="group" aria-label={name}>
      <p className="text-[12px] text-muted-foreground mb-1.5">{name}</p>
      <div className="flex flex-wrap gap-1.5">
        {[null, ...options].map((o) => (
          <button key={o ?? 'auto'} type="button" className="pick" aria-pressed={value === o} onClick={() => onChange(o)}>
            {o ? LABELS[o] : 'Live'}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The time and weather. Opens a picker to see the scene at another hour. */
export default function SkyPill({ now, part, weather, choice, onChoose }: { now: Date; part: DayPart; weather: SkyWeather; choice: SkyChoice; onChoose: (choice: SkyChoice) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const report = useWeatherStore((s) => s.weather);
  const Icon = weather === 'rain' ? CloudRain : weather === 'snow' ? CloudSnow : weather === 'cloudy' ? Cloud : part === 'night' ? Moon : Sun;

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div ref={ref} className="md:relative">
      <button type="button" className="scene-chip" aria-expanded={open} onClick={() => setOpen((v) => !v)} title="Change the scene">
        <Icon size={14} />
        {choice.minute === null ? format(now, 'HH:mm') : clockOf(choice.minute)}{report && <span>{report.temp}°</span>}
        <ChevronDown size={13} />
      </button>
      {open && (
        <div className="sky-picker home-pop" role="dialog" aria-label="Change the scene">
          <Choices name="Time of day" options={DAY_PARTS} value={choice.part} onChange={(p) => onChoose({ ...choice, part: p, minute: null })} />
          <label className="flex flex-col gap-1.5 text-[12px] text-muted-foreground">
            <span>Drag through the day <output className="tabular-nums text-foreground">{clockOf(choice.minute ?? now.getHours() * 60 + now.getMinutes())}</output></span>
            <input
              type="range"
              className="sky-slider"
              min={0}
              max={1435}
              step={5}
              value={choice.minute ?? now.getHours() * 60 + now.getMinutes()}
              onChange={(e) => onChoose({ ...choice, part: null, minute: Number(e.target.value) })}
            />
          </label>
          <Choices name="Weather" options={SKY_WEATHERS} value={choice.weather} onChange={(w) => onChoose({ ...choice, weather: w })} />
          <p className="text-[12px] text-muted-foreground leading-snug">Live follows the prayer times, sunrise and weather where you are.</p>
        </div>
      )}
    </div>
  );
}
