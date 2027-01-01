import { useMemo, useState } from 'react';
import { usePomodoroStore } from '../stores/pomodoroStore';
import { useTaskStore } from '../stores/taskStore';
import { useHabitStore } from '../stores/habitStore';
import { usePrayerStore } from '../stores/prayerStore';
import {
  BarChart, Bar, AreaChart, Area,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid
} from 'recharts';
import { format, subDays } from 'date-fns';
import { CalendarRange, ChartPie, CheckSquare, Moon, Repeat, Timer } from 'lucide-react';
import { PillTabs } from '../components/ui/BotanicalPrimitives';
import PageBanner from '../components/scene/PageBanner';
import CardHead from '../components/ui/CardHead';
import ShareDonut from '../components/ui/ShareDonut';
import StatTile from '../components/ui/StatTile';
import { PomodoroCategory } from '../types';
import { CHART_AXIS, CHART_TOOLTIP } from '../utils/tones';

const CATEGORIES: string[] = Object.values(PomodoroCategory);
const GRID = { stroke: 'var(--line)', vertical: false };

export default function AnalyticsPage() {
  const [timeRange, setTimeRange] = useState<'7days' | '30days'>('7days');

  const sessions = usePomodoroStore((s) => s.sessions);
  const tasks = useTaskStore((s) => s.tasks);
  const habits = useHabitStore((s) => s.habits);
  const habitLogs = useHabitStore((s) => s.logs);
  const prayerLogs = usePrayerStore((s) => s.logs);

  const daysCount = timeRange === '7days' ? 7 : 30;

  // Chart 1: Focus Hours (Last 7 or 30 days)
  const focusData = useMemo(() => {
    const data = [];
    for (let i = daysCount - 1; i >= 0; i--) {
      const d = subDays(new Date(), i);
      const dateStr = format(d, 'yyyy-MM-dd');
      const daySessions = sessions.filter((s) => s.date === dateStr);
      const duration = daySessions.reduce((sum, s) => sum + s.duration, 0) / 60;
      data.push({
        label: format(d, 'MMM d'),
        hours: parseFloat(duration.toFixed(1)),
      });
    }
    return data;
  }, [sessions, daysCount]);

  // Chart 2: Task Completion Trends
  const taskData = useMemo(() => {
    const data = [];
    for (let i = daysCount - 1; i >= 0; i--) {
      const d = subDays(new Date(), i);
      const dateStr = format(d, 'yyyy-MM-dd');
      const dayTasks = tasks.filter((t) => t.completedAt && format(new Date(t.completedAt), 'yyyy-MM-dd') === dateStr);
      data.push({
        label: format(d, 'MMM d'),
        completed: dayTasks.length,
      });
    }
    return data;
  }, [tasks, daysCount]);

  // Chart 3: Habit Performance Trend
  const habitData = useMemo(() => {
    const data = [];
    const activeHabits = habits.filter(h => !h.archived);
    if (activeHabits.length === 0) return [];

    for (let i = daysCount - 1; i >= 0; i--) {
      const d = subDays(new Date(), i);
      const dateStr = format(d, 'yyyy-MM-dd');
      const completedCount = activeHabits.filter(h => 
        habitLogs.some(l => l.habitId === h.id && l.date === dateStr && l.completed)
      ).length;
      
      const percentage = Math.round((completedCount / activeHabits.length) * 100);
      data.push({
        label: format(d, 'MMM d'),
        percentage,
      });
    }
    return data;
  }, [habits, habitLogs, daysCount]);

  // Chart 4: Category Distribution
  const categoryData = useMemo(() => {
    const map: Record<string, number> = {};
    sessions.forEach((s) => {
      map[s.category] = (map[s.category] || 0) + s.duration;
    });

    return Object.entries(map).map(([name, val]) => ({
      name,
      value: parseFloat((val / 60).toFixed(1)) // in hours, with 1 decimal place
    })).filter(item => item.value > 0);
  }, [sessions]);

  // Overall Statistics
  const totalFocusHours = useMemo(() => {
    return (sessions.reduce((sum, s) => sum + s.duration, 0) / 60).toFixed(1);
  }, [sessions]);

  const totalTasksCompleted = useMemo(() => {
    return tasks.filter((t) => t.status === 'completed').length;
  }, [tasks]);

  const prayerCompletionRate = useMemo(() => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const logsToday = prayerLogs.filter(l => l.date === todayStr && l.completed).length;
    return Math.round((logsToday / 5) * 100);
  }, [prayerLogs]);

  // Heatmap calculations
  const heatmapData = useMemo(() => {
    const counts: Record<string, number> = {};
    
    sessions.forEach(s => {
      counts[s.date] = (counts[s.date] || 0) + 1;
    });
    
    tasks.forEach(t => {
      if (t.completedAt) {
        try {
          const dateStr = format(new Date(t.completedAt), 'yyyy-MM-dd');
          counts[dateStr] = (counts[dateStr] || 0) + 1;
        } catch (e) {
          // Ignore
        }
      }
    });

    const data: { date: string; count: number }[] = [];
    // 52 weeks. Each column is one week from Monday, so a row is always the same weekday.
    for (let i = 51 * 7 + ((new Date().getDay() + 6) % 7); i >= 0; i--) {
      const d = subDays(new Date(), i);
      const dateStr = format(d, 'yyyy-MM-dd');
      data.push({ date: dateStr, count: counts[dateStr] || 0 });
    }
    return data;
  }, [sessions, tasks]);

  const getHeatColor = (count: number) => {
    if (count === 0) return 'var(--color-heat-0)';
    if (count <= 1) return 'var(--color-heat-1)';
    if (count <= 3) return 'var(--color-heat-2)';
    if (count <= 6) return 'var(--color-heat-3)';
    return 'var(--color-heat-4)';
  };

  return (
    <div className="animate-fade-in flex flex-col gap-5 max-md:gap-3.5">
      <PageBanner title="Insights" subtitle="Your focus time, tasks, habits and prayers over time.">
        <PillTabs<'7days' | '30days'>
          activeId={timeRange}
          onChange={setTimeRange}
          tabs={[
            { id: '7days', label: '7 days' },
            { id: '30days', label: '30 days' },
          ]}
        />
      </PageBanner>

      <div className="grid gap-3.5 grid-cols-2 lg:grid-cols-4">
        <StatTile icon={Timer} tone="coral" label="Focus time" value={<>{totalFocusHours}<small>hours</small></>} note="Since you started" />
        <StatTile icon={CheckSquare} tone="brand" label="Tasks done" value={totalTasksCompleted.toLocaleString()} note="Since you started" />
        <StatTile icon={Repeat} tone="green" label="Habits ticked" value={habitLogs.filter((l) => l.completed).length.toLocaleString()} note="Since you started" />
        <StatTile icon={Moon} tone="violet" label="Prayers" value={`${prayerCompletionRate}%`} note="Of the five today" />
      </div>

      <div className="grid gap-5 max-md:gap-3.5 lg:grid-cols-2">
        <section className="tendly-card p-5 flex flex-col gap-4 min-w-0" aria-label="Focus hours">
          <CardHead icon={Timer} tone="coral" title="Focus" subtitle="Hours a day" />
          <div className="h-[240px]">
            <ResponsiveContainer>
              <BarChart data={focusData} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="label" {...CHART_AXIS} minTickGap={16} />
                <YAxis {...CHART_AXIS} />
                <Tooltip {...CHART_TOOLTIP} formatter={(value) => [`${value} hours`, 'Focus']} />
                <Bar dataKey="hours" fill="var(--coral)" maxBarSize={24} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="tendly-card p-5 flex flex-col gap-4 min-w-0" aria-label="Tasks done">
          <CardHead icon={CheckSquare} tone="brand" title="Tasks" subtitle="Done each day" />
          <div className="h-[240px]">
            <ResponsiveContainer>
              <BarChart data={taskData} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="label" {...CHART_AXIS} minTickGap={16} />
                <YAxis {...CHART_AXIS} allowDecimals={false} />
                <Tooltip {...CHART_TOOLTIP} formatter={(value) => [value, 'Tasks done']} />
                <Bar dataKey="completed" fill="var(--brand)" maxBarSize={24} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="tendly-card p-5 flex flex-col gap-4 min-w-0" aria-label="Habits">
          <CardHead icon={Repeat} tone="green" title="Habits" subtitle="Share of your habits done each day" />
          <div className="h-[240px]">
            {habitData.length === 0 ? (
              <p className="text-[14px] text-muted-foreground">Add a habit to see this.</p>
            ) : (
              <ResponsiveContainer>
                <AreaChart data={habitData} margin={{ top: 8, right: 4, left: -14, bottom: 0 }}>
                  <defs>
                    <linearGradient id="habitAreaFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--green)" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="var(--green)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid {...GRID} />
                  <XAxis dataKey="label" {...CHART_AXIS} minTickGap={16} />
                  <YAxis {...CHART_AXIS} domain={[0, 100]} unit="%" />
                  <Tooltip {...CHART_TOOLTIP} formatter={(value) => [`${value}%`, 'Habits done']} />
                  <Area type="monotone" dataKey="percentage" stroke="var(--green)" strokeWidth={2} fill="url(#habitAreaFill)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="tendly-card p-5 flex flex-col gap-5 min-w-0" aria-label="What you focus on">
          <CardHead icon={ChartPie} tone="violet" title="What you focus on" subtitle={categoryData.length ? 'All focus sessions so far' : 'Finish a focus session to see this'} />
          {categoryData.length > 0 && <ShareDonut parts={categoryData} order={CATEGORIES} format={(value) => `${Number(value.toFixed(1))}h`} caption="of focus" />}
        </section>
      </div>

      <section className="tendly-card p-5 flex flex-col gap-4" aria-label="Active days">
        <CardHead icon={CalendarRange} tone="brand" title="Active days" subtitle="Focus sessions and finished tasks, one square a day" />
        <div className="grid grid-flow-col grid-rows-7 auto-cols-fr gap-1 max-md:gap-[3px] max-md:[&>*:nth-child(-n+182)]:hidden">
          {heatmapData.map((d) => (
            <span key={d.date} title={`${format(new Date(`${d.date}T00:00`), 'd MMMM')}: ${d.count}`} className="aspect-square rounded-[22%]" style={{ background: getHeatColor(d.count) }} />
          ))}
        </div>
        <div className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground" aria-hidden="true">
          Less
          {[0, 1, 2, 3, 4].map((level) => <span key={level} className="size-3 rounded-[3px]" style={{ background: `var(--color-heat-${level})` }} />)}
          More
        </div>
      </section>
    </div>
  );
}
