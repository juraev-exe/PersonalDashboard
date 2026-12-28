import React, { useMemo, useState } from 'react';
import { addDays, addWeeks, format, parseISO, startOfWeek } from 'date-fns';
import { Plus, Check, ChevronLeft, ChevronRight, Activity, GlassWater, BookOpen, Moon, Terminal, Shield, Trophy } from 'lucide-react';
import { Dumbbell, Bed, Brain, Utensils, AppleWhole, Carrot, Bicycle, Guitar, Leaf, Pen, Droplet } from '../components/icons/packIcons';
import { useHabitStore } from '../stores/habitStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useNotionReady } from '../stores/notionConnectionStore';
import { useToastStore } from '../stores/toastStore';
import { useToday } from '../hooks/useToday';
import { deleteWithUndo } from '../services/deleteWithUndo';
import { AUTO_SOURCES, describeRule } from '../services/habitAutomation';
import { PomodoroCategory, type Habit, type HabitAutoSource } from '../types';
import NotionSyncButton from '../components/NotionSyncButton';
import Modal from '../components/ui/Modal';

const ICONS = {
  Activity, GlassWater, BookOpen, Moon, Terminal, Shield, Trophy, Dumbbell, Bed, Brain,
  Utensils, AppleWhole, Carrot, Bicycle, Guitar, Leaf, Pen, Droplet,
};
/** Only the dashboard's older data still reads a color, so new habits all get the same one. */
const DEFAULT_COLOR = '#486640';

const dateKey = (d: Date) => format(d, 'yyyy-MM-dd');
const listNames = (names: string[]) =>
  names.length > 3 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.join(', ');

function HabitIcon({ icon }: { icon: string }) {
  if (icon.endsWith('.png')) {
    return <img src={`/images/icons/${icon}`} alt="" className="size-5 object-contain shrink-0" />;
  }
  const Icon = ICONS[icon as keyof typeof ICONS] ?? Activity;
  return <Icon size={18} className="shrink-0 text-muted-foreground" />;
}

export default function HabitsPage() {
  const habits = useHabitStore((s) => s.habits);
  const logs = useHabitStore((s) => s.logs);
  const { addHabit, updateHabit, deleteHabit, loadHabits, toggleHabitDay, getStreak, syncFromNotion } = useHabitStore.getState();
  const automations = useSettingsStore((s) => s.habitAutomations) ?? {};
  const notionHabits = useSettingsStore((s) => s.notionHabitsDatabaseId);
  const notionReady = useNotionReady();
  const today = useToday();

  const [weeksBack, setWeeksBack] = useState(0);
  /** The habit being edited, 'new', or null when the dialog is closed. */
  const [editing, setEditing] = useState<Habit | 'new' | null>(null);

  const active = habits.filter((h) => !h.archived);
  const archived = habits.filter((h) => h.archived);
  const done = useMemo(
    () => new Set(logs.filter((l) => l.completed).map((l) => `${l.habitId}|${l.date}`)),
    [logs]
  );

  const weekOf = (back: number) => {
    const monday = addWeeks(startOfWeek(parseISO(today), { weekStartsOn: 1 }), -back);
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  };
  const week = weekOf(weeksBack);
  const thisWeek = weekOf(0);

  const isOpen = (h: Habit) =>
    h.frequency === 'weekly'
      ? !thisWeek.some((d) => done.has(`${h.id}|${dateKey(d)}`))
      : !done.has(`${h.id}|${today}`);
  const open = active.filter(isOpen);

  const summary =
    active.length === 0
      ? 'Tick off the things you want to do regularly.'
      : open.length === 0
        ? 'Everything is done for today.'
        : `Still to do: ${listNames(open.map((h) => h.name))}.`;

  const weekLabel =
    weeksBack === 0 ? 'This week' : weeksBack === 1 ? 'Last week' : `${format(week[0], 'd MMM')} – ${format(week[6], 'd MMM')}`;

  const describe = (h: Habit) => {
    const rule = automations[h.id];
    const streak = getStreak(h.id);
    return [
      h.frequency === 'weekly' ? 'Once a week' : 'Every day',
      h.frequency === 'daily' && streak > 1 && `${streak} days in a row`,
      rule && `ticks itself: ${describeRule(rule)}`,
    ]
      .filter(Boolean)
      .join(' · ');
  };

  return (
    <div className="animate-fade-in flex flex-col gap-5 max-w-[920px]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-[28px] font-semibold tracking-tight text-foreground">Habits</h1>
          <p className="text-[14px] text-muted-foreground mt-1">{summary}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {notionReady && notionHabits && <NotionSyncButton onSync={syncFromNotion} />}
          <button type="button" onClick={() => setEditing('new')} className="btn btn-primary">
            <Plus size={16} /> New habit
          </button>
        </div>
      </div>

      {active.length === 0 ? (
        <div className="tendly-card p-8 text-center">
          <p className="text-[15px] font-medium text-foreground">No habits yet</p>
          <p className="text-[13px] text-muted-foreground mt-1">Start with one small thing you want to do every day.</p>
          <button type="button" onClick={() => setEditing('new')} className="btn btn-secondary mt-4">Add a habit</button>
        </div>
      ) : (
        <section className="tendly-card overflow-hidden" aria-label="Habits by day">
          <div className="flex items-center gap-2 px-4 sm:px-5 py-2.5 border-b border-border">
            <div className="flex-1 min-w-0 flex items-center gap-1 -ml-2">
              <button type="button" className="btn btn-ghost btn-icon" aria-label="Previous week" onClick={() => setWeeksBack(weeksBack + 1)}>
                <ChevronLeft size={16} />
              </button>
              <span className="text-[13px] font-medium text-foreground tabular-nums" aria-live="polite">{weekLabel}</span>
              <button type="button" className="btn btn-ghost btn-icon" aria-label="Next week" disabled={weeksBack === 0} onClick={() => setWeeksBack(weeksBack - 1)}>
                <ChevronRight size={16} />
              </button>
            </div>
            <div className="hidden sm:grid grid-cols-7 gap-1.5 w-[300px] shrink-0" aria-hidden="true">
              {week.map((d) => (
                <div key={dateKey(d)} className={`text-center text-[11px] leading-tight tabular-nums ${dateKey(d) === today ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
                  {format(d, 'EEE')}
                  <br />
                  {format(d, 'd')}
                </div>
              ))}
            </div>
          </div>

          <ul>
            {active.map((habit) => (
              <li key={habit.id} className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 px-4 sm:px-5 py-2.5 border-t border-border first:border-t-0">
                <button
                  type="button"
                  onClick={() => setEditing(habit)}
                  aria-label={`Edit ${habit.name}`}
                  className="flex-1 min-w-0 min-h-11 flex items-center gap-3 text-left cursor-pointer"
                >
                  <HabitIcon icon={habit.icon} />
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium text-foreground truncate">{habit.name}</span>
                    <span className="block text-[12px] text-muted-foreground">{describe(habit)}</span>
                  </span>
                </button>
                <div className="grid grid-cols-7 gap-1.5 sm:w-[300px] shrink-0">
                  {week.map((d) => {
                    const key = dateKey(d);
                    const isDone = done.has(`${habit.id}|${key}`);
                    const isToday = key === today;
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={key > today}
                        aria-pressed={isDone}
                        aria-label={`${habit.name}, ${isToday ? 'today' : format(d, 'EEEE d MMMM')}`}
                        onClick={() => void toggleHabitDay(habit.id, key)}
                        className={`habit-day ${isDone ? 'is-done' : ''} ${isToday ? 'is-today' : ''}`}
                      >
                        {isDone ? <Check size={15} strokeWidth={3} /> : <span className="sm:hidden">{format(d, 'EEEEE')}</span>}
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {archived.length > 0 && (
        <details>
          <summary className="cursor-pointer min-h-11 flex items-center text-[13px] font-medium text-muted-foreground">
            Archived ({archived.length})
          </summary>
          <ul className="tendly-card">
            {archived.map((habit) => (
              <li key={habit.id} className="flex items-center gap-2 px-4 sm:px-5 py-2 border-t border-border first:border-t-0">
                <span className="flex-1 min-w-0 truncate text-[14px] text-foreground">{habit.name}</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => void updateHabit(habit.id, { archived: false })}>Restore</button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm text-destructive"
                  aria-label={`Delete ${habit.name}`}
                  onClick={() => void deleteWithUndo({ collection: 'habits', item: habit, name: habit.name, remove: deleteHabit, reload: loadHabits })}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <Modal
        isOpen={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'New habit' : 'Edit habit'}
        maxWidth={460}
        footer={
          <>
            {editing && editing !== 'new' && (
              <button
                type="button"
                className="btn btn-ghost mr-auto"
                onClick={() => {
                  const { id, name } = editing;
                  void updateHabit(id, { archived: true });
                  useToastStore.getState().show({
                    id: `archived-${id}-${Date.now()}`,
                    message: `Archived "${name}".`,
                    onUndo: () => void updateHabit(id, { archived: false }),
                  });
                  setEditing(null);
                }}
              >
                Archive
              </button>
            )}
            <button type="button" onClick={() => setEditing(null)} className="btn btn-secondary">Cancel</button>
            <button type="submit" form="habit-form" className="btn btn-primary">Save</button>
          </>
        }
      >
        {editing && (
          <HabitForm
            key={editing === 'new' ? 'new' : editing.id}
            habit={editing === 'new' ? null : editing}
            today={today}
            onSave={async (data) => {
              setEditing(null);
              if (editing === 'new') return (await addHabit({ ...data, dailyTarget: 1, color: DEFAULT_COLOR })).id;
              await updateHabit(editing.id, data);
              return editing.id;
            }}
          />
        )}
      </Modal>
    </div>
  );
}

function HabitForm({
  habit,
  today,
  onSave,
}: {
  habit: Habit | null;
  today: string;
  /** Returns the id of the saved habit. */
  onSave: (data: Pick<Habit, 'name' | 'icon' | 'frequency'>) => Promise<string>;
}) {
  const rule = habit ? useSettingsStore.getState().habitAutomations?.[habit.id] : undefined;
  const [name, setName] = useState(habit?.name ?? '');
  const [icon, setIcon] = useState(habit?.icon ?? 'Activity');
  const [frequency, setFrequency] = useState<Habit['frequency']>(habit?.frequency ?? 'daily');
  const [autoSource, setAutoSource] = useState<HabitAutoSource | ''>(rule?.source ?? '');
  const [autoThreshold, setAutoThreshold] = useState(rule?.threshold ?? 1);
  const [autoCategory, setAutoCategory] = useState<PomodoroCategory | ''>(rule?.category ?? '');
  const source = AUTO_SOURCES.find((s) => s.id === autoSource);

  const saveRule = (habitId: string) => {
    const { habitAutomations, updateSettings } = useSettingsStore.getState();
    const { [habitId]: previous, ...others } = habitAutomations ?? {};
    if (!autoSource) {
      if (previous) updateSettings({ habitAutomations: others });
      return;
    }
    const category = autoSource === 'focus_minutes' && autoCategory ? autoCategory : undefined;
    const threshold = Math.max(1, Math.round(autoThreshold) || 1);
    if (previous?.source === autoSource && previous.threshold === threshold && previous.category === category) return;
    // Counts from today, so saving a rule never rewrites days that have passed.
    updateSettings({ habitAutomations: { ...others, [habitId]: { source: autoSource, threshold, category, since: today } } });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    saveRule(await onSave({ name: name.trim(), icon, frequency }));
  };

  const label = 'block text-[13px] font-medium text-foreground mb-1.5';

  return (
    <form id="habit-form" onSubmit={submit} className="flex flex-col gap-5">
      <div>
        <label htmlFor="habit-name" className={label}>Name</label>
        <input id="habit-name" type="text" required placeholder="Read 10 pages" value={name} onChange={(e) => setName(e.target.value)} className="input" />
      </div>

      <fieldset>
        <legend className={label}>How often</legend>
        <div className="grid grid-cols-2 gap-2">
          {(['daily', 'weekly'] as const).map((f) => (
            <button key={f} type="button" aria-pressed={frequency === f} onClick={() => setFrequency(f)} className={`btn ${frequency === f ? 'btn-primary' : 'btn-secondary'}`}>
              {f === 'daily' ? 'Every day' : 'Once a week'}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className={label}>Icon</legend>
        <div className="grid grid-cols-6 sm:grid-cols-9 gap-1.5">
          {Object.entries(ICONS).map(([key, Icon]) => (
            <button
              key={key}
              type="button"
              aria-pressed={icon === key}
              aria-label={key.replace(/([a-z])([A-Z])/g, '$1 $2')}
              onClick={() => setIcon(key)}
              className={`h-11 rounded-lg border flex items-center justify-center cursor-pointer ${icon === key ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground'}`}
            >
              <Icon size={18} />
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="habit-auto" className={label}>Tick it for me from</label>
        <select
          id="habit-auto"
          value={autoSource}
          onChange={(e) => {
            const next = e.target.value as HabitAutoSource | '';
            setAutoSource(next);
            setAutoThreshold(AUTO_SOURCES.find((s) => s.id === next)?.defaultThreshold ?? 1);
          }}
          className="input"
        >
          <option value="">Nothing, I tick it myself</option>
          {AUTO_SOURCES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </div>

      {source?.unit && (
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="habit-auto-threshold" className={label}>At least ({source.unit})</label>
            <input
              id="habit-auto-threshold"
              type="number"
              inputMode="numeric"
              min="1"
              max={autoSource === 'prayers_completed' ? 5 : undefined}
              value={autoThreshold}
              onChange={(e) => setAutoThreshold(Number(e.target.value))}
              className="input"
            />
          </div>
          {autoSource === 'focus_minutes' && (
            <div>
              <label htmlFor="habit-auto-category" className={label}>Focus category</label>
              <select id="habit-auto-category" value={autoCategory} onChange={(e) => setAutoCategory(e.target.value as PomodoroCategory | '')} className="input">
                <option value="">Any</option>
                {Object.values(PomodoroCategory).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          )}
        </div>
      )}
    </form>
  );
}
