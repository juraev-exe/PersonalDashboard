import { useId, useState, type FormEvent } from 'react';
import { format } from 'date-fns';
import { PanelRightOpen, PenLine } from 'lucide-react';
import LivingScene from '../scene/LivingScene';
import Modal from '../ui/Modal';
import { useDay } from '../../hooks/useDay';
import { formatMinutes } from '../../services/dayLog';
import { freeMinutes, PLAN_UNTIL } from '../../services/dayPlanner';
import { formatDuration, hijriDate } from '../../services/prayerTimes';
import { skyAt, skyWeather, type DayPart } from '../../services/sky';
import { usePrayerStore } from '../../stores/prayerStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useWeatherStore } from '../../stores/weatherStore';
import AskBar from './AskBar';
import CloseDayDialog from './CloseDayDialog';
import DayRing from './DayRing';
import SkyPill, { type SkyChoice } from './SkyPill';
import './home.css';

/** Where the sun stands when looking at another time of day. */
const PREVIEW_PROGRESS: Record<DayPart, number> = { dawn: 0.07, day: 0.42, afternoon: 0.78, dusk: 0.97, night: 0.62 };

function NameDialog({ onClose }: { onClose: () => void }) {
  const id = useId();
  const [name, setName] = useState(useSettingsStore.getState().displayName ?? '');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    useSettingsStore.getState().updateSettings({ displayName: name.trim() });
    onClose();
  };
  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Your name"
      subtitle="Only used in the greeting. It stays on your devices."
      maxWidth={400}
      footer={<button type="submit" form={id} className="btn btn-primary">Save</button>}
    >
      <form id={id} onSubmit={submit}>
        <input className="input" autoFocus maxLength={40} value={name} onChange={(e) => setName(e.target.value)} aria-label="Your name" />
      </form>
    </Modal>
  );
}

/** "Good morning, Maya", or without the name until there is one. */
function greetingFor(now: Date, name?: string): string {
  const hour = now.getHours();
  const words = hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return name ? `${words}, ${name}` : words;
}

/** `onShowPanel` is there only while the panel beside the page is hidden. */
export default function HomeHero({ accountName, onShowPanel }: { accountName?: string; onShowPanel?: () => void }) {
  const day = useDay();
  const { now, minute, slots, items, blocks } = day;
  const code = useWeatherStore((s) => s.weather?.code);
  const displayName = useSettingsStore((s) => s.displayName);
  const [choice, setChoice] = useState<SkyChoice>({ part: null, weather: null, minute: null });
  const [closing, setClosing] = useState(false);
  const [naming, setNaming] = useState(false);

  const seen = choice.minute === null ? now : new Date(new Date(now).setHours(0, choice.minute, 0, 0));
  const live = skyAt(seen, slots);
  const part = choice.part ?? live.part;
  const progress = choice.part ? PREVIEW_PROGRESS[choice.part] : live.progress;
  const weather = choice.weather ?? skyWeather(code);
  const name = displayName || accountName;
  const prayed = usePrayerStore((s) => s.logs.filter((l) => l.completed && l.date === day.today).length);
  const hijri = hijriDate(now, slots);

  const checkable = items.filter((i) => i.source !== 'event');
  // The flower grows with the five prayers and everything on the plan.
  const growth = (checkable.filter((i) => i.done).length + prayed) / (checkable.length + 5);
  const free = freeMinutes(blocks, minute, PLAN_UNTIL);
  const prayer = slots.find((s) => s.start > now);
  const facts = [
    checkable.length > 0 && `${checkable.filter((i) => i.done).length} of ${checkable.length} done`,
    free > 0 && `${formatMinutes(free)} free until ${PLAN_UNTIL / 60}:00`,
    prayer && `${prayer.prayer} in ${formatDuration(prayer.start.getTime() - now.getTime())}`,
  ].filter(Boolean);

  return (
    <section className="hero" aria-label="Today">
      <div className="hero-scene">
        <LivingScene part={part} progress={progress} weather={weather} growth={Math.min(1, growth)} />
        <div className="hero-scrim" />
      </div>

      <div className="hero-top">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="scene-text text-[15px] font-semibold"><span className="md:hidden">{format(now, 'EEE d MMM')}</span><span className="max-md:hidden">{format(now, 'EEEE d MMMM')}</span></p>
            <SkyPill now={now} part={part} weather={weather} choice={choice} onChoose={setChoice} />
            {onShowPanel && <button type="button" className="scene-chip hero-panel" onClick={onShowPanel}><PanelRightOpen size={15} /> Assistant</button>}
          </div>
          {hijri && <p className="scene-text text-[13px] font-medium mt-1">{hijri}</p>}
          <h1 className="home-greeting scene-text font-title">
            {greetingFor(now, name)}
            <button type="button" className="home-name" onClick={() => setNaming(true)} aria-label={name ? 'Change your name' : 'Add your name'} title={name ? 'Change your name' : 'Add your name'}>
              <PenLine size={15} />
            </button>
          </h1>
          <p className="scene-text text-[15px] font-medium mt-3 tabular-nums">{facts.length ? `${facts.join(', ')}.` : 'Nothing is waiting for you today.'}</p>
        </div>
        <DayRing day={day} />
      </div>

      <AskBar onCloseDay={() => setClosing(true)} />

      {closing && <CloseDayDialog day={day} onClose={() => setClosing(false)} />}
      {naming && <NameDialog onClose={() => setNaming(false)} />}
    </section>
  );
}
