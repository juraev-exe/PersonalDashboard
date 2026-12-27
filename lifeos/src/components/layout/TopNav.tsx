// ============================================
// LifeOS — Top Navigation Bar
// Breadcrumb · Live Streak Pill · Search · + New · Origin-Aware Theme Toggle · Alerts
// ============================================

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { getDaysInMonth } from 'date-fns';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Search,
  Bell,
  Sun,
  Moon as MoonIcon,
  Plus,
  Flame,
  Check,
  CheckSquare,
  Timer,
  Repeat,
  DollarSign,
  Plug,
  Calendar,
} from 'lucide-react';
import { useSettingsStore } from '../../stores/settingsStore';
import { useTaskStore } from '../../stores/taskStore';
import { useCalendarStore } from '../../stores/calendarStore';
import { useActivityStreak } from '../../hooks/useActivityStreak';
import { useIsMobile } from '../../hooks/useMediaQuery';
import { navGroups } from './navConfig';
import CommandPalette from './CommandPalette';
import { CREATE_REQUEST } from '../../hooks/useCreateRequest';
import { mergeGoogleEvents } from '../../utils/calendarEvents';

export default function TopNav() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const { today, checkins, current: streak } = useActivityStreak();
  const checkedInMood = checkins[today] ?? null;

  const theme = useSettingsStore((s) => s.theme);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);
  const collapsed = useSettingsStore((s) => s.sidebarCollapsed);
  const sidebarAutoHide = useSettingsStore((s) => s.sidebarAutoHide);
  const openIntegrationsModal = useSettingsStore((s) => s.openIntegrationsModal);

  const tasks = useTaskStore((s) => s.tasks);
  const localEvents = useCalendarStore((s) => s.events);
  const googleEvents = useCalendarStore((s) => s.googleEvents);

  const isMobile = useIsMobile();
  const location = useLocation();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const newMenuRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLDivElement>(null);

  // Global Cmd/Ctrl+K shortcut (instant, no keyboard-initiated animation)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setNewMenuOpen(false);
        setBellOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Outside click closes popovers
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (newMenuRef.current && !newMenuRef.current.contains(e.target as Node)) {
        setNewMenuOpen(false);
      }
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    if (newMenuOpen || bellOpen) {
      document.addEventListener('mousedown', handler);
    }
    return () => document.removeEventListener('mousedown', handler);
  }, [newMenuOpen, bellOpen]);

  // Derive breadcrumb from navGroups
  const breadcrumb = useMemo(() => {
    for (const group of navGroups) {
      for (const item of group.items) {
        const match =
          item.path === '/'
            ? location.pathname === '/'
            : location.pathname === item.path ||
              location.pathname.startsWith(`${item.path}/`);
        if (match) {
          const groupLabel =
            group.title.toLowerCase().includes('core')
              ? 'Workspace'
              : group.title.toLowerCase().includes('planning')
                ? 'Life'
                : 'System';
          return { group: groupLabel, page: item.label };
        }
      }
    }
    return { group: 'Workspace', page: 'Overview' };
  }, [location.pathname]);

  const now = new Date();
  const dayOfMonth = now.getDate();
  const daysInMonth = getDaysInMonth(now);

  const upcomingItems = useMemo(() => {
    const dueToday = tasks
      .filter((t) => t.status !== 'completed' && t.dueDate && t.dueDate <= today)
      .slice(0, 3)
      .map((t) => ({ id: t.id, title: t.title, sub: `Due ${t.dueDate === today ? 'today' : t.dueDate}`, path: '/tasks' }));
    const events = mergeGoogleEvents(localEvents, googleEvents)
      .filter((e) => e.date >= today)
      .sort((a, b) => `${a.date}${a.startTime ?? ''}`.localeCompare(`${b.date}${b.startTime ?? ''}`))
      .slice(0, 2)
      .map((e) => ({ id: e.id, title: e.title, sub: `${e.date}${e.startTime ? ` · ${e.startTime}` : ''}`, path: '/calendar' }));
    return [...dueToday, ...events];
  }, [tasks, localEvents, googleEvents, today]);

  const handleThemeClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    toggleTheme({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
  };

  const leftOffset =
    isMobile || sidebarAutoHide
      ? 0
      : collapsed
        ? 'var(--spacing-sidebar-collapsed)'
        : 'var(--spacing-sidebar)';

  return (
    <>
      <header
        style={{
          height: 'var(--spacing-topnav)',
          position: 'fixed',
          top: 0,
          right: 0,
          left: leftOffset,
          zIndex: 30,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: `env(safe-area-inset-top, 0px) ${isMobile ? 16 : 32}px 0`,
          background: 'color-mix(in srgb, var(--color-bg-primary) 86%, transparent)',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
          borderBottom: '1px solid color-mix(in srgb, var(--color-border) 65%, transparent)',
          transition: 'left 240ms cubic-bezier(0.23, 1, 0.32, 1)',
        }}
      >
        {/* Left: Breadcrumb Trail (matches "Challenge > Home" in video) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 13,
            minWidth: 0,
          }}
        >
          {!isMobile && (
            <>
              <span style={{ color: 'var(--color-text-muted)', fontWeight: 450 }}>{breadcrumb.group}</span>
              <span aria-hidden="true" style={{ color: 'var(--color-text-muted)' }}>›</span>
            </>
          )}
          <span
            style={{
              color: 'var(--color-text-primary)',
              fontWeight: 600,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {breadcrumb.page}
          </span>
        </div>

        {/* Right: Status Pill + Circular Actions + Primary + New Pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 8 : 10 }}>
          {/* Live Streak / Check-in Pill (desktop & tablet) */}
          {!isMobile && (
            <button
              onClick={() => navigate('/')}
              className="tabular-nums active:scale-[0.98]"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '5px 14px 5px 6px',
                borderRadius: 999,
                background: 'var(--color-bg-card)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-text-secondary)',
                fontSize: 12,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
                boxShadow: 'var(--shadow-card)',
                transition: 'border-color 150ms ease, transform 120ms cubic-bezier(0.23, 1, 0.32, 1)',
              }}
            >
              <span
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  background: checkedInMood ? 'var(--color-accent-soft)' : 'var(--color-bg-tertiary)',
                  color: checkedInMood ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {checkedInMood ? <Check size={12} strokeWidth={2.5} /> : <Flame size={12} />}
              </span>
              <span>
                <span className="hidden xl:inline">Day {dayOfMonth} of {daysInMonth} </span>
                <strong style={{ color: 'var(--color-text-primary)', fontWeight: 600 }}>
                  {streak > 0 ? `${streak}-day streak` : 'Fresh start'} ·{' '}
                  {checkedInMood ? 'Checked in' : 'Check in pending'}
                </strong>
              </span>
            </button>
          )}

          {/* Search Button with Keycap */}
          <button
            onClick={() => setSearchOpen(true)}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-full active:scale-[0.97]"
            title="Search or add (Ctrl+K)"
            aria-label="Search or add"
            style={{
              height: isMobile ? 44 : 36,
              minWidth: isMobile ? 44 : undefined,
              justifyContent: 'center',
              background: 'var(--color-bg-card)',
              border: '1px solid var(--color-border)',
              color: 'var(--color-text-secondary)',
              boxShadow: 'var(--shadow-card)',
              cursor: 'pointer',
            }}
          >
            <Search size={isMobile ? 18 : 14} />
            {!isMobile && (
              <span className="flex items-center gap-1 text-[12px] text-muted-foreground pr-0.5">
                <span>Search</span>
                <kbd className="kbd text-[10px] ml-0.5">{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</kbd>
              </span>
            )}
          </button>

          {/* Primary + New Pill with Origin-Aware Popover */}
          <div ref={newMenuRef} style={{ position: 'relative' }}>
            <button
              onClick={() => setNewMenuOpen((v) => !v)}
              className="btn btn-primary active:scale-[0.97]"
              style={{
                height: 36,
                padding: isMobile ? '0 12px' : '0 16px',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              <Plus size={14} strokeWidth={2.5} />
              <span>New</span>
            </button>

            <AnimatePresence>
              {newMenuOpen && (
                <motion.div
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'scale(0.94) translateY(-4px)' }}
                  animate={reduceMotion ? { opacity: 1 } : { opacity: 1, transform: 'scale(1) translateY(0px)' }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'scale(0.95) translateY(-4px)' }}
                  transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 8px)',
                    right: 0,
                    width: 215,
                    transformOrigin: 'top right',
                    background: 'var(--color-bg-card)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 16,
                    boxShadow: '0 14px 36px -10px rgba(14, 24, 16, 0.25)',
                    padding: 6,
                    zIndex: 100,
                  }}
                >
                  {[
                    { label: 'Quick add', icon: Plus, onClick: () => setSearchOpen(true) },
                    { label: 'New task', icon: CheckSquare, onClick: () => navigate('/tasks', CREATE_REQUEST) },
                    { label: 'Start focusing', icon: Timer, onClick: () => navigate('/focus') },
                    { label: 'Habits', icon: Repeat, onClick: () => navigate('/habits') },
                    { label: 'Expense or income', icon: DollarSign, onClick: () => navigate('/finance', CREATE_REQUEST) },
                    { label: 'Connect apps', icon: Plug, onClick: () => openIntegrationsModal() },
                  ].map((action) => {
                    const ActionIcon = action.icon;
                    return (
                      <button
                        key={action.label}
                        onClick={() => {
                          setNewMenuOpen(false);
                          action.onClick();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-foreground hover:bg-[var(--color-bg-hover)] cursor-pointer transition-colors"
                      >
                        <ActionIcon size={14} className="text-muted-foreground" />
                        <span>{action.label}</span>
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Circular Origin-Aware Theme Toggle Button (Moon / Sun) */}
          <button
            onClick={handleThemeClick}
            className="btn btn-icon active:scale-[0.95]"
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            style={{
              background: 'var(--color-bg-card)',
              border: '1px solid var(--color-border)',
              color: 'var(--color-text-secondary)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            {theme === 'dark' ? <Sun size={15} /> : <MoonIcon size={15} />}
          </button>

          {/* Circular Notification Bell with Coral Count Badge */}
          <div ref={bellRef} style={{ position: 'relative' }}>
            <button
              onClick={() => setBellOpen((v) => !v)}
              className="btn btn-icon active:scale-[0.95]"
              aria-label="Upcoming reminders"
              style={{
                position: 'relative',
                background: 'var(--color-bg-card)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-text-secondary)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <Bell size={15} />
              {upcomingItems.length > 0 && (
                <span
                  className="tabular-nums"
                  style={{
                    position: 'absolute',
                    top: -3,
                    right: -3,
                    minWidth: 17,
                    height: 17,
                    padding: '0 4px',
                    borderRadius: 99,
                    background: 'var(--color-status-coral)',
                    color: 'var(--color-white)',
                    fontSize: 10,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '2px solid var(--color-bg-primary)',
                  }}
                >
                  {upcomingItems.length}
                </span>
              )}
            </button>

            <AnimatePresence>
              {bellOpen && (
                <motion.div
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'scale(0.94) translateY(-4px)' }}
                  animate={reduceMotion ? { opacity: 1 } : { opacity: 1, transform: 'scale(1) translateY(0px)' }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'scale(0.95) translateY(-4px)' }}
                  transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 8px)',
                    right: 0,
                    width: 280,
                    transformOrigin: 'top right',
                    background: 'var(--color-bg-card)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 16,
                    boxShadow: '0 14px 36px -10px rgba(14, 24, 16, 0.25)',
                    overflow: 'hidden',
                    zIndex: 100,
                  }}
                >
                  <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                    <span className="section-label">Up next</span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {upcomingItems.length} items
                    </span>
                  </div>
                  <div className="p-2 max-h-64 overflow-y-auto">
                    {upcomingItems.length === 0 ? (
                      <div className="py-6 text-center text-[12.5px] text-muted-foreground">
                        All clear for today.
                      </div>
                    ) : (
                      upcomingItems.map((item) => (
                        <button
                          key={item.id}
                          onClick={() => {
                            setBellOpen(false);
                            navigate(item.path);
                          }}
                          className="w-full text-left flex items-start gap-2.5 p-2.5 rounded-xl hover:bg-[var(--color-bg-hover)] cursor-pointer transition-colors"
                        >
                          <Calendar size={14} className="text-muted-foreground mt-0.5 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium text-foreground truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-muted-foreground mt-0.5">
                              {item.sub}
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      <CommandPalette isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
