import { useState, type FormEvent } from 'react';
import { CalendarClock, Check, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import CardHead from '../ui/CardHead';
import { useDay } from '../../hooks/useDay';
import { toggleItem } from '../../services/dayActions';
import { formatMinutes } from '../../services/dayLog';
import { clockOf, DEFAULT_BLOCK, minutesOf } from '../../services/dayPlanner';
import { byPrayer, timeFor, type PrayerSection } from '../../services/prayerPlan';
import { useDayStore } from '../../stores/dayStore';
import './prayer.css';

function AddRow({ at, date, onClose }: { at: number; date: string; onClose: () => void }) {
  const [title, setTitle] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (title.trim()) {
      useDayStore.getState().addEntries([{ kind: 'plan', date, title: title.trim(), startTime: clockOf(at), endTime: clockOf(at + DEFAULT_BLOCK) }]);
    }
    onClose();
  };
  return (
    <form onSubmit={submit} className="plan-add" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <span className="plan-time">{clockOf(at)}</span>
      <input className="input" autoFocus maxLength={200} placeholder="What is it?" aria-label={`What to do at ${clockOf(at)}`} value={title} onChange={(e) => setTitle(e.target.value)} />
      <button type="submit" className="btn btn-primary btn-sm">Add</button>
    </form>
  );
}

/** Today's plan under the five prayers. */
export default function PrayerPlan() {
  const { items, blocks, slots, minute, today } = useDay();
  const navigate = useNavigate();
  const [adding, setAdding] = useState<string | null>(null);
  const sections = byPrayer(items, slots);
  const isNow = (s: PrayerSection) => s.start !== null && minute >= s.start && minute < s.end;

  return (
    <section className="tendly-card p-5 flex flex-col gap-3 min-w-0" aria-label="Plan your day">
      <CardHead icon={CalendarClock} tone="brand" title="Plan your day" subtitle="Around your prayers">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/day')}>Open My Day</button>
      </CardHead>

      {sections.map((section) => (
        <div key={section.name} role="group" aria-label={section.name} className="flex flex-col gap-1.5">
          <div className={`plan-head${isNow(section) ? ' is-now' : ''}`}>
            <span className="plan-time">{section.start === null || section.name === 'Before Fajr' ? '' : clockOf(section.start)}</span>
            <h3 className="font-title">{section.name}</h3>
            {isNow(section) && <span className="plan-now">Now</span>}
            <i aria-hidden="true" />
            {slots.some((s) => s.prayer === section.name) && (
              <button type="button" className="tap-area plan-plus" aria-label={`Add after ${section.name}`} aria-expanded={adding === section.name} onClick={() => setAdding(adding === section.name ? null : section.name)}>
                <Plus size={16} />
              </button>
            )}
          </div>

          {section.items.map((item) => (
            <div key={item.key} className={`plan-item${item.done ? ' is-done' : ''}`}>
              <span className="plan-time">{item.start}</span>
              <div className="plan-body">
                {item.source === 'event' ? (
                  <span className="size-5 shrink-0 flex items-center justify-center" aria-hidden="true"><span className="tone-dot" /></span>
                ) : (
                  <button type="button" role="checkbox" aria-checked={item.done} aria-label={item.title} className="tap-area shrink-0 cursor-pointer" onClick={() => void toggleItem(item)}>
                    <span className={`task-tick${item.done ? ' is-done' : ''}`}>{item.done && <Check size={12} strokeWidth={3} />}</span>
                  </button>
                )}
                <span className="min-w-0">
                  <span className="plan-title">{item.title}</span>
                  {item.start && item.end && <span className="plan-length">{formatMinutes(Math.max(0, minutesOf(item.end) - minutesOf(item.start)))}</span>}
                </span>
              </div>
            </div>
          ))}

          {adding === section.name && <AddRow at={timeFor(section, blocks, minute)} date={today} onClose={() => setAdding(null)} />}
        </div>
      ))}
    </section>
  );
}
