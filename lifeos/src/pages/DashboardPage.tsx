// ============================================
// LifeOS — Organic Botanical Executive Dashboard
// Inspired by the reference video's calm warm-minimal aesthetic & fluid micro-interactions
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
  Timer,
  CheckSquare,
  Check,
  CheckCircle2,
  Flame,
  Cloud,
  Sun,
  CloudRain,
  CloudSnow,
  CloudLightning,
  RefreshCw,
  FolderKanban,
  ArrowRight,
  ExternalLink,
  Calendar,
  Volume2,
  Play,
  Square,
  Activity,
  Music,
  Plus,
  Smile,
  Meh,
  Frown,
  Leaf,
  Clock,
  BookOpen,
  Target,
  AlertTriangle,
} from 'lucide-react';
import DraggableWidgetGrid, {
  type WidgetItem,
  type WidgetSize,
} from '@/components/ui/draggable-widget-grid';
import {
  AnimatedNumber,
  PillTabs,
  FloatingUndoToast,
  type UndoToastState,
} from '@/components/ui/BotanicalPrimitives';
import { usePomodoroStore } from '../stores/pomodoroStore';
import { useTaskStore } from '../stores/taskStore';
import { useHabitStore } from '../stores/habitStore';
import { useProjectStore } from '../stores/projectStore';
import { useCalendarStore } from '../stores/calendarStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useAuthStore } from '../stores/authStore';
import { useJournalStore } from '../stores/journalStore';
import {
  TaskStatus,
  TaskPriority,
  ProjectStatus,
  TaskCategory,
  type CalendarEvent,
} from '../types';
import { getUpcomingEvents } from '../services/googleCalendarService';
import { getRandomQuote } from '../data/quotes';

/* ------------------------------------------------------------------ *
 * Constants & Helpers
 * ------------------------------------------------------------------ */

type DashboardTab = 'overview' | 'plan' | 'customize';
type MoodChoice = 'great' | 'okay' | 'tough';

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
  { id: 'weather', kind: 'weather', size: 'sm', label: 'Local Atmosphere' },
  { id: 'mindset', kind: 'mindset', size: 'sm', label: 'Daily Mindset' },
];

const STORAGE_KEY = 'lifeos_dashboard_widgets_v3';
const SCRATCHPAD_KEY = 'lifeos_dashboard_scratchpad_v1';
const CHECKIN_STORAGE_KEY = 'lifeos_daily_checkin_v1';

const PASTEL_ICON_STYLES = [
  { bg: 'var(--color-pastel-mint)', fg: 'var(--color-pastel-mint-ink)' },
  { bg: 'var(--color-pastel-blush)', fg: 'var(--color-pastel-blush-ink)' },
  { bg: 'var(--color-pastel-sand)', fg: 'var(--color-pastel-sand-ink)' },
  { bg: 'var(--color-pastel-sky)', fg: 'var(--color-pastel-sky-ink)' },
];

function loadCheckins(): Record<string, MoodChoice> {
  try {
    const raw = localStorage.getItem(CHECKIN_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, MoodChoice>;
  } catch {
    return {};
  }
}

function saveCheckins(map: Record<string, MoodChoice>) {
  try {
    localStorage.setItem(CHECKIN_STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(new Event('lifeos:checkin-updated'));
  } catch {}
}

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

/* ------------------------------------------------------------------ *
 * Smooth SVG Momentum Area Chart (Mirrors "MONEY KEPT" chart in video)
 * ------------------------------------------------------------------ */

function MomentumAreaChart({
  data,
  goalTotal,
}: {
  data: { label: string; cumulative: number }[];
  goalTotal: number;
}) {
  const reduceMotion = useReducedMotion();
  const width = 360;
  const height = 148;
  const padL = 34;
  const padR = 12;
  const padT = 14;
  const padB = 24;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxY = Math.max(goalTotal, ...data.map((d) => d.cumulative), 4);
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxY * t * 10) / 10);

  const coords = data.map((d, i) => {
    const x = padL + (data.length > 1 ? (i / (data.length - 1)) * innerW : innerW);
    const y = padT + innerH - (d.cumulative / maxY) * innerH;
    return { x, y, label: d.label, val: d.cumulative };
  });

  const linePath = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : '';

  const goalYEnd = padT + innerH - (Math.min(goalTotal, maxY) / maxY) * innerH;
  const goalPath = `M ${padL} ${(padT + innerH).toFixed(1)} L ${(padL + innerW).toFixed(1)} ${goalYEnd.toFixed(1)}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto overflow-visible select-none"
      role="img"
      aria-label="Weekly focus momentum chart"
    >
      <defs>
        <linearGradient id="botanicalAreaFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--color-moss)" stopOpacity="0.24" />
          <stop offset="100%" stopColor="var(--color-moss)" stopOpacity="0.01" />
        </linearGradient>
      </defs>

      {/* Subtle dashed horizontal gridlines */}
      {yTicks.map((tick, idx) => {
        const y = padT + innerH - (tick / maxY) * innerH;
        return (
          <g key={idx}>
            <line
              x1={padL}
              y1={y}
              x2={padL + innerW}
              y2={y}
              stroke="var(--color-border)"
              strokeDasharray={idx === 0 ? undefined : '2 3'}
              strokeWidth="1"
            />
            <text
              x={padL - 8}
              y={y + 3.5}
              textAnchor="end"
              fontSize="10"
              fill="var(--color-text-muted)"
              className="tabular-nums"
            >
              {tick % 1 === 0 ? `${tick}h` : `${tick.toFixed(1)}h`}
            </text>
          </g>
        );
      })}

      {/* Dashed pace reference line */}
      <path
        d={goalPath}
        fill="none"
        stroke="var(--color-text-muted)"
        strokeOpacity="0.45"
        strokeWidth="1.25"
        strokeDasharray="4 4"
      />

      {/* Area gradient fill */}
      {areaPath && (
        <motion.path
          d={areaPath}
          fill="url(#botanicalAreaFill)"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduceMotion ? 0.1 : 0.65, ease: [0.23, 1, 0.32, 1] }}
        />
      )}

      {/* Smooth draw-in momentum line */}
      {linePath && (
        <motion.path
          d={linePath}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={reduceMotion ? { opacity: 1 } : { pathLength: 0, opacity: 0.4 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: reduceMotion ? 0.1 : 0.75, ease: [0.23, 1, 0.32, 1] }}
        />
      )}

      {/* End dot */}
      {coords.length > 0 && (
        <motion.circle
          cx={coords[coords.length - 1].x}
          cy={coords[coords.length - 1].y}
          r="3.5"
          fill="var(--primary)"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: reduceMotion ? 0 : 0.55, duration: 0.2 }}
        />
      )}

      {/* X axis labels */}
      {coords.map((p, idx) =>
        idx === 0 || idx === 3 || idx === coords.length - 1 ? (
          <text
            key={idx}
            x={p.x}
            y={height - 4}
            textAnchor={idx === 0 ? 'start' : idx === coords.length - 1 ? 'end' : 'middle'}
            fontSize="10"
            fill="var(--color-text-muted)"
          >
            {p.label}
          </text>
        ) : null
      )}
    </svg>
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
      <header className="flex items-center justify-between gap-2 pb-2 mb-1.5 border-b border-border/60">
        <span className="section-label">{title}</span>
        {meta && <div className="shrink-0 text-[11px] text-muted-foreground">{meta}</div>}
      </header>
      <div className="flex min-h-0 flex-1 flex-col justify-between">{children}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ *
 * Main Botanical Dashboard Page
 * ------------------------------------------------------------------ */

export default function DashboardPage() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const now = new Date();
  const today = format(now, 'yyyy-MM-dd');
  const dayOfMonth = now.getDate();
  const daysInMonth = getDaysInMonth(now);
  const daysLeft = Math.max(0, daysInMonth - dayOfMonth);
  const monthName = format(now, 'MMMM');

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

  const notionApiKey = useSettingsStore((s) => s.notionApiKey);
  const microsoftAccessToken = useSettingsStore((s) => s.microsoftAccessToken);
  const googleCalendarToken = useSettingsStore((s) => s.googleCalendarToken);
  const openIntegrationsModal = useSettingsStore((s) => s.openIntegrationsModal);
  const syncFromNotion = useTaskStore((s) => s.syncFromNotion);
  const syncFromMicrosoftTodo = useTaskStore((s) => s.syncFromMicrosoftTodo);
  const spotifyPlaylistUrl = useSettingsStore((s) => s.spotifyPlaylistUrl);

  // UI State
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [toast, setToast] = useState<UndoToastState | null>(null);
  const [checkins, setCheckins] = useState<Record<string, MoodChoice>>(() => loadCheckins());
  const [streakPop, setStreakPop] = useState(false);
  const [quickTaskOpen, setQuickTaskOpen] = useState(false);
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [recentCompleted, setRecentCompleted] = useState<{ id: string; title: string; category: string; time: string }[]>([]);
  const [justCompletedDelta, setJustCompletedDelta] = useState<string | null>(null);

  const [googleEvents, setGoogleEvents] = useState<CalendarEvent[]>([]);
  const [nowTime, setNowTime] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowTime(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!googleCalendarToken) return;
    getUpcomingEvents(new Date().toISOString(), 10)
      .then((items) => {
        const mapped: CalendarEvent[] = (items || []).map((item: any) => {
          let eventDate = today;
          let eventTime: string | undefined;
          if (item.start?.dateTime) {
            const d = new Date(item.start.dateTime);
            eventDate = format(d, 'yyyy-MM-dd');
            eventTime = format(d, 'HH:mm');
          } else if (item.start?.date) {
            eventDate = item.start.date;
          }
          return {
            id: `google-${item.id}`,
            title: item.summary || 'Untitled Event',
            description: item.description || '',
            date: eventDate,
            startTime: eventTime,
            type: 'event',
            color: '#486640',
          };
        });
        setGoogleEvents(mapped);
      })
      .catch((err) => console.warn('Could not load Google Calendar events:', err));
  }, [googleCalendarToken, today]);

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
  const handleScratchpadChange = (text: string) => {
    setScratchpadText(text);
    localStorage.setItem(SCRATCHPAD_KEY, text);
  };
  const handleConvertToTask = async () => {
    const trimmed = scratchpadText.trim();
    if (!trimmed) return;
    const firstLine = trimmed.split('\n')[0].substring(0, 80);
    await addTask({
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
    setToast({
      id: `scratch-${Date.now()}`,
      message: `Added "${firstLine}" to Today's priorities.`,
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
  const [isSyncing, setIsSyncing] = useState(false);
  const handleQuickSync = async () => {
    if (!notionApiKey && !microsoftAccessToken) {
      openIntegrationsModal();
      return;
    }
    setIsSyncing(true);
    let imported = 0;
    let updated = 0;
    try {
      if (notionApiKey) {
        const res = await syncFromNotion();
        imported += res.imported;
        updated += res.updated;
      }
      if (microsoftAccessToken) {
        const res = await syncFromMicrosoftTodo();
        imported += res.imported;
        updated += res.updated;
      }
      setToast({
        id: `sync-${Date.now()}`,
        message: `Synced workspace — ${imported} added, ${updated} updated.`,
      });
    } catch (err: any) {
      setToast({
        id: `sync-err-${Date.now()}`,
        message: err?.message || 'Sync failed — check integration settings.',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  // Weather
  const [weather, setWeather] = useState<{ temp: number; text: string; code: number } | null>(null);
  useEffect(() => {
    fetch('https://api.open-meteo.com/v1/forecast?latitude=38.56&longitude=68.79&current_weather=true')
      .then((res) => res.json())
      .then((data) => {
        if (data?.current_weather) {
          const temp = Math.round(data.current_weather.temperature);
          const code = data.current_weather.weathercode;
          let text = 'Clear Sky';
          if (code === 0) text = 'Clear Sky';
          else if ([1, 2, 3].includes(code)) text = 'Partly Cloudy';
          else if ([45, 48].includes(code)) text = 'Foggy';
          else if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) text = 'Rainy';
          else if ([71, 73, 75, 77, 85, 86].includes(code)) text = 'Snowy';
          else if ([95, 96, 99].includes(code)) text = 'Thunderstorm';
          setWeather({ temp, text, code });
        }
      })
      .catch(() => {});
  }, []);

  const randomQuote = useMemo(() => getRandomQuote(), []);

  /* ------------------------------------------------------------------ *
   * Derived Real Metrics from LifeOS Stores
   * ------------------------------------------------------------------ */

  const firstName = useMemo(() => {
    if (isGuest || !user?.name) return 'friend';
    return user.name.trim().split(/\s+/)[0];
  }, [isGuest, user]);

  const greetingWord =
    now.getHours() < 12 ? 'Good morning' : now.getHours() < 18 ? 'Good afternoon' : 'Good evening';

  const todayMood = checkins[today] || null;

  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);
  const habitsCompletedToday = useMemo(
    () =>
      activeHabits.filter((h) =>
        habitLogs.some((l) => l.habitId === h.id && l.date === today && l.completed)
      ).length,
    [activeHabits, habitLogs, today]
  );

  const baseLongestStreak = useMemo(() => {
    if (activeHabits.length === 0) return 0;
    return Math.max(...activeHabits.map((h) => getStreak(h.id)), 0);
  }, [activeHabits, getStreak]);

  const displayedStreak = baseLongestStreak + (todayMood ? 1 : 0);

  const todaySessions = useMemo(() => sessions.filter((s) => s.date === today), [sessions, today]);
  const focusMinutesToday = useMemo(
    () => todaySessions.reduce((acc, s) => acc + s.duration, 0),
    [todaySessions]
  );
  const focusHoursToday = parseFloat((focusMinutesToday / 60).toFixed(1));

  const todayTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.dueDate === today ||
          t.status === TaskStatus.IN_PROGRESS ||
          t.status === TaskStatus.TODO
      ),
    [tasks, today]
  );
  const pendingTasks = useMemo(
    () => tasks.filter((t) => t.status !== TaskStatus.COMPLETED),
    [tasks]
  );
  const completedTodayTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.status === TaskStatus.COMPLETED &&
          t.completedAt &&
          t.completedAt.startsWith(today)
      ),
    [tasks, today]
  );
  const tasksCompletionRate =
    todayTasks.length > 0
      ? Math.round(
          (todayTasks.filter((t) => t.status === TaskStatus.COMPLETED).length / todayTasks.length) *
            100
        )
      : 0;

  const activeProjects = useMemo(
    () => projects.filter((p) => p.status === ProjectStatus.ACTIVE),
    [projects]
  );

  // Build 30/31-day monthly progress grid from real habit logs, focus sessions, and check-ins
  const monthCalendar = useMemo(() => {
    const first = startOfMonth(now);
    // Monday-first offset: Sun(0) -> 6, Mon(1) -> 0 ... Sat(6) -> 5
    const leadingBlanks = (getDay(first) + 6) % 7;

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
      status: 'clean' | 'partial' | 'today' | 'future';
    }[] = [];

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = format(new Date(now.getFullYear(), now.getMonth(), d), 'yyyy-MM-dd');
      const isFuture = d > dayOfMonth;
      const isCurrentDay = d === dayOfMonth;
      const hCount = habitDates.get(dateStr) || 0;
      const hasSession = sessionDates.has(dateStr);
      const hasCheckin = Boolean(checkins[dateStr]);

      let status: 'clean' | 'partial' | 'today' | 'future' = 'future';
      if (isFuture) {
        status = 'future';
      } else if (isCurrentDay) {
        status = hasCheckin || (activeHabits.length > 0 && hCount >= activeHabits.length) ? 'clean' : 'today';
      } else if (hasCheckin || hCount >= Math.max(1, Math.ceil(activeHabits.length * 0.6)) || hasSession) {
        status = 'clean';
      } else if (hCount > 0) {
        status = 'partial';
      } else {
        // Past day with no logs shows soft partial/missed dot
        status = 'partial';
      }
      cells.push({ day: d, dateStr, status });
    }

    const cleanCount = cells.filter((c) => c.status === 'clean').length;
    return { leadingBlanks, cells, cleanCount };
  }, [now, daysInMonth, dayOfMonth, habitLogs, sessions, checkins, activeHabits.length]);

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
        (t) => t.status === TaskStatus.COMPLETED && t.completedAt?.startsWith(dateStr)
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
    const nowCur = new Date(nowTime);
    const currentTime = format(nowCur, 'HH:mm');
    const combinedEvents = [...calendarEvents, ...googleEvents]
      .filter((e) => e.date > today || (e.date === today && (!e.startTime || e.startTime >= currentTime)))
      .map((e) => ({
        id: e.id,
        title: e.title,
        subtitle: e.description || (e.date === today ? 'Today · Scheduled' : 'Calendar event'),
        date: e.date,
        rightLabel: e.startTime || 'All day',
        path: '/calendar',
      }));

    const datedTasks = pendingTasks
      .filter((t) => t.dueDate && t.dueDate >= today)
      .map((t) => ({
        id: `task-${t.id}`,
        title: t.title,
        subtitle: `${t.category} · ${t.priority}`,
        date: t.dueDate!,
        rightLabel: t.dueDate === today ? 'Today' : format(parseISO(t.dueDate!), 'EEE'),
        path: '/tasks',
      }));

    return [...combinedEvents, ...datedTasks]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 4);
  }, [calendarEvents, googleEvents, pendingTasks, today, nowTime]);

  // Weekly 7-day habit strip for bottom of Daily Check-In card
  const last7DaysStrip = useMemo(() => {
    const out = [];
    for (let i = 6; i >= 0; i--) {
      const d = subDays(now, i);
      const dateStr = format(d, 'yyyy-MM-dd');
      const done =
        Boolean(checkins[dateStr]) ||
        habitLogs.some((l) => l.date === dateStr && l.completed);
      out.push({
        label: format(d, 'EEEEE'),
        dateStr,
        done,
        isToday: i === 0,
      });
    }
    return out;
  }, [now, checkins, habitLogs]);

  /* ------------------------------------------------------------------ *
   * Interactive Handlers (with Undo Toast & Micro-feedback)
   * ------------------------------------------------------------------ */

  const handleDailyCheckin = async (mood: MoodChoice) => {
    const previousMood = checkins[today] || null;
    const nextMap = { ...checkins, [today]: mood };
    setCheckins(nextMap);
    saveCheckins(nextMap);

    if (!previousMood) {
      setStreakPop(true);
      setTimeout(() => setStreakPop(false), 1400);
    }

    // Also sync gently to journal entry if none exists or update mood
    try {
      const existing = getJournalByDate(today);
      await saveJournalEntry(
        today,
        existing?.content || `Daily check-in: feeling ${mood}.`,
        mood,
        existing?.tags || ['check-in']
      );
    } catch {}

    setToast({
      id: `checkin-${Date.now()}`,
      message: `Checked in — day ${dayOfMonth} is logged (${mood}).`,
      onUndo: () => {
        const reverted = { ...loadCheckins() };
        if (previousMood) {
          reverted[today] = previousMood;
        } else {
          delete reverted[today];
        }
        setCheckins(reverted);
        saveCheckins(reverted);
      },
    });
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

  const handleQuickAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTaskTitle.trim();
    if (!trimmed) return;
    await addTask({
      title: trimmed,
      description: '',
      priority: TaskPriority.MEDIUM,
      category: TaskCategory.PERSONAL,
      status: TaskStatus.TODO,
      recurring: false,
      dueDate: today,
    });
    setQuickTaskTitle('');
    setQuickTaskOpen(false);
    setToast({
      id: `added-${Date.now()}`,
      message: `Added "${trimmed}" to today's plan.`,
    });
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
              <div className="font-display text-[28px] font-semibold tracking-tight text-foreground tabular-nums">
                {weekFocusTotal} <span className="text-[13px] font-normal text-muted-foreground">hrs</span>
              </div>
              <span className="text-[12px] text-muted-foreground tabular-nums">{weekTasksDone} tasks done</span>
            </div>
            <div className="mt-auto flex h-14 items-end gap-2 pt-2 border-t border-border/50">
              {weekHistory.map((d, i) => {
                const maxH = Math.max(...weekHistory.map((w) => w.hours), 3);
                const heightPct = Math.max(14, Math.round((d.hours / maxH) * 100));
                const isCurrent = i === weekHistory.length - 1;
                return (
                  <div key={d.dateStr} className="flex flex-1 flex-col items-center gap-1.5 h-full justify-end">
                    <div
                      className="w-full rounded-full transition-colors duration-300"
                      style={{
                        height: `${heightPct}%`,
                        background: isCurrent ? 'var(--primary)' : d.hours > 0 ? 'var(--color-moss)' : 'var(--color-moss-track)',
                      }}
                    />
                    <span className="text-[10.5px] text-muted-foreground">{d.dayLabel.slice(0, 3)}</span>
                  </div>
                );
              })}
            </div>
          </Shell>
        );
      case 'focus-time':
        return (
          <Shell title="Focus session" meta={<span className="tabular-nums">{todaySessions.length} logged</span>}>
            <div className="font-display text-[28px] font-semibold tracking-tight text-foreground tabular-nums">
              {focusHoursToday} <span className="text-[13px] font-normal text-muted-foreground">hrs today</span>
            </div>
            <div className="mt-auto space-y-2">
              <div className="progress-bar">
                <div
                  className="progress-bar-fill"
                  style={{ width: `${Math.min(100, Math.round((focusMinutesToday / 180) * 100))}%` }}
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
                Enter Focus Mode
              </button>
            </div>
          </Shell>
        );
      case 'tasks-progress':
        return (
          <Shell title="Task execution" meta={<span className="tabular-nums">{tasksCompletionRate}%</span>}>
            <div className="font-display text-[28px] font-semibold tracking-tight text-foreground tabular-nums">
              {pendingTasks.length} <span className="text-[13px] font-normal text-muted-foreground">open</span>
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
                <Flame size={12} /> {displayedStreak}d
              </span>
            }
          >
            <div className="font-display text-[26px] font-semibold text-foreground tabular-nums">
              {habitsCompletedToday}/{activeHabits.length}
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
                <div className="text-[11px] text-muted-foreground mb-1">{upcomingSchedule[0].date}</div>
                <div className="text-[14px] font-semibold text-foreground">{upcomingSchedule[0].title}</div>
                <div className="text-[12px] text-muted-foreground mt-1">{upcomingSchedule[0].rightLabel}</div>
              </div>
            ) : (
              <div className="my-auto text-[12.5px] text-muted-foreground">Schedule clear today.</div>
            )}
          </Shell>
        );
      case 'ambient-audio':
        return (
          <Shell title="Focus soundscape" meta={activeSound ? 'Live' : 'Standby'}>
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
                  <span>{preset === 'rain' ? 'Rain & Storm' : 'Deep Brown Noise'}</span>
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
              placeholder="Capture a quick note..."
              className="w-full flex-1 resize-none bg-transparent text-[13px] leading-relaxed text-foreground placeholder:text-muted-foreground border-0 outline-none"
              rows={3}
            />
          </Shell>
        );
      case 'data-sync': {
        const activeCount = (notionApiKey ? 1 : 0) + (microsoftAccessToken ? 1 : 0);
        return (
          <Shell title="Sync & Data" meta={`${activeCount} active`}>
            <div className="text-[13px] text-muted-foreground my-auto">
              {activeCount > 0 ? 'Connected to Notion / Microsoft To Do.' : 'Connect Notion or Microsoft To Do.'}
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleQuickSync();
              }}
              className="btn btn-secondary btn-sm w-full mt-2"
            >
              <RefreshCw size={12} className={isSyncing ? 'animate-spin' : ''} />
              {isSyncing ? 'Syncing...' : 'Sync Now'}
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
          <Shell title="Local atmosphere" meta="Dushanbe">
            <div className="font-display text-[28px] font-semibold tabular-nums my-auto">
              {weather ? `${weather.temp}°C` : '--'}
            </div>
            <div className="text-[12px] text-muted-foreground">{weather ? weather.text : 'Updating...'}</div>
          </Shell>
        );
      case 'mindset':
        return (
          <Shell title="Daily mindset">
            <p className="text-[12.5px] leading-relaxed text-foreground line-clamp-3 my-auto">
              "{randomQuote.text}"
            </p>
            <div className="text-[11px] text-muted-foreground text-right">by {randomQuote.author}</div>
          </Shell>
        );
    }
  };

  const WeatherIcon =
    weather?.code === 0
      ? Sun
      : [1, 2, 3].includes(weather?.code ?? -1)
        ? Cloud
        : [51, 53, 55, 61, 63, 65, 80, 81, 82].includes(weather?.code ?? -1)
          ? CloudRain
          : [71, 73, 75, 77, 85, 86].includes(weather?.code ?? -1)
            ? CloudSnow
            : [95, 96, 99].includes(weather?.code ?? -1)
              ? CloudLightning
              : Sun;

  return (
    <div className="w-full max-w-[1220px] mx-auto flex flex-col gap-6 pb-16">
      {/* ── Hero Context Header (Unslop: Period & context instead of generic greeting) ── */}
      <header className="flex flex-wrap items-end justify-between gap-4 pt-1">
        <div className="min-w-0">
          <h1 className="font-display text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] leading-[1.15] text-foreground">
            {monthName} {now.getFullYear()}
          </h1>
          <p className="text-[13.5px] text-muted-foreground mt-1 leading-relaxed max-w-[65ch] tabular-nums">
            Day <strong className="font-medium text-foreground">{dayOfMonth}</strong> of {daysInMonth}
            {displayedStreak > 0 ? (
              <>
                {' '}· <strong className="font-medium text-foreground">{displayedStreak}</strong> active {displayedStreak === 1 ? 'day' : 'days'} in a row
              </>
            ) : null}
            {' '}· {todayMood ? `Logged as ${todayMood}` : 'Daily check-in pending'}
          </p>
        </div>

        {/* Hero Actions */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => setQuickTaskOpen((v) => !v)}
            className="btn btn-secondary"
            style={{ height: 40, padding: '0 18px' }}
          >
            <Plus size={14} />
            <span>Add task</span>
          </button>

          <button
            onClick={() => {
              if (todayMood) {
                navigate('/focus');
              } else {
                handleDailyCheckin('great');
              }
            }}
            className="btn btn-primary"
            style={{ height: 40, padding: '0 20px' }}
          >
            {todayMood ? <Timer size={14} /> : <CheckCircle2 size={15} />}
            <span>{todayMood ? 'Start focus' : 'Check in'}</span>
          </button>
        </div>
      </header>

      {/* Inline Smooth Quick-Log Drawer */}
      <AnimatePresence>
        {quickTaskOpen && (
          <motion.form
            onSubmit={handleQuickAddTask}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(-6px) scale(0.99)' }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, transform: 'translateY(0px) scale(1)' }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(-6px) scale(0.99)' }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="tendly-card p-4 flex flex-wrap sm:flex-nowrap items-center gap-2.5"
          >
            <input
              type="text"
              value={quickTaskTitle}
              onChange={(e) => setQuickTaskTitle(e.target.value)}
              placeholder="Task title"
              autoFocus
              className="input flex-1"
            />
            <div className="flex items-center gap-2">
              <button type="submit" className="btn btn-primary btn-sm" disabled={!quickTaskTitle.trim()}>
                <Plus size={13} /> Add task
              </button>
              <button
                type="button"
                onClick={() => setQuickTaskOpen(false)}
                className="btn btn-ghost btn-sm"
              >
                Cancel
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* ── Sliding Pill Tabs (Mirrors "Rules | Calendar | Waiting list 3" from video) ── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PillTabs<DashboardTab>
          activeId={activeTab}
          onChange={setActiveTab}
          tabs={[
            { id: 'overview', label: 'Overview' },
            { id: 'plan', label: 'Plan & Focus', count: pendingTasks.length },
            { id: 'customize', label: 'Customize Grid' },
          ]}
        />

        {activeTab === 'customize' && (
          <div className="flex items-center gap-2">
            <button onClick={() => setEditable((v) => !v)} className="btn btn-secondary btn-sm">
              {editable ? 'Lock Layout' : 'Unlock Dragging'}
            </button>
            <button onClick={resetLayout} className="btn btn-ghost btn-sm">
              <RefreshCw size={12} /> Reset
            </button>
          </div>
        )}
      </div>

      {/* ── Tab Content ── */}
      <AnimatePresence mode="wait">
        {activeTab === 'overview' && (
          <motion.div
            key="tab-overview"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(8px)' }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, transform: 'translateY(0px)' }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(-4px)' }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="flex flex-col gap-5"
          >
            {/* ── ROW 1: Asymmetric 7:5 Bento (Monthly Progress + Weekly Momentum Chart) ── */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left Wide Hero Card: MONTHLY PROGRESS (mirrors CHALLENGE PROGRESS) */}
              <section className="lg:col-span-7 tendly-card p-6 sm:p-7 flex flex-col justify-between gap-6">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
                  {/* Left Metric Column */}
                  <div className="sm:col-span-5 flex flex-col gap-5">
                    <div>
                      <span className="section-label">Monthly progress</span>
                      <div className="mt-2.5 flex items-baseline gap-1.5 font-display">
                        <span className="text-[20px] font-medium text-foreground">Day</span>
                        <AnimatedNumber
                          value={dayOfMonth}
                          className="text-[40px] font-semibold tracking-[-0.03em] leading-none text-foreground"
                        />
                        <span className="text-[19px] text-muted-foreground font-normal tabular-nums">
                          / {daysInMonth}
                        </span>
                      </div>
                    </div>

                    {/* Moss Progress Bar */}
                    <div className="flex items-center gap-3">
                      <div className="progress-bar flex-1 h-2">
                        <motion.div
                          className="progress-bar-fill"
                          initial={{ width: 0 }}
                          animate={{ width: `${monthPct}%` }}
                          transition={{ duration: reduceMotion ? 0.1 : 0.7, ease: [0.23, 1, 0.32, 1] }}
                        />
                      </div>
                      <span className="text-[12px] font-semibold text-foreground tabular-nums">
                        {monthPct}%
                      </span>
                    </div>

                    {/* Best Streak + Days To Go */}
                    <div className="flex items-center gap-5 pt-2">
                      <div className="flex items-center gap-3">
                        <div
                          className="size-11 rounded-full flex items-center justify-center shrink-0"
                          style={{ background: 'var(--color-accent-soft)', color: 'var(--primary)' }}
                        >
                          <Flame size={19} />
                        </div>
                        <div>
                          <div className="font-display text-[18px] font-semibold text-foreground leading-tight tabular-nums">
                            <AnimatedNumber value={displayedStreak} suffix=" days" />
                          </div>
                          <div className="text-[12px] text-muted-foreground mt-0.5">
                            Best streak
                          </div>
                        </div>
                      </div>

                      <div className="pl-2 border-l border-border">
                        <div className="font-display text-[18px] font-semibold text-foreground leading-tight tabular-nums">
                          {daysLeft}
                        </div>
                        <div className="text-[12px] text-muted-foreground mt-0.5">Days remaining</div>
                      </div>
                    </div>
                  </div>

                  {/* Right 30/31-Day Circular Calendar Grid */}
                  <div className="sm:col-span-7">
                    <div className="grid grid-cols-7 gap-2 text-center mb-2.5">
                      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] font-semibold text-muted-foreground"
                        >
                          {d}
                        </span>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-2">
                      {Array.from({ length: monthCalendar.leadingBlanks }).map((_, i) => (
                        <div key={`blank-${i}`} className="aspect-square" />
                      ))}
                      {monthCalendar.cells.map((cell, idx) => {
                        const isClean = cell.status === 'clean';
                        const isPartial = cell.status === 'partial';
                        const isTodayCell = cell.status === 'today';
                        const isFuture = cell.status === 'future';

                        return (
                          <motion.div
                            key={cell.dateStr}
                            initial={
                              reduceMotion
                                ? { opacity: 1 }
                                : { opacity: 0, transform: 'scale(0.92)' }
                            }
                            animate={{ opacity: 1, transform: 'scale(1)' }}
                            transition={{
                              delay: reduceMotion ? 0 : Math.min(idx * 0.015, 0.36),
                              duration: 0.22,
                              ease: [0.23, 1, 0.32, 1],
                            }}
                            title={`${cell.dateStr} — ${cell.status}`}
                            className="aspect-square flex items-center justify-center"
                          >
                            {isClean ? (
                              <motion.span
                                layout
                                className="size-8 sm:size-9 rounded-full flex items-center justify-center shadow-xs"
                                style={{
                                  background: 'var(--primary)',
                                  color: 'var(--primary-foreground)',
                                }}
                              >
                                <Check size={14} strokeWidth={2.8} />
                              </motion.span>
                            ) : isPartial ? (
                              <span
                                className="size-8 sm:size-9 rounded-full flex items-center justify-center"
                                style={{ background: 'var(--color-amber-soft)' }}
                              >
                                <span
                                  className="size-2 rounded-full"
                                  style={{ background: 'var(--color-amber-ink)' }}
                                />
                              </span>
                            ) : isTodayCell ? (
                              <button
                                onClick={() => handleDailyCheckin('great')}
                                title="Click to check in today"
                                className="size-8 sm:size-9 rounded-full flex items-center justify-center text-[12px] font-semibold tabular-nums cursor-pointer transition-transform duration-150 active:scale-[0.93]"
                                style={{
                                  border: '2px solid var(--primary)',
                                  boxShadow: '0 0 0 3px var(--color-accent-soft)',
                                  color: 'var(--color-text-primary)',
                                  background: 'var(--color-bg-card)',
                                }}
                              >
                                {cell.day}
                              </button>
                            ) : (
                              <span
                                className="size-8 sm:size-9 rounded-full flex items-center justify-center text-[11.5px] tabular-nums"
                                style={{
                                  border: '1px solid var(--color-border)',
                                  color: isFuture
                                    ? 'var(--color-text-muted)'
                                    : 'var(--color-text-secondary)',
                                }}
                              >
                                {cell.day}
                              </span>
                            )}
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Bottom Legend */}
                <div className="flex flex-wrap items-center gap-5 pt-4 border-t border-border/70 text-[12px] text-muted-foreground">
                  <span className="inline-flex items-center gap-2">
                    <span className="size-2.5 rounded-full" style={{ background: 'var(--primary)' }} />
                    Clean
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="size-2.5 rounded-full border-2"
                      style={{
                        borderColor: 'var(--color-amber-ink)',
                        background: 'var(--color-amber-soft)',
                      }}
                    />
                    Partial
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="size-2.5 rounded-full border-2"
                      style={{ borderColor: 'var(--primary)' }}
                    />
                    Today
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="size-2.5 rounded-full border"
                      style={{ borderColor: 'var(--color-border-light)' }}
                    />
                    To come
                  </span>
                </div>
              </section>

              {/* Right Hero Card: MOMENTUM & FOCUS (mirrors MONEY KEPT chart card) */}
              <section className="lg:col-span-5 tendly-card p-6 sm:p-7 flex flex-col justify-between gap-4">
                <div>
                  <span className="section-label">Focus momentum</span>
                  <div className="mt-2 font-display text-[36px] font-semibold tracking-[-0.03em] leading-none text-foreground">
                    <AnimatedNumber value={weekFocusTotal} decimals={1} suffix=" hrs" />
                  </div>
                  <p className="text-[12.5px] text-muted-foreground mt-1.5">
                    Deep work logged across your last 7 days vs target pace
                  </p>
                </div>

                <div className="my-1">
                  <MomentumAreaChart
                    data={weekHistory.map((d) => ({ label: d.dayLabel, cumulative: d.cumulative }))}
                    goalTotal={Math.max(14, weekFocusTotal * 1.15)}
                  />
                </div>

                {/* Two Recessed Warm-Stone Sub-Tiles (Concentric radius r_inner = 20 - 8 = 12px, 16px padding) */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="tendly-subtile p-4">
                    <div className="text-[11.5px] text-muted-foreground">Monthly pace</div>
                    <div className="font-display text-[18px] font-semibold text-foreground mt-0.5 tabular-nums">
                      <AnimatedNumber value={projectedMonthHours} decimals={1} suffix="h" />
                    </div>
                  </div>
                  <div className="tendly-subtile p-4">
                    <div className="text-[11.5px] text-muted-foreground">Clean days</div>
                    <div className="font-display text-[18px] font-semibold text-foreground mt-0.5 tabular-nums">
                      {monthCalendar.cleanCount} of {dayOfMonth}
                    </div>
                  </div>
                </div>
              </section>
            </div>

            {/* ── ROW 2: 3-Column Equal Bento (Today's Focus · Daily Check-In · Coming Up) ── */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Card 3: TODAY'S FOCUS (mirrors WHAT YOU'RE SKIPPING) */}
              <section className="tendly-card p-6 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="section-label">Today&apos;s priorities</span>
                  <button
                    onClick={() => navigate('/tasks')}
                    className="text-[12px] font-medium text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                  >
                    All tasks
                  </button>
                </div>

                <div className="flex flex-col gap-3.5 flex-1">
                  {pendingTasks.length === 0 ? (
                    <div className="my-auto py-8 text-center">
                      <div
                        className="size-10 rounded-full mx-auto mb-2.5 flex items-center justify-center"
                        style={{ background: 'var(--color-accent-soft)', color: 'var(--primary)' }}
                      >
                        <Check size={18} />
                      </div>
                      <div className="text-[14px] font-medium text-foreground">All caught up</div>
                      <p className="text-[12px] text-muted-foreground mt-0.5">
                        Nothing pending for today.
                      </p>
                    </div>
                  ) : (
                    pendingTasks.slice(0, 4).map((t, idx) => {
                      const palette = PASTEL_ICON_STYLES[idx % PASTEL_ICON_STYLES.length];
                      const barWidth =
                        t.priority === TaskPriority.URGENT
                          ? 92
                          : t.priority === TaskPriority.HIGH
                            ? 72
                            : t.priority === TaskPriority.MEDIUM
                              ? 48
                              : 28;
                      return (
                        <button
                          key={t.id}
                          onClick={() => handleCompleteTaskWithUndo(t.id, t.title, t.category)}
                          className="group w-full text-left flex items-center gap-3 p-1.5 -mx-1.5 rounded-2xl hover:bg-[var(--color-bg-hover)] cursor-pointer transition-colors active:scale-[0.99]"
                        >
                          <span
                            className="size-10 rounded-full flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105"
                            style={{ background: palette.bg, color: palette.fg }}
                          >
                            <CheckSquare size={16} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[13.5px] font-medium text-foreground truncate">
                                {t.title}
                              </span>
                              <span className="text-[11.5px] font-semibold text-foreground capitalize shrink-0">
                                {t.priority}
                              </span>
                            </div>
                            <div className="flex items-center gap-2.5 mt-1.5">
                              <span className="text-[11px] text-muted-foreground capitalize truncate max-w-[90px]">
                                {t.category}
                              </span>
                              <div className="progress-bar flex-1 h-1.5">
                                <div className="progress-bar-fill" style={{ width: `${barWidth}%` }} />
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </section>

              {/* Card 4: DAILY CHECK-IN (exact mirror of video's interactive Daily Check-In) */}
              <section className="tendly-card p-6 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="section-label">Daily check-in</span>
                    <p className="text-[13px] text-muted-foreground mt-1">
                      How is your day going?
                    </p>
                  </div>

                  {/* Streak Badge with floating +1 day pop animation */}
                  <div className="relative">
                    <AnimatePresence>
                      {streakPop && (
                        <motion.span
                          initial={{ opacity: 0, transform: 'translateY(6px) scale(0.9)' }}
                          animate={{ opacity: 1, transform: 'translateY(-18px) scale(1)' }}
                          exit={{ opacity: 0, transform: 'translateY(-28px) scale(0.95)' }}
                          transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
                          className="absolute -top-2 right-0 text-[12px] font-bold whitespace-nowrap pointer-events-none"
                          style={{ color: 'var(--color-moss)' }}
                        >
                          +1 day
                        </motion.span>
                      )}
                    </AnimatePresence>
                    <motion.div
                      animate={streakPop && !reduceMotion ? { scale: [1, 1.12, 1] } : { scale: 1 }}
                      transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-semibold tabular-nums"
                      style={{
                        background: 'var(--color-accent-soft)',
                        color: 'var(--color-text-primary)',
                      }}
                    >
                      <Flame size={14} style={{ color: 'var(--primary)' }} />
                      <AnimatedNumber value={displayedStreak} duration={360} />
                    </motion.div>
                  </div>
                </div>

                {/* 3 Tactile Mood Tiles: Great / Okay / Tough */}
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'great' as const, label: 'Great', Icon: Smile },
                      { id: 'okay' as const, label: 'Okay', Icon: Meh },
                      { id: 'tough' as const, label: 'Tough', Icon: Frown },
                    ]
                  ).map(({ id, label, Icon }) => {
                    const selected = todayMood === id;
                    return (
                      <button
                        key={id}
                        onClick={() => handleDailyCheckin(id)}
                        className="flex flex-col items-center justify-center gap-2 py-4 px-2 rounded-2xl border cursor-pointer transition-colors transition-transform duration-150 active:scale-[0.96]"
                        style={{
                          background: selected ? 'var(--color-accent-soft)' : 'var(--color-bg-card)',
                          borderColor: selected ? 'var(--primary)' : 'var(--color-border)',
                        }}
                      >
                        <span
                          className="size-9 rounded-full flex items-center justify-center transition-colors duration-150"
                          style={{
                            background: selected ? 'var(--primary)' : 'transparent',
                            color: selected ? 'var(--primary-foreground)' : 'var(--color-text-primary)',
                          }}
                        >
                          <Icon size={22} />
                        </span>
                        <span
                          className="text-[12.5px] font-medium"
                          style={{
                            color: selected ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                          }}
                        >
                          {label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Weekly M T W T F S S mini rhythm strip */}
                <div className="pt-3 border-t border-border/70 grid grid-cols-7 gap-1 text-center">
                  {last7DaysStrip.map((d) => (
                    <div key={d.dateStr} className="flex flex-col items-center gap-1.5">
                      <span className="text-[10.5px] font-medium text-muted-foreground">
                        {d.label}
                      </span>
                      <span
                        className="size-5 rounded-full flex items-center justify-center transition-colors duration-200"
                        style={{
                          background: d.done ? 'var(--primary)' : 'var(--color-bg-tertiary)',
                          color: d.done ? 'var(--primary-foreground)' : 'transparent',
                          border: d.isToday && !d.done ? '1.5px solid var(--primary)' : 'none',
                        }}
                      >
                        {d.done && <Check size={10} strokeWidth={3} />}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Card 5: COMING UP (exact mirror of video's Coming Up card with date pills) */}
              <section className="tendly-card p-6 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="section-label">Coming up</span>
                  <button
                    onClick={() => navigate('/calendar')}
                    className="text-[12px] font-medium text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                  >
                    Calendar
                  </button>
                </div>

                <div className="flex flex-col gap-3 flex-1">
                  {upcomingSchedule.length === 0 ? (
                    <div className="my-auto py-8 text-center">
                      <Calendar size={20} className="mx-auto mb-2 text-muted-foreground opacity-60" />
                      <div className="text-[14px] font-medium text-foreground">Schedule clear</div>
                      <p className="text-[12px] text-muted-foreground mt-0.5">
                        No upcoming events or deadlines.
                      </p>
                    </div>
                  ) : (
                    upcomingSchedule.map((ev) => {
                      const parsed = parseISO(ev.date);
                      return (
                        <button
                          key={ev.id}
                          onClick={() => navigate(ev.path)}
                          className="w-full text-left flex items-center justify-between gap-3 p-1.5 -mx-1.5 rounded-2xl hover:bg-[var(--color-bg-hover)] cursor-pointer transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="tendly-subtile w-11 h-11 flex flex-col items-center justify-center shrink-0 leading-none">
                              <span className="font-display text-[14px] font-bold text-foreground tabular-nums">
                                {format(parsed, 'dd')}
                              </span>
                              <span className="text-[10px] font-medium text-muted-foreground mt-0.5">
                                {format(parsed, 'MMM')}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <div className="text-[13.5px] font-medium text-foreground truncate">
                                {ev.title}
                              </div>
                              <div className="text-[11.5px] text-muted-foreground truncate mt-0.5">
                                {ev.subtitle}
                              </div>
                            </div>
                          </div>
                          <span className="text-[12.5px] font-semibold text-foreground tabular-nums shrink-0">
                            {ev.rightLabel}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </section>
            </div>
          </motion.div>
        )}

        {/* ── TAB 2: PLAN & FOCUS (Mirrors the video's interactive "Waiting list" card morph + tools) ── */}
        {activeTab === 'plan' && (
          <motion.div
            key="tab-plan"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(8px)' }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, transform: 'translateY(0px)' }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(-4px)' }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="flex flex-col gap-5"
          >
            {/* Top Summary Strip (Mirrors "KEPT BY LETTING GO" + "The 72-hour rule" in video) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 tendly-card p-6 relative overflow-hidden">
                <div className="flex items-center justify-between">
                  <span className="section-label">Completed this week</span>
                  <AnimatePresence>
                    {justCompletedDelta && (
                      <motion.span
                        initial={{ opacity: 0, transform: 'translateY(6px)' }}
                        animate={{ opacity: 1, transform: 'translateY(0px)' }}
                        exit={{ opacity: 0, transform: 'translateY(-8px)' }}
                        className="text-[12px] font-semibold"
                        style={{ color: 'var(--color-moss)' }}
                      >
                        {justCompletedDelta}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                <div className="mt-2 font-display text-[36px] font-semibold tracking-[-0.03em] leading-none text-foreground">
                  <AnimatedNumber value={weekTasksDone + completedTodayTasks.length} suffix=" tasks" />
                </div>
                <p className="text-[12.5px] text-muted-foreground mt-2 tabular-nums">
                  {pendingTasks.length} open in queue · {focusHoursToday} hrs focused today
                </p>
              </div>

              <div
                className="lg:col-span-7 tendly-card p-6 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4"
                style={{ background: 'var(--color-bg-tertiary)' }}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <span
                    className="size-10 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                    style={{ background: 'var(--color-amber-soft)', color: 'var(--color-amber-ink)' }}
                  >
                    <Clock size={18} />
                  </span>
                  <p className="text-[13.5px] leading-relaxed text-foreground">
                    <strong className="font-semibold">The calm execution rule.</strong> Pick one card
                    below, finish it with a focused timer, or mark it complete to clear mental load
                    and keep your streak alive.
                  </p>
                </div>
                <button
                  onClick={() => setQuickTaskOpen(true)}
                  className="btn btn-primary shrink-0"
                >
                  <Plus size={14} /> Add task
                </button>
              </div>
            </div>

            {/* Interactive Action Cards (Mirrors "Let it go / Buy it" morphing grid in video) */}
            <div>
              {pendingTasks.length === 0 ? (
                <div className="tendly-card p-10 text-center">
                  <div className="font-display text-[18px] font-semibold text-foreground">
                    Your queue is completely clear
                  </div>
                  <p className="text-[13px] text-muted-foreground mt-1">
                    Add a new task or enjoy a distraction-free focus session.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  <AnimatePresence mode="popLayout">
                    {pendingTasks.slice(0, 6).map((t, idx) => {
                      const palette = PASTEL_ICON_STYLES[idx % PASTEL_ICON_STYLES.length];
                      const urgencyPct =
                        t.priority === TaskPriority.URGENT
                          ? 100
                          : t.priority === TaskPriority.HIGH
                            ? 78
                            : t.priority === TaskPriority.MEDIUM
                              ? 52
                              : 30;
                      return (
                        <motion.article
                          key={t.id}
                          layout
                          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'scale(0.96)' }}
                          animate={reduceMotion ? { opacity: 1 } : { opacity: 1, transform: 'scale(1)' }}
                          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'scale(0.94) translateY(-8px)' }}
                          transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
                          className="tendly-card p-5 flex flex-col justify-between gap-4"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  className="size-10 rounded-xl flex items-center justify-center shrink-0"
                                  style={{ background: palette.bg, color: palette.fg }}
                                >
                                  <Target size={17} />
                                </span>
                                <div className="min-w-0">
                                  <h3 className="text-[14.5px] font-semibold text-foreground truncate">
                                    {t.title}
                                  </h3>
                                  <div className="text-[12px] text-muted-foreground capitalize">
                                    {t.category} · {t.dueDate ? `due ${t.dueDate}` : 'no deadline'}
                                  </div>
                                </div>
                              </div>
                              <span className="text-[12px] font-medium capitalize text-foreground shrink-0">
                                {t.priority.toLowerCase()}
                              </span>
                            </div>

                            {/* Recessed warm-sand quote / description box */}
                            <div className="tendly-subtile px-4 py-3 mt-3.5 text-[12.5px] leading-relaxed text-foreground/90 min-h-[54px]">
                              {t.description ? `"${t.description}"` : 'Ready for a calm, single-threaded focus block.'}
                            </div>

                            {/* Moss progress indicator */}
                            <div className="mt-3.5 space-y-1.5">
                              <div className="progress-bar h-1.5">
                                <div className="progress-bar-fill" style={{ width: `${urgencyPct}%` }} />
                              </div>
                              <div className="flex items-center justify-between text-[11.5px] text-muted-foreground">
                                <span>
                                  {t.dueDate === today ? 'Due today — decide now' : 'Scheduled in queue'}
                                </span>
                                {t.priority === TaskPriority.URGENT && (
                                  <span
                                    className="inline-flex items-center gap-1 font-medium"
                                    style={{ color: 'var(--color-amber-ink)' }}
                                  >
                                    <AlertTriangle size={11} /> Priority
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Dual Pill Actions (exact mirror of "Let it go" + "Buy it") */}
                          <div className="grid grid-cols-2 gap-2.5 pt-1">
                            <button
                              onClick={() => handleCompleteTaskWithUndo(t.id, t.title, t.category)}
                              className="btn btn-primary w-full"
                              style={{ height: 38 }}
                            >
                              <Leaf size={14} />
                              <span>Complete</span>
                            </button>
                            <button
                              onClick={() => navigate('/focus')}
                              className="btn btn-secondary w-full"
                              style={{ height: 38 }}
                            >
                              <span>Focus</span>
                            </button>
                          </div>
                        </motion.article>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </div>

            {/* Decided / Recently Completed List (mirrors "Decided" card at bottom of video) */}
            {recentCompleted.length > 0 && (
              <section className="tendly-card p-6">
                <h2 className="font-display text-[15px] font-semibold text-foreground">Completed</h2>
                <p className="text-[12px] text-muted-foreground mt-0.5 mb-4">
                  Tasks you finished in this session
                </p>
                <div className="flex flex-col gap-2.5">
                  {recentCompleted.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-2 border-t border-border/60 first:border-t-0"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="size-8 rounded-full flex items-center justify-center shrink-0"
                          style={{ background: 'var(--color-accent-soft)', color: 'var(--primary)' }}
                        >
                          <Check size={14} />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-medium text-foreground truncate">
                            {item.title}
                          </div>
                          <div className="text-[11.5px] text-muted-foreground capitalize">
                            {item.category} · {item.time}
                          </div>
                        </div>
                      </div>
                      <span className="badge badge-emerald">Done</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Supporting LifeOS Tools Row (Projects · Soundscape · Scratchpad · Atmosphere) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {/* Active Projects */}
              <section className="tendly-card p-5 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <span className="section-label">Active projects</span>
                  <button
                    onClick={() => navigate('/projects')}
                    className="text-[11.5px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer"
                  >
                    All <ArrowRight size={11} />
                  </button>
                </div>
                <div className="space-y-3 my-auto">
                  {activeProjects.length === 0 ? (
                    <div className="text-[12.5px] text-muted-foreground">No active projects</div>
                  ) : (
                    activeProjects.slice(0, 3).map((p) => (
                      <div key={p.id}>
                        <div className="flex justify-between text-[12.5px] mb-1">
                          <span className="truncate font-medium text-foreground">{p.title}</span>
                          <span className="tabular-nums text-muted-foreground">{p.progress || 0}%</span>
                        </div>
                        <div className="progress-bar h-1.5">
                          <div className="progress-bar-fill" style={{ width: `${p.progress || 0}%` }} />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>

              {/* Focus Soundscape */}
              <section className="tendly-card p-5 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <span className="section-label">Focus soundscape</span>
                  <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                    {activeSound ? (
                      <>
                        <Activity size={11} /> Live
                      </>
                    ) : (
                      'Standby'
                    )}
                  </span>
                </div>
                <div className="space-y-2 my-auto">
                  <button
                    onClick={() => toggleSound('rain')}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[12.5px] border cursor-pointer transition-colors"
                    style={{
                      background: activeSound === 'rain' ? 'var(--color-accent-soft)' : 'var(--color-bg-tertiary)',
                      borderColor: activeSound === 'rain' ? 'var(--primary)' : 'transparent',
                    }}
                  >
                    <span className="flex items-center gap-2 font-medium text-foreground">
                      <CloudRain size={14} /> Rain &amp; Storm
                    </span>
                    {activeSound === 'rain' ? <Square size={11} /> : <Play size={11} />}
                  </button>
                  <button
                    onClick={() => toggleSound('noise')}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[12.5px] border cursor-pointer transition-colors"
                    style={{
                      background: activeSound === 'noise' ? 'var(--color-accent-soft)' : 'var(--color-bg-tertiary)',
                      borderColor: activeSound === 'noise' ? 'var(--primary)' : 'transparent',
                    }}
                  >
                    <span className="flex items-center gap-2 font-medium text-foreground">
                      <Volume2 size={14} /> Brown Noise
                    </span>
                    {activeSound === 'noise' ? <Square size={11} /> : <Play size={11} />}
                  </button>
                </div>
                {spotifyPlaylistUrl && (
                  <a
                    href={spotifyPlaylistUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11.5px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5"
                  >
                    <Music size={12} /> Open focus playlist <ExternalLink size={10} />
                  </a>
                )}
              </section>

              {/* Quick Scratchpad */}
              <section className="tendly-card p-5 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between">
                  <span className="section-label">Quick scratchpad</span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {scratchpadText.length} chars
                  </span>
                </div>
                <textarea
                  value={scratchpadText}
                  onChange={(e) => handleScratchpadChange(e.target.value)}
                  placeholder="Jot down a thought..."
                  rows={3}
                  className="w-full flex-1 resize-none bg-transparent text-[13px] leading-relaxed text-foreground placeholder:text-muted-foreground border-0 outline-none"
                />
                <button
                  onClick={handleConvertToTask}
                  disabled={!scratchpadText.trim()}
                  className="btn btn-secondary btn-sm w-full disabled:opacity-40"
                >
                  <Plus size={12} /> Turn into task
                </button>
              </section>

              {/* Atmosphere & Mindset */}
              <section className="tendly-card p-5 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <span className="section-label">Local atmosphere</span>
                  <span className="text-[11px] text-muted-foreground">Dushanbe</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="font-display text-[28px] font-semibold text-foreground tabular-nums">
                    {weather ? `${weather.temp}°C` : '--'}
                  </div>
                  <div
                    className="size-10 rounded-full flex items-center justify-center"
                    style={{ background: 'var(--color-amber-soft)', color: 'var(--color-amber-ink)' }}
                  >
                    <WeatherIcon size={18} />
                  </div>
                </div>
                <div className="pt-2.5 border-t border-border/70">
                  <p className="text-[12px] leading-relaxed text-muted-foreground line-clamp-2">
                    &ldquo;{randomQuote.text}&rdquo;
                  </p>
                </div>
              </section>
            </div>
          </motion.div>
        )}

        {/* ── TAB 3: CUSTOMIZE GRID (Full Draggable Widget Grid preserved) ── */}
        {activeTab === 'customize' && (
          <motion.div
            key="tab-customize"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(8px)' }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, transform: 'translateY(0px)' }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(-4px)' }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="flex flex-col gap-4"
          >
            <div className="tendly-subtile px-4 py-3 flex items-center justify-between text-[13px] text-muted-foreground">
              <span>Drag tiles to arrange your personal grid. Layout saves automatically.</span>
              <span className="font-medium text-foreground">{editable ? 'Unlocked' : 'Locked'}</span>
            </div>
            <DraggableWidgetGrid
              items={widgets}
              editable={editable}
              onChange={handleWidgetsChange}
              renderItem={(item, size) => renderGridWidget(item as DashboardWidget, size)}
              maxColumns={4}
              cellSize={220}
              gap={16}
              radius={20}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Signature Floating Bottom Pill Toast with Undo ── */}
      <FloatingUndoToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
