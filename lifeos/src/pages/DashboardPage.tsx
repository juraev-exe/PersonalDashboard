// ============================================
// LifeOS — Home page
// ============================================

import React, { useMemo, useState, useEffect, useCallback, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  format,
  subDays,
  startOfMonth,
  getDaysInMonth,
  getDay,
  parseISO,
} from 'date-fns';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  AudioLines, CalendarCheck, CalendarDays, ChartColumn, Check, CheckSquare, Cloud, CloudLightning, CloudRain, CloudSnow,
  Flame, FolderKanban, Frown, ListChecks, Meh, Moon, Music, NotebookPen, Play, Plus, RefreshCw, Smile, Square, Sun, Timer, Volume2,
} from 'lucide-react';
import DraggableWidgetGrid, {
  type WidgetItem,
  type WidgetSize,
} from '@/components/ui/draggable-widget-grid';
import {
  AnimatedNumber,
  PillTabs,
  type UndoToastState,
} from '@/components/ui/BotanicalPrimitives';
import { usePomodoroStore } from '../stores/pomodoroStore';
import { unsavedNote, useTaskStore } from '../stores/taskStore';
import { useHabitStore } from '../stores/habitStore';
import { useProjectStore } from '../stores/projectStore';
import { useCalendarStore } from '../stores/calendarStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useNotionReady } from '../stores/notionConnectionStore';
import { useAuthStore } from '../stores/authStore';
import { useJournalStore } from '../stores/journalStore';
import {
  TaskStatus,
  TaskPriority,
  ProjectStatus,
  TaskCategory,
} from '../types';
import { useSyncStore } from '../stores/syncStore';
import { SYNCED_EVENT } from '../stores/deviceSyncStore';
import { useWeatherStore } from '../stores/weatherStore';
import { syncConnectedServices } from '../hooks/useAutoSync';
import { useActivityStreak } from '../hooks/useActivityStreak';
import { saveCheckin, type MoodChoice } from '../services/checkins';
import { describeDue, sortByUrgency } from '../services/dailyBrief';
import { isAutoJournalText } from '../services/habitAutomation';
import { startFocusOnTask } from '../services/focusTask';
import { useToastStore } from '../stores/toastStore';
import { toLocalDateKey, isDueBy } from '../utils/activityDates';
import { mergeGoogleEvents } from '../utils/calendarEvents';
import { dayNames, useFirstDay } from '../utils/firstDay';
import { categoryTone, toneFor } from '../utils/tones';
import { getDailyQuote } from '../data/quotes';
import DailyBrief from '../components/DailyBrief';
import DaySaveNotice from '../components/day/DaySaveNotice';
import FoodCard from '../components/day/FoodCard';
import CardHead from '../components/ui/CardHead';
import Rolling from '../components/ui/Rolling';
import type { Tone } from '../components/layout/navConfig';
import DeveloperActivityPanels from '../components/DeveloperActivityPanels';
import { ASK_ID } from '../components/home/AskBar';
import DayTimeline from '../components/home/DayTimeline';
import FocusCard from '../components/home/FocusCard';
import SidePanel from '../components/home/SidePanel';
import HabitsCard from '../components/home/HabitsCard';
import HomeHero from '../components/home/HomeHero';
import PrayerCard from '../components/home/PrayerCard';
import PrayerPlan from '../components/home/PrayerPlan';
import YearWindows from '../components/home/YearWindows';
import StatCards from '../components/home/StatCards';
import TodayCard from '../components/home/TodayCard';
import UpkeepCard from '../components/home/UpkeepCard';

/* ------------------------------------------------------------------ *
 * Constants & Helpers
 * ------------------------------------------------------------------ */

type DashboardTab = 'overview' | 'plan' | 'customize';
type DayStatus = 'active' | 'partial' | 'missed' | 'today' | 'future';

export type DashboardWidgetKind =
  | 'performance'
  | 'focus-time'
  | 'tasks-progress'
  | 'calendar-event'
  | 'daily-habits'
  | 'ambient-audio'
  | 'scratchpad'
  | 'data-sync'
  | 'today-tasks'
  | 'active-projects'
  | 'weather'
  | 'mindset';

export interface DashboardWidget extends WidgetItem {
  kind: DashboardWidgetKind;
}

const DEFAULT_WIDGETS: DashboardWidget[] = [
  { id: 'performance', kind: 'performance', size: 'wide', label: 'Weekly Momentum' },
  { id: 'calendar-event', kind: 'calendar-event', size: 'sm', label: 'Coming Up' },
  { id: 'focus-time', kind: 'focus-time', size: 'sm', label: 'Focus Time' },
  { id: 'tasks-progress', kind: 'tasks-progress', size: 'sm', label: 'Task Execution' },
  { id: 'daily-habits', kind: 'daily-habits', size: 'sm', label: 'Daily Habits' },
  { id: 'ambient-audio', kind: 'ambient-audio', size: 'sm', label: 'Focus Soundscape' },
  { id: 'data-sync', kind: 'data-sync', size: 'sm', label: 'Integrations' },
  { id: 'scratchpad', kind: 'scratchpad', size: 'wide', label: 'Quick Scratchpad' },
  { id: 'today-tasks', kind: 'today-tasks', size: 'wide', label: "Today's Priorities" },
  { id: 'active-projects', kind: 'active-projects', size: 'wide', label: 'Active Projects' },
  { id: 'weather', kind: 'weather', size: 'sm', label: 'Local Weather' },
  { id: 'mindset', kind: 'mindset', size: 'sm', label: 'Daily Mindset' },
];

const STORAGE_KEY = 'lifeos_dashboard_widgets_v3';
const SCRATCHPAD_KEY = 'lifeos_dashboard_scratchpad_v1';

const MOODS: { id: MoodChoice; label: string; tone: Tone; Icon: typeof Smile }[] = [
  { id: 'great', label: 'Great', tone: 'green', Icon: Smile },
  { id: 'okay', label: 'Okay', tone: 'sun', Icon: Meh },
  { id: 'tough', label: 'Tough', tone: 'coral', Icon: Frown },
];

const SOUNDS: { id: 'rain' | 'noise'; label: string; tone: Tone; Icon: typeof Smile }[] = [
  { id: 'rain', label: 'Rain', tone: 'sky', Icon: CloudRain },
  { id: 'noise', label: 'Brown noise', tone: 'violet', Icon: AudioLines },
];

const DAY_LABELS: Record<DayStatus, string> = {
  active: 'active day',
  partial: 'some activity',
  missed: 'nothing logged',
  today: 'today, not checked in yet',
  future: 'to come',
};

/* ------------------------------------------------------------------ *
 * Web Audio Ambient Sound Synthesizer (Zero Dependencies)
 * ------------------------------------------------------------------ */

class AmbientSoundGenerator {
  private ctx: AudioContext | null = null;
  private noiseNode: AudioNode | null = null;
  private gainNode: GainNode | null = null;

  start(preset: 'rain' | 'noise' | 'waves') {
    this.stop();
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();

    const bufferSize = this.ctx.sampleRate * 4;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      if (preset === 'noise') {
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 3.5;
      } else {
        data[i] = (lastOut + 0.05 * white) / 1.05;
        lastOut = data[i];
        data[i] *= 2.5;
      }
    }

    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = buffer;
    noiseSource.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = preset === 'waves' ? 'bandpass' : 'lowpass';
    filter.frequency.value = preset === 'rain' ? 900 : preset === 'waves' ? 400 : 450;
    if (preset === 'waves') filter.Q.value = 1.2;

    this.gainNode = this.ctx.createGain();
    this.gainNode.gain.setValueAtTime(0.2, this.ctx.currentTime);

    noiseSource.connect(filter);
    filter.connect(this.gainNode);
    this.gainNode.connect(this.ctx.destination);

    noiseSource.start(0);
    this.noiseNode = noiseSource;
  }

  stop() {
    try {
      if (this.ctx && this.ctx.state !== 'closed') {
        this.ctx.close();
      }
    } catch {}
    this.ctx = null;
    this.noiseNode = null;
    this.gainNode = null;
  }
}

const ambientAudio = new AmbientSoundGenerator();

/** Focus hours of the last seven days, with the figure on every bar. */
function WeekBars({ days, goal }: { days: { dayLabel: string; dateStr: string; hours: number; doneTasks: number }[]; goal: number }) {
  const most = Math.max(goal, ...days.map((d) => d.hours), 1);
  return (
    <div className="week-bars" role="list" aria-label="Focus in the last 7 days">
      {days.map((d, i) => {
        const share = (d.hours / most) * 100;
        const done = `${d.doneTasks} ${d.doneTasks === 1 ? 'task' : 'tasks'} done`;
        return (
          <div key={d.dateStr} role="listitem" tabIndex={0} className={`week-bar${i === days.length - 1 ? ' is-today' : ''}`} aria-label={`${d.dayLabel}: ${d.hours} hours of focus, ${done}`}>
            <span>{d.dayLabel}</span>
            <span className="week-bar-track">
              {d.hours > 0 && <span className="week-bar-fill" style={{ height: `max(${share}%, 14px)` }} />}
              {d.hours > 0 && <span className="week-bar-value" style={share > 78 ? { top: `calc(${100 - share}% + 7px)`, color: '#fff' } : { bottom: `calc(max(${share}%, 14px) + 5px)` }}>{d.hours}h</span>}
            </span>
            <b>{Number(d.dateStr.slice(8))}</b>
            <span className="week-bar-tip" aria-hidden="true">{done}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Compact Widget Shell (Used in Customize Grid tab)
 * ------------------------------------------------------------------ */

function Shell({
  title,
  meta,
  children,
}: {
  title: string;
  meta?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex h-full flex-col justify-between p-4 sm:p-5 select-none bg-card text-card-foreground">
      <header className="flex items-center justify-between gap-2 mb-2.5">
        <span className="text-[13.5px] font-semibold text-foreground">{title}</span>
        {meta && <div className="shrink-0 text-[12px] text-muted-foreground">{meta}</div>}
      </header>
      <div className="flex min-h-0 flex-1 flex-col justify-between">{children}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ *
 * Home page
 * ------------------------------------------------------------------ */

export default function DashboardPage() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const { today, checkins, activeDays, current: streak, best: bestStreak } = useActivityStreak();
  // One clock for the page. A new Date() on every render would defeat every memo below.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, [today]);
  const dayOfMonth = now.getDate();
  const daysInMonth = getDaysInMonth(now);
  const daysLeft = Math.max(0, daysInMonth - dayOfMonth);

  // Stores
  const user = useAuthStore((s) => s.user);
  const isGuest = useAuthStore((s) => s.isGuest);
  const sessions = usePomodoroStore((s) => s.sessions);
  const tasks = useTaskStore((s) => s.tasks);
  const addTask = useTaskStore((s) => s.addTask);
  const updateTask = useTaskStore((s) => s.updateTask);
  const completeTask = useTaskStore((s) => s.completeTask);
  const habits = useHabitStore((s) => s.habits);
  const habitLogs = useHabitStore((s) => s.logs);
  const toggleHabitDay = useHabitStore((s) => s.toggleHabitDay);
  const getStreak = useHabitStore((s) => s.getStreak);
  const projects = useProjectStore((s) => s.projects);
  const calendarEvents = useCalendarStore((s) => s.events);
  const saveJournalEntry = useJournalStore((s) => s.saveEntry);
  const getJournalByDate = useJournalStore((s) => s.getEntryByDate);
  const deleteJournalEntry = useJournalStore((s) => s.deleteEntry);

  const notionReady = useNotionReady();
  const microsoftAccessToken = useSettingsStore((s) => s.microsoftAccessToken);
  const googleCalendarToken = useSettingsStore((s) => s.googleCalendarToken);
  const openIntegrationsModal = useSettingsStore((s) => s.openIntegrationsModal);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const panelHidden = useSettingsStore((s) => s.homePanelHidden ?? false);
  const notionTasksDatabaseId = useSettingsStore((s) => s.notionTasksDatabaseId);
  const spotifyPlaylistUrl = useSettingsStore((s) => s.spotifyPlaylistUrl);

  // UI State
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const setToast = useToastStore((s) => s.show);
  const [streakPop, setStreakPop] = useState(false);
  const [recentCompleted, setRecentCompleted] = useState<{ id: string; title: string; category: string; time: string }[]>([]);
  const [justCompletedDelta, setJustCompletedDelta] = useState<string | null>(null);

  const googleEvents = useCalendarStore((s) => s.googleEvents);

  // Customizable widget grid state (for Customize Grid tab)
  const [editable, setEditable] = useState(true);
  const [widgets, setWidgets] = useState<DashboardWidget[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_WIDGETS;
  });

  const handleWidgetsChange = useCallback((next: WidgetItem[]) => {
    const updated = next as DashboardWidget[];
    setWidgets(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {}
  }, []);

  const resetLayout = useCallback(() => {
    setWidgets(DEFAULT_WIDGETS);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_WIDGETS));
    } catch {}
  }, []);

  // Quick Scratchpad
  const [scratchpadText, setScratchpadText] = useState(() => localStorage.getItem(SCRATCHPAD_KEY) || '');
  useEffect(() => {
    const read = () => setScratchpadText(localStorage.getItem(SCRATCHPAD_KEY) || '');
    window.addEventListener(SYNCED_EVENT, read);
    return () => window.removeEventListener(SYNCED_EVENT, read);
  }, []);
  const handleScratchpadChange = (text: string) => {
    setScratchpadText(text);
    localStorage.setItem(SCRATCHPAD_KEY, text);
  };
  const handleConvertToTask = async () => {
    const trimmed = scratchpadText.trim();
    if (!trimmed) return;
    const firstLine = trimmed.split('\n')[0].substring(0, 80);
    const { id } = await addTask({
      title: firstLine,
      description: trimmed,
      priority: TaskPriority.MEDIUM,
      category: TaskCategory.PERSONAL,
      status: TaskStatus.TODO,
      recurring: false,
      dueDate: today,
    });
    setScratchpadText('');
    localStorage.removeItem(SCRATCHPAD_KEY);
    const note = unsavedNote(id);
    setToast({
      id: `scratch-${Date.now()}`,
      message: `Added "${firstLine}" to Today's priorities.${note}`,
      warning: !!note,
    });
  };

  // Ambient Audio
  const [activeSound, setActiveSound] = useState<'rain' | 'noise' | 'waves' | null>(null);
  const toggleSound = (sound: 'rain' | 'noise' | 'waves') => {
    if (activeSound === sound) {
      ambientAudio.stop();
      setActiveSound(null);
    } else {
      ambientAudio.start(sound);
      setActiveSound(sound);
    }
  };
  useEffect(() => () => ambientAudio.stop(), []);

  // Sync state
  const isSyncing = useSyncStore((s) => s.isSyncing);
  const handleQuickSync = async () => {
    if (!(notionReady && notionTasksDatabaseId) && !microsoftAccessToken && !googleCalendarToken) {
      openIntegrationsModal();
      return;
    }
    const ran = await syncConnectedServices();
    const problems = Object.entries(useSyncStore.getState().errors);
    setToast({
      id: `sync-${Date.now()}`,
      message: !ran
        ? 'Could not sync right now. Check your connection.'
        : problems.length > 0
          ? problems.map(([source, message]) => `${source}: ${message}`).join(' ')
          : 'Everything is synced.',
    });
  };

  const weather = useWeatherStore((s) => s.weather);
  const placeName = (useSettingsStore((s) => s.location)?.name ?? '').split(',')[0];
  const weeklyGoalHours = useSettingsStore((s) => s.weeklyFocusGoalHours) ?? 14;
  const dailyQuote = getDailyQuote(today);

  /* ------------------------------------------------------------------ *
   * Derived Real Metrics from LifeOS Stores
   * ------------------------------------------------------------------ */

  const firstName = useMemo(() => {
    if (isGuest || !user?.name) return undefined;
    return user.name.trim().split(/\s+/)[0];
  }, [isGuest, user]);

  const todayMood = checkins[today] || null;

  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);
  const habitsCompletedToday = useMemo(
    () =>
      activeHabits.filter((h) =>
        habitLogs.some((l) => l.habitId === h.id && l.date === today && l.completed)
      ).length,
    [activeHabits, habitLogs, today]
  );

  const todaySessions = useMemo(() => sessions.filter((s) => s.date === today), [sessions, today]);
  const focusMinutesToday = useMemo(
    () => todaySessions.reduce((acc, s) => acc + s.duration, 0),
    [todaySessions]
  );
  const focusHoursToday = parseFloat((focusMinutesToday / 60).toFixed(1));

  const pendingTasks = useMemo(
    () => sortByUrgency(tasks.filter((t) => t.status !== TaskStatus.COMPLETED), today),
    [tasks, today]
  );
  // Share of today's work that is done: finished today, against finished plus still due.
  const tasksCompletionRate = useMemo(() => {
    const done = tasks.filter(
      (t) => t.status === TaskStatus.COMPLETED && toLocalDateKey(t.completedAt) === today
    ).length;
    const stillDue = pendingTasks.filter((t) => isDueBy(t.dueDate, today)).length;
    return done + stillDue > 0 ? Math.round((done / (done + stillDue)) * 100) : 0;
  }, [tasks, pendingTasks, today]);

  const activeProjects = useMemo(
    () => projects.filter((p) => p.status === ProjectStatus.ACTIVE),
    [projects]
  );

  // Build 30/31-day monthly progress grid from real habit logs, focus sessions, and check-ins
  const firstDay = useFirstDay();
  const monthCalendar = useMemo(() => {
    const first = startOfMonth(now);
    const leadingBlanks = (getDay(first) - firstDay + 7) % 7;

    const habitDates = new Map<string, number>();
    for (const log of habitLogs) {
      if (log.completed) {
        habitDates.set(log.date, (habitDates.get(log.date) || 0) + 1);
      }
    }
    const sessionDates = new Set(sessions.map((s) => s.date));

    const cells: {
      day: number;
      dateStr: string;
      status: DayStatus;
    }[] = [];

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = format(new Date(now.getFullYear(), now.getMonth(), d), 'yyyy-MM-dd');
      const done = habitDates.get(dateStr) || 0;
      const isFull =
        Boolean(checkins[dateStr]) ||
        sessionDates.has(dateStr) ||
        (activeHabits.length > 0 && done >= Math.ceil(activeHabits.length * 0.6));

      let status: DayStatus;
      if (d > dayOfMonth) status = 'future';
      else if (isFull) status = 'active';
      else if (d === dayOfMonth) status = 'today';
      else status = activeDays.has(dateStr) ? 'partial' : 'missed';
      cells.push({ day: d, dateStr, status });
    }

    const cleanCount = cells.filter((c) => c.status === 'active').length;
    return { leadingBlanks, cells, cleanCount };
  }, [now, firstDay, daysInMonth, dayOfMonth, habitLogs, sessions, checkins, activeDays, activeHabits.length]);

  const isOverdue = (dueDate?: string) => Boolean(dueDate && dueDate < today);
  const monthPct = Math.round((dayOfMonth / daysInMonth) * 100);

  // 7-day cumulative focus momentum for the area chart
  const weekHistory = useMemo(() => {
    const list: { dayLabel: string; dateStr: string; hours: number; doneTasks: number; cumulative: number }[] = [];
    let running = 0;
    for (let i = 6; i >= 0; i--) {
      const d = subDays(now, i);
      const dateStr = format(d, 'yyyy-MM-dd');
      const mins = sessions.filter((s) => s.date === dateStr).reduce((acc, s) => acc + s.duration, 0);
      const hours = parseFloat((mins / 60).toFixed(1));
      running = parseFloat((running + hours).toFixed(1));
      const doneTasks = tasks.filter(
        (t) => t.status === TaskStatus.COMPLETED && toLocalDateKey(t.completedAt) === dateStr
      ).length;
      list.push({
        dayLabel: i === 0 ? 'Today' : format(d, 'EEE'),
        dateStr,
        hours,
        doneTasks,
        cumulative: running,
      });
    }
    return list;
  }, [sessions, tasks, now]);

  const weekFocusTotal = weekHistory[weekHistory.length - 1]?.cumulative ?? 0;
  const weekTasksDone = weekHistory.reduce((s, d) => s + d.doneTasks, 0);
  const projectedMonthHours = Math.round((weekFocusTotal / 7) * daysInMonth * 10) / 10;

  // Coming up events & dated tasks
  const upcomingSchedule = useMemo(() => {
    // Timed events in clock order, then everything without a time.
    const sortTime = (label: string) => (/^\d/.test(label) ? label : '~');
    const currentTime = format(now, 'HH:mm');
    const combinedEvents = mergeGoogleEvents(calendarEvents, googleEvents)
      .filter((e) => e.date > today || (e.date === today && (!e.startTime || e.startTime >= currentTime)))
      .map((e) => ({
        id: e.id,
        title: e.title,
        subtitle: e.description || (e.id.startsWith('google-') ? 'Google Calendar' : 'Calendar event'),
        date: e.date,
        rightLabel: e.startTime || 'All day',
        path: '/calendar',
        tone: toneFor(e.title),
      }));

    const datedTasks = pendingTasks
      .filter((t) => t.dueDate && t.dueDate >= today)
      .map((t) => ({
        id: `task-${t.id}`,
        title: t.title,
        subtitle: `${t.category}, ${t.priority} priority`,
        tone: categoryTone(t.category),
        date: t.dueDate!,
        rightLabel: toLocalDateKey(t.dueDate) === today ? 'Today' : format(parseISO(t.dueDate!), 'EEE'),
        path: '/tasks',
      }));

    return [...combinedEvents, ...datedTasks]
      .sort((a, b) => a.date.localeCompare(b.date) || sortTime(a.rightLabel).localeCompare(sortTime(b.rightLabel)))
      .slice(0, 4);
  }, [calendarEvents, googleEvents, pendingTasks, today, now]);

  // Weekly 7-day habit strip for bottom of Daily Check-In card
  const last7DaysStrip = useMemo(() => {
    const out = [];
    for (let i = 6; i >= 0; i--) {
      const d = subDays(now, i);
      const dateStr = format(d, 'yyyy-MM-dd');
      const done = activeDays.has(dateStr);
      out.push({
        label: format(d, 'EEEEE'),
        dateStr,
        done,
        isToday: i === 0,
      });
    }
    return out;
  }, [now, activeDays]);

  /* ------------------------------------------------------------------ *
   * Interactive Handlers (with Undo Toast & Micro-feedback)
   * ------------------------------------------------------------------ */

  const handleDailyCheckin = async (mood: MoodChoice) => {
    const previousMood = checkins[today] ?? null;
    if (previousMood === mood) return;
    saveCheckin(today, mood);

    if (!previousMood) {
      setStreakPop(true);
      setTimeout(() => setStreakPop(false), 1400);
    }

    // The mood also goes on today's journal entry, creating one when there is none.
    const before = getJournalByDate(today);
    try {
      await saveJournalEntry(
        today,
        before?.content && !isAutoJournalText(before.content)
          ? before.content
          : `Daily check-in: feeling ${mood}.`,
        mood,
        before?.tags || ['check-in']
      );
    } catch (err) {
      console.warn('Could not add the mood to the journal:', err);
    }

    setToast({
      id: `checkin-${Date.now()}`,
      message: `Checked in: ${mood}.`,
      onUndo: async () => {
        saveCheckin(today, previousMood);
        const after = getJournalByDate(today);
        if (!after) return;
        if (before) await saveJournalEntry(today, before.content, before.mood, before.tags);
        else await deleteJournalEntry(after.id);
      },
    });
  };

  /** Bring the mood choices into view instead of picking one for the user. */
  const goToCheckin = () => {
    setActiveTab('overview');
    // The overview may still be animating in.
    setTimeout(() => {
      const card = document.getElementById('daily-checkin');
      card?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      card?.querySelector<HTMLButtonElement>('[data-mood]')?.focus({ preventScroll: true });
    }, 300);
  };

  const handleCompleteTaskWithUndo = async (taskId: string, title: string, category: string) => {
    try {
      await completeTask(taskId);
      setRecentCompleted((prev) => [
        { id: taskId, title, category, time: format(new Date(), 'HH:mm') },
        ...prev.filter((item) => item.id !== taskId),
      ].slice(0, 6));
      setJustCompletedDelta('+1 done');
      setTimeout(() => setJustCompletedDelta(null), 1300);

      setToast({
        id: `done-${taskId}-${Date.now()}`,
        message: `Completed "${title}".`,
        onUndo: async () => {
          await updateTask(taskId, { status: TaskStatus.TODO, completedAt: undefined });
          setRecentCompleted((prev) => prev.filter((item) => item.id !== taskId));
        },
      });
    } catch (err) {
      console.error('Failed to complete task:', err);
    }
  };

  /* ------------------------------------------------------------------ *
   * Customize Grid Widget Renderer (Preserves Drag-and-Drop Mode)
   * ------------------------------------------------------------------ */

  const renderGridWidget = (item: DashboardWidget, _size: WidgetSize) => {
    switch (item.kind) {
      case 'performance':
        return (
          <Shell title="Weekly momentum" meta={<span className="tabular-nums">{weekFocusTotal}h total</span>}>
            <div className="flex items-baseline justify-between mb-2">
              <div className="figure text-[29px] text-foreground">
                <Rolling text={String(weekFocusTotal)} /> <span className="font-sans text-[13px] font-normal tracking-normal text-muted-foreground">hrs</span>
              </div>
              <span className="text-[12px] text-muted-foreground tabular-nums">{weekTasksDone} tasks done</span>
            </div>
            <div className="mt-auto flex h-16 items-end gap-2 pt-2">
              {weekHistory.map((d) => {
                const maxH = Math.max(...weekHistory.map((w) => w.hours), 3);
                const heightPct = d.hours > 0 ? Math.max(14, Math.round((d.hours / maxH) * 100)) : 4;
                return (
                  <div key={d.dateStr} className="flex flex-1 flex-col items-center gap-1.5 h-full justify-end">
                    <div
                      className="w-full rounded-full transition-colors duration-300"
                      style={{
                        height: `${heightPct}%`,
                        background: d.hours > 0 ? 'var(--brand-tile)' : 'var(--track)',
                      }}
                    />
                    <span className="text-[10.5px] text-muted-foreground">{d.dayLabel}</span>
                  </div>
                );
              })}
            </div>
          </Shell>
        );
      case 'focus-time':
        return (
          <Shell title="Focus session" meta={<span className="tabular-nums">{todaySessions.length} logged</span>}>
            <div className="figure text-[29px] text-foreground">
              <Rolling text={String(focusHoursToday)} /> <span className="font-sans text-[13px] font-normal tracking-normal text-muted-foreground">hrs today</span>
            </div>
            <div className="mt-auto space-y-2">
              <div className="progress-bar">
                <div
                  className="progress-bar-fill"
                  style={{ width: `${Math.min(100, Math.round((focusMinutesToday / ((weeklyGoalHours * 60) / 7)) * 100))}%` }}
                />
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  navigate('/focus');
                }}
                className="btn btn-secondary btn-sm w-full"
              >
                <Timer size={13} />
                Open Focus
              </button>
            </div>
          </Shell>
        );
      case 'tasks-progress':
        return (
          <Shell title="Tasks" meta={<span className="tabular-nums">{tasksCompletionRate}%</span>}>
            <div className="figure text-[29px] text-foreground">
              <Rolling text={String(pendingTasks.length)} /> <span className="font-sans text-[13px] font-normal tracking-normal text-muted-foreground">open</span>
            </div>
            <div className="mt-auto space-y-2">
              <div className="progress-bar">
                <div className="progress-bar-fill" style={{ width: `${tasksCompletionRate}%` }} />
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  navigate('/tasks');
                }}
                className="btn btn-secondary btn-sm w-full"
              >
                <CheckSquare size={13} />
                Open Tasks
              </button>
            </div>
          </Shell>
        );
      case 'daily-habits':
        return (
          <Shell
            title="Daily habits"
            meta={
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Flame size={12} /> {streak}d
              </span>
            }
          >
            <div className="figure text-[29px] text-foreground">
              <Rolling text={`${habitsCompletedToday}/${activeHabits.length}`} />
            </div>
            <div className="mt-auto space-y-1">
              {activeHabits.slice(0, 3).map((h) => {
                const isDone = habitLogs.some((l) => l.habitId === h.id && l.date === today && l.completed);
                return (
                  <div
                    key={h.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleHabitDay(h.id, today);
                    }}
                    className="flex items-center justify-between gap-2 py-1 px-1.5 rounded-lg hover:bg-[var(--color-bg-hover)] cursor-pointer text-[12.5px]"
                  >
                    <span className={isDone ? 'line-through text-muted-foreground truncate' : 'truncate'}>
                      {h.name}
                    </span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">{getStreak(h.id)}d</span>
                  </div>
                );
              })}
            </div>
          </Shell>
        );
      case 'calendar-event':
        return (
          <Shell title="Coming up">
            {upcomingSchedule[0] ? (
              <div className="my-auto">
                <div className="text-[11px] text-muted-foreground mb-1">{format(parseISO(upcomingSchedule[0].date), 'd MMMM')}</div>
                <div className="text-[14px] font-semibold text-foreground">{upcomingSchedule[0].title}</div>
                <div className="text-[12px] text-muted-foreground mt-1">{upcomingSchedule[0].rightLabel}</div>
              </div>
            ) : (
              <div className="my-auto text-[12.5px] text-muted-foreground">Nothing coming up.</div>
            )}
          </Shell>
        );
      case 'ambient-audio':
        return (
          <Shell title="Focus soundscape" meta={activeSound ? 'Playing' : 'Off'}>
            <div className="space-y-1.5 my-auto">
              {(['rain', 'noise'] as const).map((preset) => (
                <button
                  key={preset}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSound(preset);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[12px] border cursor-pointer transition-colors ${
                    activeSound === preset
                      ? 'bg-[var(--color-accent-soft)] border-primary/30 text-foreground font-medium'
                      : 'bg-muted/60 border-border text-foreground hover:bg-muted'
                  }`}
                >
                  <span>{preset === 'rain' ? 'Rain' : 'Brown noise'}</span>
                  {activeSound === preset ? <Square size={11} /> : <Play size={11} />}
                </button>
              ))}
            </div>
          </Shell>
        );
      case 'scratchpad':
        return (
          <Shell title="Quick scratchpad" meta={<span className="tabular-nums">{scratchpadText.length} chars</span>}>
            <textarea
              value={scratchpadText}
              onChange={(e) => handleScratchpadChange(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              placeholder="Write something down"
              className="w-full flex-1 resize-none bg-transparent text-[13px] leading-relaxed text-foreground placeholder:text-muted-foreground border-0 outline-none"
              rows={3}
            />
          </Shell>
        );
      case 'data-sync': {
        const connected = [
          notionReady && notionTasksDatabaseId && 'Notion',
          microsoftAccessToken && 'Microsoft To Do',
          googleCalendarToken && 'Google Calendar',
        ].filter(Boolean);
        return (
          <Shell title="Sync" meta={`${connected.length} connected`}>
            <div className="text-[13px] text-muted-foreground my-auto">
              {connected.length > 0 ? connected.join(', ') : 'Connect Notion, Microsoft To Do or Google Calendar.'}
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleQuickSync();
              }}
              className="btn btn-secondary btn-sm w-full mt-2"
            >
              <RefreshCw size={12} className={isSyncing ? 'animate-spin' : ''} />
              {isSyncing ? 'Syncing' : 'Sync now'}
            </button>
          </Shell>
        );
      }
      case 'today-tasks':
        return (
          <Shell title="Today's priorities" meta={`${pendingTasks.length} open`}>
            <div className="space-y-1.5 overflow-y-auto">
              {pendingTasks.slice(0, 3).map((t) => (
                <div
                  key={t.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCompleteTaskWithUndo(t.id, t.title, t.category);
                  }}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-muted/50 hover:bg-muted cursor-pointer text-[12.5px]"
                >
                  <span className="truncate font-medium">{t.title}</span>
                  <span className="text-[11px] text-muted-foreground capitalize">{t.priority}</span>
                </div>
              ))}
            </div>
          </Shell>
        );
      case 'active-projects':
        return (
          <Shell title="Active projects" meta={`${activeProjects.length}`}>
            <div className="space-y-2 my-auto">
              {activeProjects.slice(0, 2).map((p) => (
                <div key={p.id}>
                  <div className="flex justify-between text-[12px] mb-1">
                    <span className="truncate font-medium">{p.title}</span>
                    <span className="tabular-nums text-muted-foreground">{p.progress || 0}%</span>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-bar-fill" style={{ width: `${p.progress || 0}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </Shell>
        );
      case 'weather':
        return (
          <Shell title="Local weather" meta={placeName}>
            <div className="figure text-[29px] my-auto">
              {weather ? `${weather.temp}°C` : '--'}
            </div>
            <div className="text-[12px] text-muted-foreground">{weather ? `${weather.text}, ${weather.low}° to ${weather.high}°` : 'No reading yet'}</div>
          </Shell>
        );
      case 'mindset':
        return (
          <Shell title="Daily mindset">
            <p className="text-[12.5px] leading-relaxed text-foreground line-clamp-3 my-auto">
              "{dailyQuote.text}"
            </p>
            <div className="text-[11px] text-muted-foreground text-right">by {dailyQuote.author}</div>
          </Shell>
        );
    }
  };

  const code = weather?.code ?? 0;
  const WeatherIcon =
    code <= 1
      ? weather?.isDay === false
        ? Moon
        : Sun
      : code >= 95
        ? CloudLightning
        : (code >= 71 && code <= 77) || code === 85 || code === 86
          ? CloudSnow
          : code >= 51
            ? CloudRain
            : Cloud;

  const inARow = `${streak} ${streak === 1 ? 'day' : 'days'} in a row`;
  const tabMotion = {
    initial: reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(8px)' },
    animate: reduceMotion ? { opacity: 1 } : { opacity: 1, transform: 'translateY(0px)' },
    exit: reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(-4px)' },
    transition: { duration: 0.22, ease: [0.23, 1, 0.32, 1] as [number, number, number, number] },
  };

  return (
    <div className="home">
      <div className={`home-grid${panelHidden ? '' : ' has-panel'}`}>
        <div className="home-main">
          <HomeHero accountName={firstName} onShowPanel={panelHidden ? () => updateSettings({ homePanelHidden: false }) : undefined} />

          <div className="home-bar">
            <PillTabs<DashboardTab>
              activeId={activeTab}
              onChange={setActiveTab}
              tabs={[
                { id: 'overview', label: 'Overview' },
                { id: 'plan', label: 'Tasks and tools', count: pendingTasks.length },
                { id: 'customize', label: 'Widgets' },
              ]}
            />
            {activeTab === 'customize' ? (
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setEditable((v) => !v)} className="btn btn-secondary btn-sm">{editable ? 'Lock the layout' : 'Move the tiles'}</button>
                <button type="button" onClick={resetLayout} className="btn btn-ghost btn-sm"><RefreshCw size={13} /> Reset</button>
              </div>
            ) : (
              !todayMood && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={goToCheckin}><Smile size={15} /> Check in</button>
              )
            )}
          </div>

          <AnimatePresence mode="wait">
            {activeTab === 'overview' && (
              <motion.div key="tab-overview" {...tabMotion} className="flex flex-col gap-5 max-md:gap-3.5">
                <div className="prayer-pair">
                  <PrayerCard />
                  <PrayerPlan />
                </div>
                <StatCards />
                <DaySaveNotice />
                <DayTimeline />

                <div className="home-pair">
                  <section id="daily-checkin" className="tendly-card p-5 flex flex-col gap-4 min-w-0" aria-label="How are you today?">
                    <CardHead icon={Smile} tone="pink" title="How are you today?" subtitle={streak ? inARow : 'One press a day keeps the row going'}>
                      <div className="relative" data-tone="sun">
                        <AnimatePresence>
                          {streakPop && (
                            <motion.span
                              initial={{ opacity: 0, transform: 'translateY(6px) scale(0.9)' }}
                              animate={{ opacity: 1, transform: 'translateY(-18px) scale(1)' }}
                              exit={{ opacity: 0, transform: 'translateY(-28px) scale(0.95)' }}
                              transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
                              className="absolute -top-2 right-0 text-[12px] font-bold whitespace-nowrap pointer-events-none"
                              style={{ color: 'var(--green-ink)' }}
                            >
                              +1 day
                            </motion.span>
                          )}
                        </AnimatePresence>
                        <span className="tone-pill tabular-nums" title={`Best: ${bestStreak}`}><Flame size={14} /> <AnimatedNumber value={streak} /></span>
                      </div>
                    </CardHead>
                    <div className="grid grid-cols-3 gap-2.5">
                      {MOODS.map(({ id, label, tone, Icon }) => (
                        <button key={id} type="button" data-mood={id} data-tone={tone} aria-pressed={todayMood === id} onClick={() => void handleDailyCheckin(id)} className="mood">
                          <Icon size={30} strokeWidth={1.6} />
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="week-dots mt-auto">
                      {last7DaysStrip.map((d) => (
                        <div key={d.dateStr} title={d.done ? 'Something was logged' : 'Nothing logged'}>
                          {d.label}
                          <i className={`${d.done ? 'is-on' : ''}${d.isToday ? ' is-today' : ''}`}>{d.done && <Check size={13} strokeWidth={3} />}</i>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="tendly-card p-5 flex flex-col gap-4 min-w-0" aria-label="Last 7 days">
                    <CardHead icon={ChartColumn} tone="brand" title="Last 7 days" subtitle={`${weekFocusTotal}h of focus, your goal is ${weeklyGoalHours}h`} />
                    <WeekBars days={weekHistory} goal={weeklyGoalHours / 7} />
                  </section>
                </div>

                <YearWindows activeDays={activeDays} today={today} />

                <div className="home-pair">
                  <TodayCard />
                  <FocusCard />
                </div>
                <div className="home-pair">
                  <HabitsCard />
                  <UpkeepCard />
                </div>

                <div className="home-pair">
                  <DailyBrief today={today} focusMinutesToday={focusMinutesToday} focusMinutesWeek={weekFocusTotal * 60} onToast={setToast} />
                  <section className="tendly-card p-5 flex flex-col gap-3 min-w-0" aria-label="Coming up">
                    <CardHead icon={CalendarDays} tone="coral" title="Coming up" subtitle={upcomingSchedule.length ? 'Events and deadlines' : 'No events or deadlines ahead'}>
                      <button type="button" onClick={() => navigate('/calendar')} className="btn btn-secondary btn-sm">Calendar</button>
                    </CardHead>
                    <div className="flex flex-col">
                      {upcomingSchedule.map((ev) => {
                        const date = parseISO(ev.date);
                        return (
                          <button key={ev.id} type="button" onClick={() => navigate(ev.path)} className="list-row text-left cursor-pointer" data-tone={ev.tone}>
                            <span className="tone-icon flex-col leading-none" style={{ width: 44, height: 44, borderRadius: 13 }}>
                              <span className="text-[15px] font-semibold tabular-nums">{format(date, 'd')}</span>
                              <span className="text-[11px] mt-0.5">{format(date, 'MMM')}</span>
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[14px] font-medium text-foreground truncate">{ev.title}</span>
                              <span className="block text-[12.5px] text-muted-foreground truncate">{ev.subtitle}</span>
                            </span>
                            <span className="text-[13px] font-medium text-foreground tabular-nums shrink-0">{ev.rightLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                </div>

                <div className="home-pair">
                  <section className="tendly-card p-5 flex flex-col gap-4 min-w-0" aria-label="This month">
                    <CardHead icon={CalendarCheck} tone="brand" title={format(now, 'MMMM')} subtitle={`${monthCalendar.cleanCount} active ${monthCalendar.cleanCount === 1 ? 'day' : 'days'}, ${daysLeft} still to come`} />
                    <div className="grid grid-cols-7 gap-x-1 gap-y-1.5 text-center">
                      {dayNames(firstDay).map((d) => <span key={d} className="text-[12px] text-muted-foreground pb-1">{d}</span>)}
                      {Array.from({ length: monthCalendar.leadingBlanks }, (_, i) => <span key={`blank-${i}`} />)}
                      {monthCalendar.cells.map((cell) => {
                        const title = `${format(parseISO(cell.dateStr), 'd MMMM')}: ${DAY_LABELS[cell.status]}`;
                        return cell.status === 'today' ? (
                          <button key={cell.dateStr} type="button" onClick={goToCheckin} title="Check in today" aria-label="Check in today" className="month-day is-today">{cell.day}</button>
                        ) : (
                          <span key={cell.dateStr} title={title} className={`month-day is-${cell.status}`}>{cell.day}</span>
                        );
                      })}
                    </div>
                    <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-muted-foreground">
                      <span className="inline-flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: 'var(--primary)' }} /> Active day</span>
                      <span className="inline-flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: 'var(--brand-soft)', boxShadow: 'inset 0 0 0 1px var(--brand-ink)' }} /> Some activity</span>
                      <span>Best row: {bestStreak} {bestStreak === 1 ? 'day' : 'days'}</span>
                    </div>
                  </section>
                  <FoodCard
                    date={today}
                    compact
                    action={<button type="button" onClick={() => navigate('/day')} className="btn btn-secondary btn-sm"><Plus size={13} /> Log food</button>}
                  />
                </div>

                <DeveloperActivityPanels />
              </motion.div>
            )}

            {activeTab === 'plan' && (
              <motion.div key="tab-plan" {...tabMotion} className="flex flex-col gap-5 max-md:gap-3.5">
                <CardHead
                  icon={ListChecks}
                  tone="green"
                  title="Next up"
                  subtitle={`${pendingTasks.length} open, ${weekTasksDone} finished in the last 7 days, ${focusHoursToday}h of focus today`}
                >
                  <AnimatePresence>
                    {justCompletedDelta && (
                      <motion.span
                        initial={{ opacity: 0, transform: 'translateY(6px)' }}
                        animate={{ opacity: 1, transform: 'translateY(0px)' }}
                        exit={{ opacity: 0, transform: 'translateY(-8px)' }}
                        className="text-[13px] font-semibold"
                        style={{ color: 'var(--green-ink)' }}
                      >
                        {justCompletedDelta}
                      </motion.span>
                    )}
                  </AnimatePresence>
                  <button type="button" onClick={() => document.getElementById(ASK_ID)?.focus()} className="btn btn-primary btn-sm"><Plus size={14} /> Add a task</button>
                </CardHead>

                {pendingTasks.length === 0 ? (
                  <div className="tendly-card p-10 text-center">
                    <p className="card-title">Nothing is open</p>
                    <p className="card-sub">Add a task, or start a focus session without one.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <AnimatePresence mode="popLayout">
                      {pendingTasks.slice(0, 6).map((t) => (
                        <motion.article
                          key={t.id}
                          layout
                          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'scale(0.96)' }}
                          animate={reduceMotion ? { opacity: 1 } : { opacity: 1, transform: 'scale(1)' }}
                          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'scale(0.94) translateY(-8px)' }}
                          transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
                          className="tendly-card p-4 flex flex-col gap-3 min-w-0"
                          data-tone={categoryTone(t.category)}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="tone-pill">{t.category}</span>
                            <span className="text-[12.5px] text-muted-foreground capitalize">{t.priority}</span>
                          </div>
                          <h3 className="text-[15px] font-semibold leading-snug text-foreground line-clamp-2" title={t.title}>{t.title}</h3>
                          {t.description && <p className="text-[13px] leading-relaxed text-muted-foreground line-clamp-2">{t.description}</p>}
                          <p className="text-[12.5px]" style={{ color: isOverdue(t.dueDate) ? 'var(--coral-ink)' : 'var(--ink-3)' }}>{describeDue(t.dueDate, today)}</p>
                          <div className="grid grid-cols-2 gap-2 mt-auto">
                            <button type="button" onClick={() => void handleCompleteTaskWithUndo(t.id, t.title, t.category)} className="btn btn-primary btn-sm w-full"><Check size={14} /> Complete</button>
                            <button type="button" onClick={() => { startFocusOnTask(t); navigate('/focus'); }} className="btn btn-secondary btn-sm w-full"><Timer size={14} /> Focus</button>
                          </div>
                        </motion.article>
                      ))}
                    </AnimatePresence>
                  </div>
                )}

                {recentCompleted.length > 0 && (
                  <section className="tendly-card p-5 flex flex-col gap-3">
                    <CardHead icon={Check} tone="green" title="Just finished" />
                    <div className="flex flex-col">
                      {recentCompleted.map((item) => (
                        <div key={item.id} className="list-row" data-tone={categoryTone(item.category)}>
                          <span className="tone-dot" />
                          <span className="min-w-0 flex-1 text-[14px] font-medium text-foreground truncate">{item.title}</span>
                          <span className="text-[13px] text-muted-foreground tabular-nums">{item.time}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <div className="home-pair">
                  <section className="tendly-card p-5 flex flex-col gap-4 min-w-0">
                    <CardHead icon={FolderKanban} tone="violet" title="Projects" subtitle={activeProjects.length ? `${activeProjects.length} active` : 'Nothing active right now'}>
                      <button type="button" onClick={() => navigate('/projects')} className="btn btn-secondary btn-sm">All projects</button>
                    </CardHead>
                    <div className="flex flex-col gap-3.5">
                      {activeProjects.slice(0, 3).map((p) => (
                        <div key={p.id} data-tone={toneFor(p.title)}>
                          <div className="flex justify-between gap-3 text-[13.5px] mb-1.5">
                            <span className="truncate font-medium text-foreground">{p.title}</span>
                            <span className="tabular-nums text-muted-foreground">{p.progress || 0}%</span>
                          </div>
                          <div className="progress-bar"><div className="progress-bar-fill" style={{ width: `${p.progress || 0}%` }} /></div>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="tendly-card p-5 flex flex-col gap-4 min-w-0">
                    <CardHead icon={Volume2} tone="sky" title="Background sound" subtitle={activeSound ? 'Playing' : 'For working without distraction'}>
                      {spotifyPlaylistUrl && (
                        <a href={spotifyPlaylistUrl} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm"><Music size={13} /> Playlist</a>
                      )}
                    </CardHead>
                    <div className="grid grid-cols-2 gap-2.5">
                      {SOUNDS.map(({ id, label, tone, Icon }) => (
                        <button key={id} type="button" data-tone={tone} aria-pressed={activeSound === id} onClick={() => toggleSound(id)} className="mood">
                          <Icon size={24} />
                          {activeSound === id ? `Stop ${label.toLowerCase()}` : label}
                        </button>
                      ))}
                    </div>
                  </section>

                  <section className="tendly-card p-5 flex flex-col gap-4 min-w-0">
                    <CardHead icon={NotebookPen} tone="sun" title="Scratchpad" subtitle="Saved as you type">
                      <button type="button" onClick={() => void handleConvertToTask()} disabled={!scratchpadText.trim()} className="btn btn-secondary btn-sm"><Plus size={13} /> Make it a task</button>
                    </CardHead>
                    <textarea value={scratchpadText} onChange={(e) => handleScratchpadChange(e.target.value)} placeholder="Write something down" aria-label="Scratchpad" rows={4} className="input flex-1 resize-none" />
                  </section>

                  <section className="tendly-card p-5 flex flex-col gap-4 min-w-0">
                    <CardHead icon={WeatherIcon} tone="sky" title={weather ? `${weather.temp}°, ${weather.text.toLowerCase()}` : 'Weather'} subtitle={weather ? `${placeName}, ${weather.low}° to ${weather.high}° today` : 'No reading yet'} />
                    <blockquote className="tendly-subtile p-4 mt-auto">
                      <p className="font-title text-[17px] leading-snug text-foreground">{dailyQuote.text}</p>
                      <footer className="text-[13px] text-muted-foreground mt-2">{dailyQuote.author}</footer>
                    </blockquote>
                  </section>
                </div>
              </motion.div>
            )}

            {activeTab === 'customize' && (
              <motion.div key="tab-customize" {...tabMotion} className="flex flex-col gap-4">
                <p className="text-[13.5px] text-muted-foreground">{editable ? 'Drag a tile to move it. The layout saves by itself.' : 'The layout is locked.'}</p>
                <DraggableWidgetGrid
                  items={widgets}
                  editable={editable}
                  onChange={handleWidgetsChange}
                  renderItem={(item, size) => renderGridWidget(item as DashboardWidget, size)}
                  maxColumns={4}
                  cellSize={220}
                  gap={16}
                  radius={22}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {!panelHidden && <SidePanel onHide={() => updateSettings({ homePanelHidden: true })} />}
      </div>
    </div>
  );
}
