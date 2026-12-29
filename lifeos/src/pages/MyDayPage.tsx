import { useMemo, useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight, Table2, Target } from 'lucide-react';
import DayGoalsDialog from '../components/day/DayGoalsDialog';
import DayPlanCard from '../components/day/DayPlanCard';
import DaySaveNotice from '../components/day/DaySaveNotice';
import ExerciseCard from '../components/day/ExerciseCard';
import FoodCard from '../components/day/FoodCard';
import SleepCard from '../components/day/SleepCard';
import WaterCard from '../components/day/WaterCard';
import PageBanner from '../components/scene/PageBanner';
import CardHead from '../components/ui/CardHead';
import { useToday } from '../hooks/useToday';
import { entriesOf, formatMinutes, sumOf } from '../services/dayLog';
import { HISTORY_DAYS, useDayStore } from '../stores/dayStore';

const PLAN_AHEAD_DAYS = 30;
const shift = (date: string, days: number) => format(addDays(parseISO(date), days), 'yyyy-MM-dd');

export default function MyDayPage() {
  const today = useToday();
  /** Null follows today, also past midnight. */
  const [picked, setPicked] = useState<string | null>(null);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const entries = useDayStore((s) => s.entries);
  const syncFailed = useDayStore((s) => s.syncFailed);
  const date = picked ?? today;
  const isFuture = date > today;

  const go = (days: number) => {
    const next = shift(date, days);
    setPicked(next === today ? null : next);
  };

  const week = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const day = shift(today, -i);
        return {
          day,
          water: sumOf(entries, 'water', day),
          // Zero is a valid amount for food, so it has to look different from nothing logged.
          food: entriesOf(entries, 'food', day).length ? sumOf(entries, 'food', day).toLocaleString() : '',
          sleep: sumOf(entries, 'sleep', day),
          exercise: sumOf(entries, 'exercise', day),
          steps: sumOf(entries, 'steps', day),
          reading: sumOf(entries, 'reading', day),
        };
      }),
    [entries, today]
  );

  return (
    <div className="animate-fade-in w-full flex flex-col gap-5 pb-16">
      <PageBanner title="My Day" subtitle={`${date === today ? 'Today, ' : ''}${format(parseISO(date), 'EEEE d MMMM')}`}>
        <button type="button" className="btn btn-secondary btn-icon" aria-label="Previous day" disabled={date <= shift(today, 1 - HISTORY_DAYS)} onClick={() => go(-1)}>
          <ChevronLeft size={15} />
        </button>
        <button type="button" className="btn btn-secondary" disabled={date === today} onClick={() => setPicked(null)}>Today</button>
        <button type="button" className="btn btn-secondary btn-icon" aria-label="Next day" disabled={date >= shift(today, PLAN_AHEAD_DAYS)} onClick={() => go(1)}>
          <ChevronRight size={15} />
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => setGoalsOpen(true)}>
          <Target size={14} /> Goals
        </button>
      </PageBanner>

      <DaySaveNotice />
      {syncFailed && (
        <p role="status" className="tendly-subtile px-4 py-3 text-[13px] text-foreground">
          My Day is saved on this device, but it has not reached your account yet. It is sent again when you come back online or reopen the app.
        </p>
      )}

      {isFuture ? (
        <DayPlanCard date={date} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <div className="flex flex-col gap-5 min-w-0">
            <DayPlanCard date={date} />
            <SleepCard date={date} />
          </div>
          <div className="flex flex-col gap-5 min-w-0">
            <WaterCard date={date} />
            <FoodCard date={date} />
            <ExerciseCard date={date} />
          </div>
        </div>
      )}

      <section className="tendly-card p-5 flex flex-col gap-4">
        <CardHead icon={Table2} title="Last 7 days" />
        <div className="overflow-x-auto">
          <table className="w-full text-[13.5px] tabular-nums">
            <thead>
              <tr className="text-left text-[12.5px] text-muted-foreground">
                {['Day', 'Water', 'Calories', 'Sleep', 'Exercise', 'Steps', 'Pages'].map((name, i) => (
                  <th key={name} scope="col" className={`font-medium pb-2 whitespace-nowrap ${i ? 'text-right pl-4' : ''}`}>{name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {week.map((d) => (
                <tr key={d.day} className="border-t border-border/60">
                  <th scope="row" className="text-left font-medium py-2 whitespace-nowrap text-foreground">
                    {d.day === today ? 'Today' : format(parseISO(d.day), 'EEE d')}
                  </th>
                  {[
                    d.water && `${d.water.toLocaleString()} ml`,
                    d.food,
                    d.sleep && formatMinutes(d.sleep),
                    d.exercise && formatMinutes(d.exercise),
                    d.steps && d.steps.toLocaleString(),
                    d.reading,
                  ].map((value, i) => (
                    <td key={i} className={`text-right pl-4 py-2 whitespace-nowrap ${value ? 'text-foreground' : 'text-muted-foreground'}`}>
                      {value || <span aria-label="not logged">-</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {goalsOpen && <DayGoalsDialog onClose={() => setGoalsOpen(false)} />}
    </div>
  );
}
