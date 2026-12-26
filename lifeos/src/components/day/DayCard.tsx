import type { ComponentType, ReactNode } from 'react';
import { Trash2, type LucideProps } from 'lucide-react';
import { useDayStore } from '../../stores/dayStore';
import { useToastStore } from '../../stores/toastStore';
import type { DayEntry } from '../../types';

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
  icon: Icon,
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
  tone: 'sky' | 'sand' | 'mint' | 'blush';
  value: number;
  goal: number;
  format: (amount: number) => string;
  note: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="tendly-card p-5 sm:p-6 flex flex-col gap-4 min-w-0" aria-label={title}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="size-10 rounded-full flex items-center justify-center shrink-0"
            style={{ background: `var(--color-pastel-${tone})`, color: `var(--color-pastel-${tone}-ink)` }}
          >
            <Icon size={18} />
          </span>
          <h2 className="font-display text-[15px] font-semibold text-foreground">{title}</h2>
        </div>
        {action}
      </div>
      <div>
        <div className="flex flex-wrap items-baseline gap-x-1.5 mb-2.5">
          <span className="font-display text-[26px] font-semibold tracking-tight leading-none text-foreground tabular-nums">
            {format(value)}
          </span>
          <span className="text-[13px] text-muted-foreground tabular-nums">of {format(goal)}</span>
        </div>
        <ProgressBar value={value} goal={goal} label={title} />
        <p className="text-[12px] text-muted-foreground mt-2 tabular-nums">{note}</p>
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
        <li key={entry.id} className="flex items-center gap-3 py-1.5 border-t border-border/60 first:border-t-0 text-[13px]">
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
        </li>
      ))}
    </ul>
  );
}
