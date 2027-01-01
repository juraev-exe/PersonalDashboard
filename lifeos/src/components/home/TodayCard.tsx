import { useMemo, useState, type FormEvent } from 'react';
import { Check, ListChecks, Plus, Star, Timer } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import CardHead from '../ui/CardHead';
import { useToday } from '../../hooks/useToday';
import { describeDue, sortByUrgency } from '../../services/dailyBrief';
import { finishTask, focusOn } from '../../services/dayActions';
import { setTopThree, TOP_COUNT, useTopThree } from '../../services/topThree';
import { unsavedNote, useTaskStore } from '../../stores/taskStore';
import { useToastStore } from '../../stores/toastStore';
import { ProgressBar } from '../day/DayCard';
import { TaskCategory, TaskPriority, TaskStatus } from '../../types';
import { toLocalDateKey, isDueBy } from '../../utils/activityDates';
import { categoryTone } from '../../utils/tones';

const SHOWN = 6;

function QuickAdd({ today }: { today: string }) {
  const [title, setTitle] = useState('');
  const { show } = useToastStore.getState();
  const add = async (e: FormEvent) => {
    e.preventDefault();
    const name = title.trim();
    if (!name) return;
    setTitle('');
    try {
      const { id } = await useTaskStore.getState().addTask({ title: name, description: '', priority: TaskPriority.MEDIUM, category: TaskCategory.PERSONAL, status: TaskStatus.TODO, recurring: false, dueDate: today });
      const note = unsavedNote(id);
      if (note) show({ id: `add-${id}`, message: `Added "${name}".${note}`, warning: true });
    } catch (error) {
      console.error('Could not add a task:', error);
      setTitle(name);
      show({ id: `add-${Date.now()}`, message: `"${name}" was not added. Try again.`, warning: true });
    }
  };
  return (
    <form onSubmit={add} className="quick-add">
      <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="Add a task for today" aria-label="Add a task for today" />
      <button type="submit" className="btn btn-primary btn-icon" style={{ width: 36, height: 36, borderRadius: 11 }} disabled={!title.trim()} aria-label="Add task"><Plus size={17} /></button>
    </form>
  );
}

/** The most urgent tasks, with the three chosen for today on top. */
export default function TodayCard() {
  const today = useToday();
  const navigate = useNavigate();
  const tasks = useTaskStore((s) => s.tasks);
  const starred = useTopThree(today);

  const { open, done, due } = useMemo(() => {
    const rank = (id: string) => (starred.includes(id) ? starred.indexOf(id) : TOP_COUNT);
    return {
      open: sortByUrgency(tasks.filter((t) => t.status !== TaskStatus.COMPLETED), today).sort((a, b) => rank(a.id) - rank(b.id)),
      done: tasks.filter((t) => t.status === TaskStatus.COMPLETED && toLocalDateKey(t.completedAt) === today).length,
      due: tasks.filter((t) => t.status !== TaskStatus.COMPLETED && isDueBy(t.dueDate, today)).length,
    };
  }, [tasks, starred, today]);

  const star = (id: string) => {
    if (starred.includes(id)) return setTopThree(today, starred.filter((s) => s !== id));
    // Finished or deleted ones no longer take up a place.
    const kept = starred.filter((s) => open.some((t) => t.id === s));
    if (kept.length >= TOP_COUNT) {
      useToastStore.getState().show({ id: `star-${Date.now()}`, message: 'Three is the limit. Take a star off another task first.' });
      return;
    }
    setTopThree(today, [...kept, id]);
  };

  return (
    <section className="tendly-card p-5 flex flex-col gap-4 min-w-0" aria-label="Today's tasks">
      <CardHead icon={ListChecks} tone="green" title="Today's list" subtitle={open.length ? 'Star up to three that matter most.' : 'Nothing is waiting.'}>
        <button type="button" onClick={() => navigate('/tasks')} className="btn btn-secondary btn-sm">All tasks</button>
      </CardHead>
      {done + due > 0 && (
        <div className="flex items-center gap-3" data-tone="green">
          <ProgressBar value={done} goal={done + due} label="Done today" />
          <span className="text-[12.5px] text-muted-foreground tabular-nums whitespace-nowrap">{done} of {done + due} done</span>
        </div>
      )}
      <ul className="flex flex-col comes-in">
        {open.slice(0, SHOWN).map((t) => {
          const top = starred.includes(t.id);
          const late = isDueBy(t.dueDate, today) && toLocalDateKey(t.dueDate) !== today;
          return (
            <li key={t.id} className="list-row group" data-tone={categoryTone(t.category)}>
              <button
                type="button"
                role="checkbox"
                aria-checked={false}
                aria-label={`Complete ${t.title}`}
                onClick={() => void finishTask(t)}
                className="tap-area shrink-0 cursor-pointer text-transparent hover:text-[var(--green)] transition-colors"
              >
                <span className="task-tick"><Check size={12} strokeWidth={3} /></span>
              </button>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-medium text-foreground truncate" title={t.title}>{t.title}</span>
                <span className="flex items-center gap-1.5 text-[12px]" style={{ color: late ? 'var(--coral-ink)' : 'var(--ink-3)' }}><span className="tone-dot" />{t.category}, {describeDue(t.dueDate, today).replace(/^[DN]/, (c) => c.toLowerCase())}</span>
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-icon shrink-0 md:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                style={{ width: 32, height: 32 }}
                aria-label={`Focus on ${t.title}`}
                title="Start focus"
                onClick={() => useToastStore.getState().show({ id: `focus-${Date.now()}`, message: focusOn(t) })}
              >
                <Timer size={14} />
              </button>
              <button type="button" className="tap-area star-btn" aria-pressed={top} aria-label={`${top ? 'Take the star off' : 'Star'} ${t.title}`} onClick={() => star(t.id)}>
                <Star size={17} />
              </button>
            </li>
          );
        })}
      </ul>
      {open.length > SHOWN && <p className="text-[13px] text-muted-foreground">{open.length - SHOWN} more in Tasks</p>}
      <div className="mt-auto"><QuickAdd today={today} /></div>
    </section>
  );
}
