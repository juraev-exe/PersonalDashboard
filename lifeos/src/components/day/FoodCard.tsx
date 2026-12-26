import { useId, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Plus, Utensils } from 'lucide-react';
import { useDayGoals } from '../../hooks/useDayGoals';
import { COMMON_FOODS, entriesOf, recentFoods, sumOf, type Food } from '../../services/dayLog';
import { useDayStore } from '../../stores/dayStore';
import DayCard, { EntryList } from './DayCard';

const kcal = (amount: number) => `${amount.toLocaleString()} kcal`;

/** With `compact`, only the total, for the dashboard. */
export default function FoodCard({ date, compact, action }: { date: string; compact?: boolean; action?: ReactNode }) {
  const id = useId();
  const entries = useDayStore((s) => s.entries);
  const { calories: goal } = useDayGoals();
  const [name, setName] = useState('');
  const [calories, setCalories] = useState('');
  /** The number came from a suggestion, so picking another food may replace it. */
  const [suggested, setSuggested] = useState(false);

  const eaten = entriesOf(entries, 'food', date);
  const total = sumOf(entries, 'food', date);
  const recent = useMemo(() => recentFoods(entries), [entries]);
  const known = useMemo(() => {
    const names = new Set(recent.map((f) => f.name.toLowerCase()));
    return [...recent, ...COMMON_FOODS.filter((f) => !names.has(f.name.toLowerCase()))];
  }, [recent]);

  const amount = Math.round(Number(calories));
  const valid = Boolean(name.trim()) && calories !== '' && amount >= 0 && amount <= 10_000;

  const log = (food: Food) =>
    useDayStore.getState().addEntries([{ kind: 'food', date, title: food.name, amount: food.calories }]);

  const changeName = (value: string) => {
    setName(value);
    const match = known.find((f) => f.name.toLowerCase() === value.trim().toLowerCase());
    if (match && (suggested || calories === '')) {
      setCalories(String(match.calories));
      setSuggested(true);
    } else if (!match && suggested) {
      setCalories('');
      setSuggested(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    log({ name: name.trim(), calories: amount });
    setName('');
    setCalories('');
    setSuggested(false);
  };

  return (
    <DayCard
      title="Calories"
      icon={Utensils}
      tone="sand"
      value={total}
      goal={goal}
      format={kcal}
      note={total <= goal ? `${kcal(goal - total)} left` : `${kcal(total - goal)} above your target`}
      action={action}
    >
      {compact ? (
        <p className="text-[13px] text-muted-foreground mt-auto truncate">
          {eaten.length > 0 ? eaten.map((e) => e.title).join(', ') : 'Nothing logged yet.'}
        </p>
      ) : (
        <>
          <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
            <div style={{ flex: '1 1 160px' }}>
              <label htmlFor={`${id}-name`} className="block text-[12px] font-medium text-muted-foreground mb-1.5">Food</label>
              <input id={`${id}-name`} className="input" list={`${id}-foods`} maxLength={120} autoComplete="off" value={name} onChange={(e) => changeName(e.target.value)} />
              <datalist id={`${id}-foods`}>
                {known.map((f) => (
                  <option key={f.name} value={f.name}>{`about ${f.calories} kcal`}</option>
                ))}
              </datalist>
            </div>
            <div style={{ flex: '0 1 96px' }}>
              <label htmlFor={`${id}-kcal`} className="block text-[12px] font-medium text-muted-foreground mb-1.5">Calories</label>
              <input
                id={`${id}-kcal`}
                className="input"
                type="number"
                inputMode="numeric"
                min={0}
                max={10000}
                value={calories}
                onChange={(e) => {
                  setCalories(e.target.value);
                  setSuggested(false);
                }}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={!valid}>
              <Plus size={14} /> Add
            </button>
          </form>
          {recent.length > 0 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Log again">
              {recent.map((food) => (
                <button key={food.name} type="button" className="btn btn-secondary btn-sm max-w-full" onClick={() => log(food)} aria-label={`Log ${food.name} again, ${food.calories} kcal`}>
                  <Plus size={12} className="shrink-0" />
                  <span className="truncate">{food.name}</span>
                  <span className="text-muted-foreground tabular-nums shrink-0">{food.calories}</span>
                </button>
              ))}
            </div>
          )}
          <EntryList entries={eaten} unit="kcal" />
          <p className="text-[11.5px] text-muted-foreground">Suggested calories are typical values. Check the label for exact ones.</p>
        </>
      )}
    </DayCard>
  );
}
