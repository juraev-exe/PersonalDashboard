import { useId, useState, type ComponentType, type FormEvent, type ReactNode } from 'react';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { ArrowUpRight, BookOpen, CalendarDays, Footprints, GlassWater, Pencil, Plus, Wallet, type LucideProps } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Modal from '../ui/Modal';
import Rolling from '../ui/Rolling';
import { useDayGoals } from '../../hooks/useDayGoals';
import { useToday } from '../../hooks/useToday';
import { logPages, setSteps } from '../../services/dayActions';
import { entriesOf, GLASS_ML, sumOf } from '../../services/dayLog';
import { useCalendarStore } from '../../stores/calendarStore';
import { useDayStore } from '../../stores/dayStore';
import { useFinanceStore } from '../../stores/financeStore';
import { useGoalStore } from '../../stores/goalStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useUpkeepStore } from '../../stores/upkeepStore';
import type { CurrentBook } from '../../types';
import { mergeGoogleEvents } from '../../utils/calendarEvents';
import { ProgressBar } from '../day/DayCard';
import type { Tone } from '../layout/navConfig';

function Card({ title, icon: Icon, tone, value, unit, note, progress, action }: {
  title: string;
  icon: ComponentType<LucideProps>;
  tone: Tone;
  value: string;
  unit?: string;
  note: ReactNode;
  progress?: { value: number; goal: number };
  action: { label: string; icon: ComponentType<LucideProps>; onClick: () => void };
}) {
  const ActionIcon = action.icon;
  return (
    <section className="stat" data-tone={tone} aria-label={title}>
      <div className="stat-top">
        <span className="stat-icon"><Icon size={17} /></span>
        <h2 className="stat-title">{title}</h2>
        <button type="button" className="stat-act" aria-label={action.label} title={action.label} onClick={action.onClick}><ActionIcon size={16} strokeWidth={2.2} /></button>
      </div>
      <div className="stat-value figure"><Rolling text={value} />{unit && <small>{unit}</small>}</div>
      <div className="stat-note">{note}</div>
      {progress && <ProgressBar value={progress.value} goal={progress.goal} label={title} />}
    </section>
  );
}

/** A note under a number that opens something. */
const Link = ({ children, label, onClick }: { children: ReactNode; label?: string; onClick: () => void }) => (
  <button type="button" className="stat-link" aria-label={label} title={label} onClick={onClick}>{children}</button>
);

/** One number in a small dialog. */
function NumberDialog({ title, subtitle, label, initial, min, max, step = 1, onSave, onClose }: {
  title: string; subtitle?: string; label: string; initial: number | ''; min: number; max: number; step?: number; onSave: (value: number) => void; onClose: () => void;
}) {
  const id = useId();
  const [value, setValue] = useState(String(initial));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSave(Number(value));
    onClose();
  };
  return (
    <Modal isOpen onClose={onClose} title={title} subtitle={subtitle} maxWidth={380} footer={<button type="submit" form={id} className="btn btn-primary">Save</button>}>
      <form id={id} onSubmit={submit}>
        <label className="text-[12px] font-medium text-muted-foreground flex flex-col gap-1.5">
          {label}
          <input className="input" type="number" inputMode="decimal" autoFocus required min={min} max={max} step={step} value={value} onChange={(e) => setValue(e.target.value)} />
        </label>
      </form>
    </Modal>
  );
}

function WaterStat({ date }: { date: string }) {
  const entries = useDayStore((s) => s.entries);
  const { waterMl: goal } = useDayGoals();
  const total = sumOf(entries, 'water', date);
  const last = entriesOf(entries, 'water', date).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const glasses = Math.round(goal / GLASS_ML);
  return (
    <Card
      title="Water"
      icon={GlassWater}
      tone="sky"
      value={(total / GLASS_ML).toLocaleString(undefined, { maximumFractionDigits: 1 })}
      unit={`of ${glasses} glasses`}
      note={
        <>
          <span className="truncate">{total >= goal ? 'Goal reached' : `${(total / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 })} L so far`}</span>
          {last && <Link label="Take the last glass off" onClick={() => useDayStore.getState().updateEntry(last.id, { deleted: true })}>Undo</Link>}
        </>
      }
      progress={{ value: total, goal }}
      action={{ label: 'Add a glass', icon: Plus, onClick: () => useDayStore.getState().addEntries([{ kind: 'water', date, amount: GLASS_ML }]) }}
    />
  );
}

function StepsStat({ date }: { date: string }) {
  const [editing, setEditing] = useState(false);
  const steps = useDayStore((s) => sumOf(s.entries, 'steps', date));
  const { steps: goal } = useDayGoals();
  return (
    <>
      <Card
        title="Steps"
        icon={Footprints}
        tone="green"
        value={steps.toLocaleString()}
        note={steps >= goal ? 'Goal reached' : `${(goal - steps).toLocaleString()} to go`}
        progress={{ value: steps, goal }}
        action={{ label: steps ? 'Update steps' : 'Add steps', icon: steps ? Pencil : Plus, onClick: () => setEditing(true) }}
      />
      {editing && (
        <NumberDialog title="Steps today" subtitle="Type the total your phone or watch shows. LifeOS cannot read it by itself yet." label="Total so far" initial={steps || ''} min={0} max={200000} onSave={(v) => setSteps(Math.round(v))} onClose={() => setEditing(false)} />
      )}
    </>
  );
}

/** Changes `book`, or starts a new one without it. */
function BookDialog({ book, onClose }: { book?: CurrentBook | null; onClose: () => void }) {
  const id = useId();
  const [title, setTitle] = useState(book?.title ?? '');
  const [pages, setPages] = useState(String(book?.totalPages ?? ''));
  const [start, setStart] = useState(String(book?.startPage ?? 0));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const totalPages = Math.round(Number(pages));
    useSettingsStore.getState().updateSettings({
      currentBook: { title: title.trim(), totalPages, startPage: Math.min(totalPages, Math.round(Number(start))), since: book?.since ?? new Date().toISOString() },
    });
    onClose();
  };
  const field = 'text-[12px] font-medium text-muted-foreground flex flex-col gap-1.5';
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={book ? 'Your book' : 'What are you reading?'}
      maxWidth={420}
      footer={
        <>
          {book && (
            <button type="button" className="btn btn-ghost" style={{ marginRight: 'auto' }} onClick={() => { useSettingsStore.getState().updateSettings({ currentBook: null }); onClose(); }}>
              Put it away
            </button>
          )}
          <button type="submit" form={id} className="btn btn-primary">Save</button>
        </>
      }
    >
      <form id={id} onSubmit={submit} className="flex flex-col gap-4">
        <label className={field}>Title<input className="input" autoFocus required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className={field}>Pages<input className="input" type="number" required min={1} max={20000} value={pages} onChange={(e) => setPages(e.target.value)} /></label>
          <label className={field}>Started from page<input className="input" type="number" required min={0} max={20000} value={start} onChange={(e) => setStart(e.target.value)} /></label>
        </div>
      </form>
    </Modal>
  );
}

function ReadingStat({ date }: { date: string }) {
  const [dialog, setDialog] = useState<'book' | 'next' | 'pages' | null>(null);
  const entries = useDayStore((s) => s.entries);
  const book = useSettingsStore((s) => s.currentBook);
  const today = sumOf(entries, 'reading', date);
  const read = book
    ? entries.filter((e) => e.kind === 'reading' && !e.deleted && e.createdAt >= book.since).reduce((sum, e) => sum + e.amount, book.startPage)
    : 0;
  const done = Boolean(book && read >= book.totalPages);
  return (
    <>
      <Card
        title="Reading"
        icon={BookOpen}
        tone="violet"
        value={book ? (done ? 'Finished' : `Page ${read.toLocaleString()}`) : String(today)}
        unit={book ? (done ? undefined : `of ${book.totalPages.toLocaleString()}`) : today === 1 ? 'page' : 'pages'}
        note={<Link label={book ? 'Edit the book' : undefined} onClick={() => setDialog('book')}>{book?.title ?? 'Add a book'}</Link>}
        progress={book ? { value: read, goal: book.totalPages } : undefined}
        action={{ label: !book ? 'Pick a book' : done ? 'Next book' : 'Add pages', icon: Plus, onClick: () => setDialog(book && !done ? 'pages' : 'next') }}
      />
      {(dialog === 'book' || dialog === 'next') && <BookDialog book={dialog === 'book' ? book : null} onClose={() => setDialog(null)} />}
      {dialog === 'pages' && <NumberDialog title="Pages read" subtitle={book?.title} label="How many since last time" initial="" min={1} max={2000} onSave={(v) => logPages(Math.round(v))} onClose={() => setDialog(null)} />}
    </>
  );
}

const money = (amount: number) => `${amount < 0 ? '-' : ''}$${Math.abs(amount).toLocaleString(undefined, { minimumFractionDigits: amount % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

function BudgetStat({ date }: { date: string }) {
  const [editing, setEditing] = useState(false);
  const navigate = useNavigate();
  const budget = useSettingsStore((s) => s.dailyBudget);
  const spent = useFinanceStore((s) => s.transactions.filter((t) => t.type === 'expense' && t.date === date).reduce((sum, t) => sum + t.amount, 0));
  return (
    <>
      <Card
        title={budget ? 'Left' : 'Spent'}
        icon={Wallet}
        tone="sun"
        value={money(budget ? budget - spent : spent)}
        note={<Link label={budget ? 'Change the daily budget' : undefined} onClick={() => setEditing(true)}>{budget ? `${money(spent)} of ${money(budget)}` : 'Set a budget'}</Link>}
        progress={budget ? { value: spent, goal: budget } : undefined}
        action={{ label: 'Open Finance', icon: ArrowUpRight, onClick: () => navigate('/finance') }}
      />
      {editing && (
        <NumberDialog title="Daily budget" subtitle="What you want to spend in a day at most. 0 turns it off." label="Amount in $" initial={budget ?? ''} min={0} max={1000000} step={0.01} onSave={(v) => useSettingsStore.getState().updateSettings({ dailyBudget: v || null })} onClose={() => setEditing(false)} />
      )}
    </>
  );
}

function NextStat({ date }: { date: string }) {
  const navigate = useNavigate();
  const events = useCalendarStore((s) => s.events);
  const googleEvents = useCalendarStore((s) => s.googleEvents);
  const goals = useGoalStore((s) => s.goals);
  const upkeep = useUpkeepStore((s) => s.items);
  const next = [
    ...mergeGoogleEvents(events, googleEvents).map((e) => ({ title: e.title, date: e.date, path: '/calendar' })),
    ...goals.filter((g) => g.status === 'active' && g.deadline).map((g) => ({ title: g.title, date: g.deadline!.slice(0, 10), path: '/goals' })),
    ...upkeep.filter((i) => i.kind === 'birthday').map((i) => ({ title: `${i.title}'s birthday`, date: i.nextDate, path: '/calendar' })),
  ]
    .filter((i) => i.date > date)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const days = next ? differenceInCalendarDays(parseISO(next.date), parseISO(date)) : 0;
  return (
    <Card
      title="Next up"
      icon={CalendarDays}
      tone="coral"
      value={next ? (days === 1 ? 'Tomorrow' : `${days} days`) : 'Nothing'}
      note={<span className="truncate" title={next?.title}>{next ? `${next.title}, ${format(parseISO(next.date), 'd MMM')}` : 'No event or deadline ahead'}</span>}
      action={next ? { label: `Open ${next.title}`, icon: ArrowUpRight, onClick: () => navigate(next.path) } : { label: 'Add an event', icon: Plus, onClick: () => navigate('/calendar') }}
    />
  );
}

export default function StatCards() {
  const date = useToday();
  return (
    <div className="stat-grid">
      <WaterStat date={date} />
      <StepsStat date={date} />
      <ReadingStat date={date} />
      <BudgetStat date={date} />
      <NextStat date={date} />
    </div>
  );
}
