import { useId, useState, type FormEvent } from 'react';
import { Dumbbell, Plus } from 'lucide-react';
import { useDayGoals } from '../../hooks/useDayGoals';
import { entriesOf, formatMinutes, sumOf } from '../../services/dayLog';
import { useDayStore } from '../../stores/dayStore';
import DayCard, { EntryList } from './DayCard';

const ACTIVITIES = ['Walking', 'Running', 'Gym', 'Cycling', 'Swimming', 'Football', 'Stretching'];

export default function ExerciseCard({ date }: { date: string }) {
  const id = useId();
  const entries = useDayStore((s) => s.entries);
  const { exerciseMinutes: goal } = useDayGoals();
  const [activity, setActivity] = useState('');
  const [duration, setDuration] = useState('');
  const total = sumOf(entries, 'exercise', date);
  const minutes = Math.round(Number(duration));
  const valid = Boolean(activity.trim()) && minutes >= 1 && minutes <= 1440;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    useDayStore.getState().addEntries([{ kind: 'exercise', date, title: activity.trim(), amount: minutes }]);
    setActivity('');
    setDuration('');
  };

  return (
    <DayCard
      title="Exercise"
      icon={Dumbbell}
      tone="coral"
      value={total}
      goal={goal}
      format={formatMinutes}
      note={total >= goal ? 'Goal reached' : `${formatMinutes(goal - total)} to go`}
    >
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <div style={{ flex: '1 1 130px' }}>
          <label htmlFor={`${id}-activity`} className="block text-[12px] font-medium text-muted-foreground mb-1.5">Activity</label>
          <input id={`${id}-activity`} className="input" list={`${id}-activities`} maxLength={120} autoComplete="off" value={activity} onChange={(e) => setActivity(e.target.value)} />
          <datalist id={`${id}-activities`}>
            {ACTIVITIES.map((a) => <option key={a} value={a} />)}
          </datalist>
        </div>
        <div style={{ flex: '0 1 88px' }}>
          <label htmlFor={`${id}-minutes`} className="block text-[12px] font-medium text-muted-foreground mb-1.5">Minutes</label>
          <input id={`${id}-minutes`} className="input" type="number" inputMode="numeric" min={1} max={1440} value={duration} onChange={(e) => setDuration(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary" disabled={!valid}>
          <Plus size={14} /> Add
        </button>
      </form>
      <EntryList entries={entriesOf(entries, 'exercise', date)} unit="min" />
    </DayCard>
  );
}
