import { useMemo } from 'react';
import { format, parseISO, subDays } from 'date-fns';
import { CalendarCheck, Check, Moon } from 'lucide-react';
import { Link } from 'react-router-dom';
import PrayerCard from '../components/home/PrayerCard';
import PageBanner from '../components/scene/PageBanner';
import CardHead from '../components/ui/CardHead';
import { usePrayerTimes } from '../hooks/usePrayerTimes';
import { useToday } from '../hooks/useToday';
import { formatDuration } from '../services/prayerTimes';
import { usePrayerStore } from '../stores/prayerStore';
import { PrayerName } from '../types';

const PRAYERS = Object.values(PrayerName);

export default function PrayersPage() {
  // The rows read the logs through isPrayerCompleted, so this makes them follow changes.
  const logs = usePrayerStore((s) => s.logs);
  const togglePrayer = usePrayerStore((s) => s.togglePrayer);
  const isPrayerCompleted = usePrayerStore((s) => s.isPrayerCompleted);
  const streak = usePrayerStore((s) => s.getStreak());

  const today = useToday();
  const { now, slots, current, next, location } = usePrayerTimes();
  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => subDays(parseISO(today), 6 - i)), [today]);
  const doneToday = useMemo(() => PRAYERS.filter((p) => isPrayerCompleted(p, today)).length, [logs, today, isPrayerCompleted]);

  return (
    <div className="animate-fade-in flex flex-col gap-5">
      <PageBanner
        title="Prayers"
        subtitle={
          <>
            {current
              ? `${current.prayer} until ${format(current.end, 'HH:mm')}, ${formatDuration(current.end.getTime() - now.getTime())} left.`
              : next
                ? `Next is ${next.prayer} at ${format(next.start, 'HH:mm')}, in ${formatDuration(next.start.getTime() - now.getTime())}.`
                : 'Prayer times cannot be calculated for this place today.'}{' '}
            Times for <Link to="/settings" className="underline py-2">{location.name}</Link>.
          </>
        }
      />

      <div className="grid gap-5 items-start lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="flex flex-col gap-5 min-w-0">
      <PrayerCard />
      <section className="tendly-card overflow-hidden" aria-label="Today">
        <div className="p-5 pb-3"><CardHead icon={Moon} title="Today" subtitle={`${doneToday} of 5 done`} /></div>
        <ul className="pb-2">
          {PRAYERS.map((prayer) => {
            const done = isPrayerCompleted(prayer, today);
            const slot = slots.find((s) => s.prayer === prayer);
            const isNow = current?.prayer === prayer && current.dateKey === today;
            return (
              <li key={prayer} style={isNow ? { background: 'var(--tone-soft)' } : undefined}>
                <button
                  type="button"
                  aria-pressed={done}
                  onClick={() => void togglePrayer(prayer, today)}
                  className="w-full min-h-[56px] flex items-center gap-4 px-5 text-left cursor-pointer active:bg-muted"
                >
                  <span className={`task-tick ${done ? 'is-done' : ''}`}>{done && <Check size={12} strokeWidth={3} />}</span>
                  <span className={`flex-1 text-[15px] font-medium ${done ? 'text-muted-foreground' : 'text-foreground'}`}>{prayer}</span>
                  {isNow && <span className="tone-pill">Now</span>}
                  {slot && <span className="text-[14px] tabular-nums text-muted-foreground">{format(slot.start, 'HH:mm')}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      </div>

      <section className="tendly-card p-5" aria-label="Last 7 days">
        <div className="mb-4">
          <CardHead icon={CalendarCheck} title="Last 7 days" subtitle={streak > 0 ? `All five, ${streak === 1 ? '1 day' : `${streak} days in a row`}` : undefined} />
        </div>
        <div className="grid grid-cols-[auto_repeat(7,minmax(0,1fr))] gap-1.5 items-center">
          <span />
          {week.map((d) => (
            <span key={d.toISOString()} className="text-center text-[12px] text-muted-foreground tabular-nums">
              <span className="hidden sm:inline">{format(d, 'EEE')} </span>
              {format(d, 'd')}
            </span>
          ))}
          {PRAYERS.flatMap((prayer) => [
            <span key={prayer} className="pr-2 text-[13px] font-medium text-foreground">{prayer}</span>,
            ...week.map((d) => {
              const date = format(d, 'yyyy-MM-dd');
              const done = isPrayerCompleted(prayer, date);
              return (
                <button
                  key={`${prayer}-${date}`}
                  type="button"
                  aria-pressed={done}
                  aria-label={`${prayer}, ${date === today ? 'today' : format(d, 'EEEE d MMMM')}`}
                  onClick={() => void togglePrayer(prayer, date)}
                  className={`habit-day ${done ? 'is-done' : ''} ${date === today ? 'is-today' : ''}`}
                >
                  {done && <Check size={14} strokeWidth={3} />}
                </button>
              );
            }),
          ])}
        </div>
      </section>
      </div>
    </div>
  );
}
