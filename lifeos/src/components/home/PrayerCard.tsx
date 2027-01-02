import { format } from 'date-fns';
import { Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import Rolling from '../ui/Rolling';
import { usePrayerTimes } from '../../hooks/usePrayerTimes';
import { formatCountdown } from '../../services/prayerTimes';
import { usePrayerStore } from '../../stores/prayerStore';
import { useToastStore } from '../../stores/toastStore';
import './prayer.css';

/** The next prayer with a live countdown, today's five times, and a button for the one that is on. */
export default function PrayerCard() {
  const { now, slots, current, next, location } = usePrayerTimes(1000);
  const logs = usePrayerStore((s) => s.logs);
  const togglePrayer = usePrayerStore((s) => s.togglePrayer);
  // Polar day and night give no times.
  if (!next) return null;

  const done = current && logs.some((l) => l.completed && l.prayer === current.prayer && l.date === current.dateKey);
  const tomorrow = format(next.start, 'yyyy-MM-dd') !== format(now, 'yyyy-MM-dd');

  const toggle = () => {
    if (!current) return;
    togglePrayer(current.prayer, current.dateKey).catch(() =>
      useToastStore.getState().show({ id: `prayer-${Date.now()}`, message: `${current.prayer} could not be saved.`, warning: true })
    );
  };

  return (
    <section className="prayer-card" aria-label="Next prayer">
      <p className="prayer-quiet">Next prayer</p>
      <h2 key={next.prayer} className="prayer-name font-title">{next.prayer}</h2>
      <p className="prayer-count">
        in <Rolling text={formatCountdown(next.start.getTime() - now.getTime())} />
        <span className="prayer-quiet"> at {format(next.start, 'HH:mm')}{tomorrow && ' tomorrow'}</span>
      </p>

      <ol className="prayer-times">
        {slots.map((slot) => (
          <li key={slot.prayer} aria-current={slot.prayer === next.prayer ? 'time' : undefined}>
            <span>{slot.prayer}</span>
            <b>{format(slot.start, 'HH:mm')}</b>
          </li>
        ))}
      </ol>

      {current && (
        <button type="button" className="prayer-done" aria-pressed={Boolean(done)} onClick={toggle}>
          {done && <Check size={15} strokeWidth={3} />}
          {done ? `${current.prayer} prayed` : `I prayed ${current.prayer}`}
        </button>
      )}

      <Link to="/prayers" className="prayer-place">{location.name}</Link>
    </section>
  );
}
