import type { ComponentType, ReactNode } from 'react';
import { Trash2, type LucideProps } from 'lucide-react';
import { useDayStore } from '../../stores/dayStore';
import { useToastStore } from '../../stores/toastStore';
import type { DayEntry } from '../../types';
import type { Tone } from '../layout/navConfig';
import CardHead from '../ui/CardHead';
import Rolling from '../ui/Rolling';
import SwipeRow from '../ui/SwipeRow';

/** Removes an entry and offers to bring it back. */
export function removeWithUndo(entry: DayEntry, name = entry.title) {
  const { updateEntry } = useDayStore.getState();
  updateEntry(entry.id, { deleted: true });
  useToastStore.getState().show({
    id: `removed-${entry.id}-${Date.now()}`,
    message: `Removed "${name}".`,
    onUndo: () => updateEntry(entry.id, { deleted: false }),
  });
}

export function ProgressBar({ value, goal, label }: { value: number; goal: number; label: string }) {
  const percent = Math.min(100, Math.round((value / goal) * 100));
  return (
    <div className="progress-bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      <div className="progress-bar-fill" style={{ width: `${percent}%`, transition: 'width 300ms var(--ease-out)' }} />
    </div>
  );
}

/** The frame shared by the trackers: icon, amount so far, progress, then the ways to log. */
export default function DayCard({
  title,
  icon,
  tone,
  value,
  goal,
  format,
  note,
  action,
  children,
}: {
  title: string;
  icon: ComponentType<LucideProps>;
  tone: Tone;
  value: number;
  goal: number;
  format: (amount: number) => string;
  note: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="tendly-card p-5 flex flex-col gap-4 min-w-0" data-tone={tone} aria-label={title}>
      <CardHead icon={icon} title={title}>{action}</CardHead>
      <div>
        <div className="flex flex-wrap items-baseline gap-x-2 mb-3">
          <span className="figure text-[30px] text-foreground"><Rolling text={format(value)} /></span>
          <span className="text-[13.5px] text-muted-foreground tabular-nums">of {format(goal)}</span>
        </div>
        <ProgressBar value={value} goal={goal} label={title} />
        <p className="text-[13px] text-muted-foreground mt-2.5 tabular-nums">{note}</p>
      </div>
      {children}
    </section>
  );
}

export function EntryList({ entries, unit }: { entries: DayEntry[]; unit: string }) {
  if (entries.length === 0) return null;
  return (
    <ul className="flex flex-col">
      {entries.map((entry) => (
        <li key={entry.id}>
        <SwipeRow name={entry.title} onDelete={() => removeWithUndo(entry)} className="flex items-center gap-3 py-1.5 text-[14px]">
          <span className="min-w-0 flex-1 truncate text-foreground" title={entry.title}>{entry.title}</span>
          <span className="shrink-0 text-muted-foreground tabular-nums">{entry.amount.toLocaleString()} {unit}</span>
          <button
            type="button"
            onClick={() => removeWithUndo(entry)}
            aria-label={`Remove ${entry.title}`}
            className="btn btn-ghost btn-icon shrink-0"
            style={{ width: 32, height: 32 }}
          >
            <Trash2 size={14} />
          </button>
        </SwipeRow>
        </li>
      ))}
    </ul>
  );
}
