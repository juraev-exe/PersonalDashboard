import { useEffect, useId, useState, type FormEvent } from 'react';
import { Bed } from 'lucide-react';
import { useDayGoals } from '../../hooks/useDayGoals';
import { entriesOf, formatMinutes, sleepDuration } from '../../services/dayLog';
import { useDayStore } from '../../stores/dayStore';
import DayCard, { removeWithUndo } from './DayCard';

/** The night that ended on this day. */
export default function SleepCard({ date }: { date: string }) {
  const id = useId();
  const entries = useDayStore((s) => s.entries);
  const { sleepMinutes: goal } = useDayGoals();
  const nights = entriesOf(entries, 'sleep', date);
  const night = nights[0];
  const [bed, setBed] = useState('');
  const [wake, setWake] = useState('');

  useEffect(() => {
    setBed(night?.startTime ?? '');
    setWake(night?.endTime ?? '');
  }, [date, night?.startTime, night?.endTime]);

  const slept = nights.reduce((sum, n) => sum + n.amount, 0);
  const minutes = bed && wake ? sleepDuration(bed, wake) : 0;
  const changed = bed !== (night?.startTime ?? '') || wake !== (night?.endTime ?? '');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!minutes) return;
    const fields = { amount: minutes, startTime: bed, endTime: wake };
    const { addEntries, updateEntry } = useDayStore.getState();
    if (night) updateEntry(night.id, fields);
    else addEntries([{ kind: 'sleep', date, title: 'Sleep', ...fields }]);
  };

  return (
    <DayCard
      title="Sleep"
      icon={Bed}
      tone="blush"
      value={slept}
      goal={goal}
      format={formatMinutes}
      note={!slept ? 'Not logged yet' : slept >= goal ? 'Goal reached' : `${formatMinutes(goal - slept)} under your goal`}
    >
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <div style={{ flex: '1 1 104px' }}>
          <label htmlFor={`${id}-bed`} className="block text-[12px] font-medium text-muted-foreground mb-1.5">Went to bed</label>
          <input id={`${id}-bed`} className="input" type="time" value={bed} onChange={(e) => setBed(e.target.value)} />
        </div>
        <div style={{ flex: '1 1 104px' }}>
          <label htmlFor={`${id}-wake`} className="block text-[12px] font-medium text-muted-foreground mb-1.5">Woke up</label>
          <input id={`${id}-wake`} className="input" type="time" value={wake} onChange={(e) => setWake(e.target.value)} />
        </div>
        {(changed || !night) && (
          <button type="submit" className="btn btn-primary" disabled={!minutes}>
            {minutes ? `Save ${formatMinutes(minutes)}` : 'Save'}
          </button>
        )}
        {night && !changed && (
          <button type="button" className="btn btn-ghost" onClick={() => removeWithUndo(night, 'Sleep')}>Clear</button>
        )}
      </form>
    </DayCard>
  );
}
