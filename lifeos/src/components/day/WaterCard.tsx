import { GlassWater, Plus } from 'lucide-react';
import { useDayGoals } from '../../hooks/useDayGoals';
import { entriesOf, GLASS_ML, sumOf } from '../../services/dayLog';
import { useDayStore } from '../../stores/dayStore';
import DayCard from './DayCard';

const ml = (amount: number) => `${amount.toLocaleString()} ml`;

export default function WaterCard({ date }: { date: string }) {
  const entries = useDayStore((s) => s.entries);
  const { waterMl: goal } = useDayGoals();
  const total = sumOf(entries, 'water', date);
  const last = entriesOf(entries, 'water', date).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const glassesLeft = Math.ceil((goal - total) / GLASS_ML);

  const drink = (amount: number) => useDayStore.getState().addEntries([{ kind: 'water', date, amount }]);

  return (
    <DayCard
      title="Water"
      icon={GlassWater}
      tone="sky"
      value={total}
      goal={goal}
      format={ml}
      note={glassesLeft > 0 ? `${glassesLeft} ${glassesLeft === 1 ? 'glass' : 'glasses'} to go` : 'Goal reached'}
    >
      <div className="flex flex-wrap gap-2 mt-auto">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => drink(GLASS_ML)}>
          <Plus size={13} /> Glass, 250 ml
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => drink(500)}>
          <Plus size={13} /> Bottle, 500 ml
        </button>
        {last && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => useDayStore.getState().updateEntry(last.id, { deleted: true })}
          >
            Undo last
          </button>
        )}
      </div>
    </DayCard>
  );
}
