import { useId, useState, type FormEvent } from 'react';
import { BellRing, Brush, Cake, Plus, Receipt, Sprout, Trash2 } from 'lucide-react';
import CardHead from '../ui/CardHead';
import Modal from '../ui/Modal';
import { useToday } from '../../hooks/useToday';
import { finishUpkeep } from '../../services/dayActions';
import { money } from '../../services/money';
import { describeUpkeep, needsAttention, UPKEEP_KINDS } from '../../services/upkeep';
import { useToastStore } from '../../stores/toastStore';
import { useUpkeepStore } from '../../stores/upkeepStore';
import type { UpkeepItem, UpkeepKind } from '../../types';

const LOOK = {
  bill: { icon: Receipt, tone: 'sun' },
  birthday: { icon: Cake, tone: 'pink' },
  chore: { icon: Brush, tone: 'sky' },
  plant: { icon: Sprout, tone: 'green' },
} as const;

function AddDialog({ today, onClose }: { today: string; onClose: () => void }) {
  const id = useId();
  const [kind, setKind] = useState<UpkeepKind>('bill');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(today);
  const [every, setEvery] = useState('1 month');
  const [amount, setAmount] = useState('');
  const field = 'text-[12px] font-medium text-muted-foreground flex flex-col gap-1.5';

  const choose = (next: UpkeepKind) => {
    setKind(next);
    const usual = UPKEEP_KINDS.find((k) => k.id === next)!.every!;
    setEvery(`${usual.count} ${usual.unit}`);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const [count, unit] = every.split(' ');
    try {
      useUpkeepStore.getState().add({
        title: title.trim(),
        kind,
        nextDate: date,
        every: every ? { count: Number(count), unit: unit as 'day' | 'month' | 'year' } : null,
        amount: kind === 'bill' && Number(amount) > 0 ? Number(amount) : undefined,
      });
      onClose();
    } catch (error) {
      console.error('Could not save it:', error);
      useToastStore.getState().show({ id: `upkeep-${Date.now()}`, message: 'That was not saved. This browser may be out of storage.', warning: true });
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Something that comes back" subtitle="It shows up here a few days before it is due." maxWidth={440} footer={<button type="submit" form={id} className="btn btn-primary">Add</button>}>
      <form id={id} onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Kind">
          {UPKEEP_KINDS.map((k) => (
            <button key={k.id} type="button" className="pick" aria-pressed={kind === k.id} onClick={() => choose(k.id)}>{k.label}</button>
          ))}
        </div>
        <label className={field}>
          {kind === 'birthday' ? 'Whose birthday' : 'What'}
          <input className="input" autoFocus required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className={field}>Next on<input className="input" type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label className={field}>
            Repeats
            <select className="input" value={every} onChange={(e) => setEvery(e.target.value)}>
              <option value="1 day">Every day</option>
              <option value="3 day">Every 3 days</option>
              <option value="7 day">Every week</option>
              <option value="14 day">Every 2 weeks</option>
              <option value="1 month">Every month</option>
              <option value="3 month">Every 3 months</option>
              <option value="1 year">Every year</option>
              <option value="">Only once</option>
            </select>
          </label>
        </div>
        {kind === 'bill' && (
          <label className={field}>
            Amount in $, optional
            <input className="input" type="number" min={0} step={0.01} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
        )}
        {kind === 'bill' && <p className="text-[12.5px] text-muted-foreground">With an amount, marking it as paid also adds the expense to Finance.</p>}
      </form>
    </Modal>
  );
}

/** Bills, birthdays, chores and plants that are due or nearly so. */
export default function UpkeepCard() {
  const today = useToday();
  const items = useUpkeepStore((s) => s.items);
  const [adding, setAdding] = useState(false);
  const [all, setAll] = useState(false);
  const due = needsAttention(items, today);
  const shown = all ? [...items].sort((a, b) => a.nextDate.localeCompare(b.nextDate)) : due;

  const remove = (item: UpkeepItem) => {
    const { remove: drop, put } = useUpkeepStore.getState();
    drop(item.id);
    useToastStore.getState().show({ id: `upkeep-${Date.now()}`, message: `Removed "${item.title}".`, onUndo: () => put(item) });
  };

  return (
    <section className="tendly-card p-5 flex flex-col gap-4 min-w-0" aria-label="Needs attention">
      <CardHead icon={BellRing} tone="coral" title="Needs attention" subtitle={due.length ? `${due.length} due soon` : 'Bills, birthdays, chores and plants'}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAdding(true)}><Plus size={13} /> Add</button>
      </CardHead>
      {shown.length === 0 && (
        <p className="text-[13px] text-muted-foreground leading-relaxed">
          {items.length ? 'Nothing is due soon.' : 'Add bills, birthdays, chores or plants, and they show up here in time.'}
        </p>
      )}
      <ul className="flex flex-col">
        {shown.map((item) => {
          const { icon: Icon, tone } = LOOK[item.kind];
          const late = item.nextDate < today;
          return (
            <li key={item.id} className="list-row" data-tone={tone}>
              <span className="tone-icon"><Icon size={17} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-medium text-foreground truncate" title={item.title}>{item.title}{item.kind === 'birthday' ? "'s birthday" : ''}</span>
                <span className="block text-[12px] tabular-nums" style={{ color: late ? 'var(--coral-ink)' : 'var(--ink-3)' }}>
                  {describeUpkeep(item, today)}{item.amount ? `, ${money(item.amount, 'short')}` : ''}
                </span>
              </span>
              {all && (
                <button type="button" className="btn btn-ghost btn-icon shrink-0" style={{ width: 32, height: 32 }} aria-label={`Remove ${item.title}`} onClick={() => remove(item)}><Trash2 size={14} /></button>
              )}
              <button type="button" className="btn btn-secondary btn-sm shrink-0" onClick={() => void finishUpkeep(item)}>{UPKEEP_KINDS.find((k) => k.id === item.kind)!.done}</button>
            </li>
          );
        })}
      </ul>
      {(all || items.length > due.length) && (
        <button type="button" onClick={() => setAll((v) => !v)} className="more-link">
          {all ? 'Only what is due' : `See all ${items.length}`}
        </button>
      )}
      {adding && <AddDialog today={today} onClose={() => setAdding(false)} />}
    </section>
  );
}
