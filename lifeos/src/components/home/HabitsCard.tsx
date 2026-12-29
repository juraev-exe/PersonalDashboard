import { useMemo } from 'react';
import { format, parseISO, subDays } from 'date-fns';
import { Check, Repeat } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import CardHead from '../ui/CardHead';
import { useToday } from '../../hooks/useToday';
import { useHabitStore } from '../../stores/habitStore';
import { useToastStore } from '../../stores/toastStore';
import { toneFor } from '../../utils/tones';

const SHOWN = 6;

/** Each habit with its last seven days. A press marks today. */
export default function HabitsCard() {
  const today = useToday();
  const navigate = useNavigate();
  const habits = useHabitStore((s) => s.habits);
  const logs = useHabitStore((s) => s.logs);
  const { toggleHabitDay, getStreak } = useHabitStore.getState();

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => format(subDays(parseISO(today), 6 - i), 'yyyy-MM-dd')), [today]);
  const kept = useMemo(() => new Set(logs.filter((l) => l.completed).map((l) => `${l.habitId} ${l.date}`)), [logs]);
  const active = habits.filter((h) => !h.archived);

  const toggle = (id: string, name: string) =>
    toggleHabitDay(id, today).catch((error) => {
      console.error('Could not update a habit:', error);
      useToastStore.getState().show({ id: `habit-${Date.now()}`, message: `"${name}" was not updated. Try again.`, warning: true });
    });

  return (
    <section className="tendly-card p-5 flex flex-col gap-4 min-w-0" aria-label="Habits">
      <CardHead
        icon={Repeat}
        tone="violet"
        title="Habits"
        subtitle={active.length ? `${active.filter((h) => kept.has(`${h.id} ${today}`)).length} of ${active.length} done today` : 'Small things you want to do often'}
      >
        <button type="button" onClick={() => navigate('/habits')} className="btn btn-secondary btn-sm">{active.length ? 'All habits' : 'Add a habit'}</button>
      </CardHead>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {active.slice(0, SHOWN).map((h) => {
          const done = kept.has(`${h.id} ${today}`);
          const streak = getStreak(h.id);
          return (
            <li key={h.id} className="min-w-0">
              <button type="button" role="checkbox" aria-checked={done} data-tone={toneFor(h.name)} title={streak > 1 ? `${streak} days in a row` : undefined} onClick={() => void toggle(h.id, h.name)} className="habit-tile">
                <span className={`task-tick shrink-0${done ? ' is-done' : ''}`}>{done && <Check size={12} strokeWidth={3} />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-medium text-foreground truncate">{h.name}</span>
                  <span className="habit-week" aria-hidden="true">
                    {days.map((d) => <span key={d} className={kept.has(`${h.id} ${d}`) ? 'is-on' : undefined} />)}
                  </span>
                </span>
                {streak > 1 && <span className="tone-pill tabular-nums shrink-0">{streak} days</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {active.length > SHOWN && <p className="text-[13px] text-muted-foreground">{active.length - SHOWN} more in Habits</p>}
    </section>
  );
}
