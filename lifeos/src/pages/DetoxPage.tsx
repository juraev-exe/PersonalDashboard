// ============================================
// LifeOS — Digital Detox & Bad Habit Tracker Page
// ============================================

import React, { useState, useMemo } from 'react';
import { useDetoxStore } from '../stores/detoxStore';
import { deleteWithUndo } from '../services/deleteWithUndo';
import { useToastStore } from '../stores/toastStore';
import { ChartColumn, Check, CircleCheck, Flame, ShieldAlert, ShieldOff, Plus, Smartphone, Trash2, X } from 'lucide-react';
import { format, parseISO, subDays } from 'date-fns';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import PageBanner from '../components/scene/PageBanner';
import CardHead from '../components/ui/CardHead';
import Field from '../components/ui/Field';
import Modal from '../components/ui/Modal';
import StatTile from '../components/ui/StatTile';
import SwipeRow from '../components/ui/SwipeRow';
import { PICK_COLORS, toneOf } from '../utils/pickColors';
import { CHART_AXIS, CHART_COLORS, CHART_OTHER, CHART_TOOLTIP } from '../utils/tones';

const SCREENTIME_CATEGORIES = ['Social Media', 'Gaming', 'Doom Scrolling', 'Netflix/Video', 'Productive Work', 'Other'];
const FIRST_COLOR = '#e5486a';
const colorOf = (category: string) => (category === 'Other' ? CHART_OTHER : CHART_COLORS[SCREENTIME_CATEGORIES.indexOf(category)]);

export default function DetoxPage() {
  const badHabits = useDetoxStore((s) => s.badHabits);
  const badHabitLogs = useDetoxStore((s) => s.badHabitLogs);
  const screentimeLogs = useDetoxStore((s) => s.screentimeLogs);
  
  const addBadHabit = useDetoxStore((s) => s.addBadHabit);
  const loadDetoxData = useDetoxStore((s) => s.loadDetoxData);
  const deleteBadHabit = useDetoxStore((s) => s.deleteBadHabit);
  const toggleBadHabit = useDetoxStore((s) => s.toggleBadHabit);
  
  const addScreentimeLog = useDetoxStore((s) => s.addScreentimeLog);
  const deleteScreentimeLog = useDetoxStore((s) => s.deleteScreentimeLog);
  const getCleanStreak = useDetoxStore((s) => s.getCleanStreak);
  const getFirstDay = useDetoxStore((s) => s.getFirstDay);

  const todayStr = format(new Date(), 'yyyy-MM-dd');

  // Modals states
  const [isHabitModalOpen, setIsHabitModalOpen] = useState(false);
  const [isScreenModalOpen, setIsScreenModalOpen] = useState(false);

  // Form states - Bad Habit
  const [bhName, setBhName] = useState('');
  const [bhColor, setBhColor] = useState(FIRST_COLOR);

  // Form states - Screen Time
  const [stHours, setStHours] = useState('');
  const [stCategory, setStCategory] = useState(SCREENTIME_CATEGORIES[0]);
  const [stDate, setStDate] = useState(todayStr);

  // 7 days helper for bad habit grid
  const last7Days = useMemo(() => {
    const dates = [];
    for (let i = 6; i >= 0; i--) {
      dates.push(subDays(new Date(), i));
    }
    return dates;
  }, []);

  const handleSaveBadHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bhName.trim()) return;
    await addBadHabit(bhName, bhColor);
    setIsHabitModalOpen(false);
    setBhName('');
    setBhColor(FIRST_COLOR);
  };

  const handleSaveScreentime = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stHours || isNaN(Number(stHours)) || Number(stHours) <= 0) {
      useToastStore.getState().show({ id: `hours-${Date.now()}`, message: 'Enter the hours as a number, like 1.5.', warning: true });
      return;
    }
    await addScreentimeLog(Number(stHours), stCategory, stDate);
    setIsScreenModalOpen(false);
    setStHours('');
    setStDate(todayStr);
  };

  // Screen time stats
  const totalScreentimeToday = useMemo(() => {
    return screentimeLogs
      .filter((l) => l.date === todayStr)
      .reduce((sum, l) => sum + l.hours, 0);
  }, [screentimeLogs, todayStr]);

  // Screen time chart data (last 7 days)
  const chartData = useMemo(() => {
    const data = [];
    for (let i = 6; i >= 0; i--) {
      const d = subDays(new Date(), i);
      const dateStr = format(d, 'yyyy-MM-dd');
      const dayLabel = format(d, 'EEE');

      const dayLogs = screentimeLogs.filter((l) => l.date === dateStr);
      
      const categoryData: Record<string, number> = {};
      SCREENTIME_CATEGORIES.forEach(cat => {
        categoryData[cat] = dayLogs.filter(l => l.category === cat).reduce((sum, l) => sum + l.hours, 0);
      });

      data.push({
        name: dayLabel,
        ...categoryData,
      });
    }
    return data;
  }, [screentimeLogs]);

  // Clean status today
  const allCleanToday = useMemo(() => {
    return badHabits.every(h => {
      const log = badHabitLogs.find(l => l.habitId === h.id && l.date === todayStr);
      return log ? !log.occurred : true;
    });
  }, [badHabits, badHabitLogs, todayStr]);

  return (
    <div className="animate-fade-in flex flex-col gap-5 max-md:gap-3.5">
      <PageBanner title="Detox" subtitle="Screen time, and the habits you want to drop.">
        <button type="button" onClick={() => setIsScreenModalOpen(true)} className="btn btn-secondary"><Smartphone size={16} /> Log screen time</button>
        <button type="button" onClick={() => setIsHabitModalOpen(true)} className="btn btn-primary"><Plus size={16} /> New tracker</button>
      </PageBanner>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <StatTile icon={Smartphone} tone="sky" label="Screen time today" value={<>{Number(totalScreentimeToday.toFixed(1))}<small>hours</small></>} />
        <StatTile icon={allCleanToday ? CircleCheck : ShieldAlert} tone={allCleanToday ? 'green' : 'coral'} label="Habits to avoid" value={allCleanToday ? 'Clean so far' : 'Slipped today'} />
      </div>

      <div className="grid gap-5 items-start max-md:gap-3.5 lg:grid-cols-2">
        <section className="tendly-card p-5 flex flex-col gap-4 min-w-0" aria-label="Habits to avoid">
          <CardHead icon={ShieldOff} tone="coral" title="Habits to avoid" subtitle={badHabits.length ? 'Press a day to change it' : 'Add a habit you want to drop'} />
          {badHabits.map((habit) => {
            const occurredToday = badHabitLogs.find((l) => l.habitId === habit.id && l.date === todayStr)?.occurred ?? false;
            const cleanStreak = getCleanStreak(habit.id);
            const firstDay = getFirstDay(habit.id);
            return (
              <div key={habit.id} className="tendly-subtile p-4 flex flex-col gap-3" data-tone={toneOf(habit.color)}>
                <div className="flex items-center gap-2.5">
                  <span className="tone-dot" />
                  <span className="flex-1 min-w-0 truncate text-[14.5px] font-semibold text-foreground">{habit.name}</span>
                  <span className="tone-pill tabular-nums" data-tone="sun"><Flame size={13} /> {cleanStreak === 1 ? '1 day' : `${cleanStreak} days`} clean</span>
                  <button
                    type="button"
                    aria-label={`Delete ${habit.name}`}
                    onClick={() => void deleteWithUndo({ collection: 'bad_habits', item: habit, name: habit.name, remove: deleteBadHabit, reload: loadDetoxData })}
                    className="btn btn-ghost btn-icon -mr-2"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="grid grid-cols-7 gap-1.5" data-tone="green">
                  {last7Days.map((d) => {
                    const key = format(d, 'yyyy-MM-dd');
                    const occurred = badHabitLogs.find((l) => l.habitId === habit.id && l.date === key)?.occurred ?? false;
                    const isToday = key === todayStr;
                    const tracked = key >= firstDay;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleBadHabit(habit.id, key, !occurred)}
                        className={`habit-day ${tracked && !occurred ? 'is-done' : ''} ${isToday ? 'is-today' : ''}`}
                        style={occurred ? { background: 'var(--coral-block)', borderColor: 'transparent', color: '#fff' } : undefined}
                        aria-label={`${isToday ? 'Today' : format(d, 'EEEE d MMMM')}: ${occurred ? 'slipped' : tracked ? 'clean' : 'not tracked'}`}
                      >
                        {occurred ? <X size={15} strokeWidth={3} /> : tracked ? <Check size={15} strokeWidth={3} /> : format(d, 'EEEEE')}
                      </button>
                    );
                  })}
                </div>
                <div className="segmented" role="group" aria-label={`${habit.name} today`}>
                  <button type="button" aria-pressed={!occurredToday} onClick={() => toggleBadHabit(habit.id, todayStr, false)} className="flex-1">Stayed clean today</button>
                  <button type="button" aria-pressed={occurredToday} onClick={() => toggleBadHabit(habit.id, todayStr, true)} className="flex-1">Slipped today</button>
                </div>
              </div>
            );
          })}
        </section>

        <section className="tendly-card p-5 flex flex-col gap-4 min-w-0" aria-label="Screen time">
          <CardHead icon={ChartColumn} tone="sky" title="Screen time" subtitle="Hours a day, last 7 days" />
          <div className="h-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="name" {...CHART_AXIS} />
                <YAxis {...CHART_AXIS} />
                <Tooltip {...CHART_TOOLTIP} formatter={(value, name) => [`${value} hours`, name]} />
                {SCREENTIME_CATEGORIES.map((cat) => <Bar key={cat} dataKey={cat} stackId="a" fill={colorOf(cat)} stroke="var(--card)" strokeWidth={2} maxBarSize={28} radius={4} />)}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13px]" style={{ color: 'var(--ink-2)' }}>
            {SCREENTIME_CATEGORIES.map((cat) => <li key={cat} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: colorOf(cat) }} />{cat}</li>)}
          </ul>
          <div className="flex flex-col overflow-y-auto max-h-[230px] px-2.5 -mx-2.5">
            {screentimeLogs.length === 0 ? (
              <p className="text-[14px] text-muted-foreground">Nothing logged yet.</p>
            ) : (
              [...screentimeLogs].reverse().map((log) => {
                const remove = () => deleteWithUndo({ collection: 'screentime_logs', item: log, name: `${log.category}, ${log.hours}h`, remove: deleteScreentimeLog, reload: loadDetoxData });
                return (
                <SwipeRow key={log.id} name={`${log.category}, ${log.hours} hours on ${log.date}`} onDelete={remove} className="list-row">
                  <span className="size-2.5 rounded-full shrink-0" style={{ background: colorOf(log.category) }} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[14px] font-medium text-foreground truncate">{log.category}</span>
                    <span className="block text-[12.5px] text-muted-foreground">{format(parseISO(log.date), 'EEE d MMM')}</span>
                  </span>
                  <span className="text-[14px] font-semibold text-foreground tabular-nums">{log.hours}h</span>
                  <button
                    type="button"
                    aria-label={`Delete ${log.category}, ${log.hours} hours on ${log.date}`}
                    onClick={() => void remove()}
                    className="btn btn-ghost btn-icon"
                  >
                    <Trash2 size={14} />
                  </button>
                </SwipeRow>
                );
              })
            )}
          </div>
        </section>
      </div>

      <Modal
        isOpen={isHabitModalOpen}
        onClose={() => setIsHabitModalOpen(false)}
        title="New tracker"
        maxWidth={440}
        footer={
          <>
            <button type="button" onClick={() => setIsHabitModalOpen(false)} className="btn btn-secondary">Cancel</button>
            <button type="submit" form="tracker-form" className="btn btn-primary">Save</button>
          </>
        }
      >
        <form id="tracker-form" onSubmit={handleSaveBadHabit} className="flex flex-col gap-4">
          <Field label="Habit to avoid" htmlFor="tracker-name">
            <input id="tracker-name" type="text" required placeholder="Biting nails" value={bhName} onChange={(e) => setBhName(e.target.value)} className="input" />
          </Field>
          <div role="group" aria-label="Color" className="flex gap-2.5">
            {PICK_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setBhColor(c.value)}
                aria-label={c.name}
                aria-pressed={bhColor === c.value}
                className="size-[30px] rounded-full cursor-pointer"
                style={{ background: `var(--${c.tone}-tile)`, outline: bhColor === c.value ? '2px solid var(--foreground)' : 'none', outlineOffset: 2 }}
              />
            ))}
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isScreenModalOpen}
        onClose={() => setIsScreenModalOpen(false)}
        title="Log screen time"
        maxWidth={440}
        footer={
          <>
            <button type="button" onClick={() => setIsScreenModalOpen(false)} className="btn btn-secondary">Cancel</button>
            <button type="submit" form="screen-form" className="btn btn-primary">Save</button>
          </>
        }
      >
        <form id="screen-form" onSubmit={handleSaveScreentime} className="grid grid-cols-2 gap-3.5">
          <Field label="Hours" htmlFor="screen-hours">
            <input id="screen-hours" type="number" inputMode="decimal" step="0.1" min="0.1" max="24" required placeholder="1.5" value={stHours} onChange={(e) => setStHours(e.target.value)} className="input" />
          </Field>
          <Field label="Date" htmlFor="screen-date">
            <input id="screen-date" type="date" required value={stDate} onChange={(e) => setStDate(e.target.value)} className="input" />
          </Field>
          <div className="col-span-2">
            <Field label="Spent on" htmlFor="screen-category">
              <select id="screen-category" value={stCategory} onChange={(e) => setStCategory(e.target.value)} className="input">
                {SCREENTIME_CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  );
}
