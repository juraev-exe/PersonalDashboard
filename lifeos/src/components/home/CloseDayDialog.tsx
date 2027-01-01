import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { toneAt } from '../layout/navConfig';
import LivingScene from '../scene/LivingScene';
import type { Day } from '../../hooks/useDay';
import { dayStats, gratitudeIn, withGratitude } from '../../services/closeDay';
import { moveToTomorrow } from '../../services/dayActions';
import { useDayStore } from '../../stores/dayStore';
import { useFinanceStore } from '../../stores/financeStore';
import { useHabitStore } from '../../stores/habitStore';
import { useJournalStore } from '../../stores/journalStore';
import { usePomodoroStore } from '../../stores/pomodoroStore';
import { useTaskStore } from '../../stores/taskStore';
import { TaskStatus } from '../../types';
import { isDueBy } from '../../utils/activityDates';

const LINES = 3;

/** Looks back at the day, clears what is left, and ends on a postcard. */
export default function CloseDayDialog({ day, onClose }: { day: Day; onClose: () => void }) {
  const { today, items, starred } = day;
  const [step, setStep] = useState<'review' | 'postcard'>('review');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const card = useRef<HTMLDivElement>(null);
  const tasks = useTaskStore((s) => s.tasks);
  const habits = useHabitStore((s) => s.habits);
  const habitLogs = useHabitStore((s) => s.logs);
  const sessions = usePomodoroStore((s) => s.sessions);
  const entries = useDayStore((s) => s.entries);
  const transactions = useFinanceStore((s) => s.transactions);
  const [lines, setLines] = useState(() => {
    const saved = gratitudeIn(useJournalStore.getState().getEntryByDate(today)?.content ?? '');
    return Array.from({ length: LINES }, (_, i) => saved[i] ?? '');
  });

  const stats = useMemo(
    () => dayStats({ date: today, tasks, items, habits, habitLogs, sessions, entries, transactions }),
    [today, tasks, items, habits, habitLogs, sessions, entries, transactions]
  );
  const open = tasks.filter(
    (t) => t.status !== TaskStatus.COMPLETED && (isDueBy(t.dueDate, today) || starred.includes(t.id))
  );
  const thanks = lines.map((l) => l.trim()).filter(Boolean);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, []);
  useEffect(() => card.current?.focus(), [step]);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onClose();
      if (e.key !== 'Tab' || !card.current) return;
      // Stay inside while it is open.
      const stops = [...card.current.querySelectorAll<HTMLElement>('button:not(:disabled), input')];
      const [first, last] = [stops[0], stops[stops.length - 1]];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === card.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [onClose]);

  const close = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { getEntryByDate, saveEntry } = useJournalStore.getState();
      const entry = getEntryByDate(today);
      const content = withGratitude(entry?.content ?? '', lines);
      if (content !== (entry?.content ?? '')) await saveEntry(today, content, entry?.mood, entry?.tags ?? ['gratitude']);
      setStep('postcard');
    } catch (err) {
      console.error('Could not save the journal entry:', err);
      setError('Your lines were not saved. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="close-day" data-tone={toneAt(window.location.pathname)} role="dialog" aria-modal="true" aria-label="Close the day">
      <div className="close-day-scene"><LivingScene part={step === 'review' ? 'dusk' : 'night'} progress={step === 'review' ? 0.94 : 0.3} /></div>

      {step === 'review' ? (
        <div ref={card} tabIndex={-1} className="close-day-card outline-none" key="review">
          <h2 className="font-serif-display text-[34px] leading-none">Winding down</h2>
          <p className="text-[13.5px] text-muted-foreground mt-2">{format(day.now, 'EEEE, d MMMM')}</p>

          <div className="mt-5">
            {open.length === 0 ? (
              <p className="text-[14px]">Nothing is left over from today.</p>
            ) : (
              <>
                <p className="text-[14px] font-medium">{open.length} {open.length === 1 ? 'task is' : 'tasks are'} still open</p>
                <ul className="mt-1.5 text-[13.5px] text-muted-foreground">
                  {open.slice(0, 4).map((t) => <li key={t.id} className="truncate py-0.5">{t.title}</li>)}
                  {open.length > 4 && <li className="py-0.5">and {open.length - 4} more</li>}
                </ul>
                <button type="button" className="btn btn-secondary btn-sm mt-2.5" disabled={busy} onClick={() => { setBusy(true); void moveToTomorrow(open).finally(() => setBusy(false)); }}>
                  Move {open.length === 1 ? 'it' : 'them'} to tomorrow
                </button>
              </>
            )}
          </div>

          <form onSubmit={close} className="mt-6 flex flex-col gap-2">
            <p className="text-[14px] font-medium">What are you grateful for?</p>
            {lines.map((line, i) => (
              <input key={i} className="input" maxLength={200} value={line} aria-label={`Grateful for, line ${i + 1}`} placeholder={i === 0 ? 'A small thing counts' : ''} onChange={(e) => setLines((l) => l.map((v, n) => (n === i ? e.target.value : v)))} />
            ))}
            <p className="text-[12px] text-muted-foreground">Saved to today's journal. You can leave it empty.</p>
            {error && <p role="alert" className="text-[12.5px]" style={{ color: 'var(--color-danger)' }}>{error}</p>}
            <div className="flex justify-between gap-2 mt-3">
              <button type="button" className="btn btn-ghost" onClick={onClose}>Not yet</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>Close the day</button>
            </div>
          </form>
        </div>
      ) : (
        <motion.div
          ref={card}
          tabIndex={-1}
          key="postcard"
          className="close-day-card postcard outline-none"
          initial={{ opacity: 0, y: 60, rotate: 3 }}
          animate={{ opacity: 1, y: 0, rotate: -1.6 }}
          transition={{ duration: 0.8, delay: 0.5, ease: [0.23, 1, 0.32, 1] }}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-serif-display text-[38px] leading-none" style={{ color: 'inherit' }}>Rest well</h2>
              <p className="postcard-quiet text-[13px] mt-2">{format(day.now, 'EEEE, d MMMM yyyy')}</p>
            </div>
            <div className="postcard-stamp" aria-hidden="true"><LivingScene part="night" progress={0.5} /></div>
          </div>
          {stats.length > 0 ? (
            <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3">
              {stats.map((s) => (
                <div key={s.label}>
                  <dt className="text-[12px]">{s.label}</dt>
                  <dd className="font-serif-display text-[23px] leading-tight tabular-nums">{s.value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-6 text-[14.5px] leading-relaxed">A quiet day. Those count too.</p>
          )}
          {thanks.length > 0 && (
            <div className="mt-6 pt-4" style={{ borderTop: '1px solid #dfe3f0' }}>
              <p className="postcard-quiet text-[12px]">Grateful for</p>
              <ul className="font-serif-display text-[20px] leading-snug mt-1">{thanks.map((l, i) => <li key={i} className="break-words">{l}</li>)}</ul>
            </div>
          )}
          <button type="button" className="btn mt-7 w-full" onClick={onClose}>Good night</button>
        </motion.div>
      )}
    </div>,
    document.body
  );
}
