// ============================================
// LifeOS — Evergreen Botanical Sidebar
// Mirrors the reference video's deep forest sidebar + warm cream active pill
// ============================================

import React, { useState, useMemo } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { format, getDaysInMonth } from 'date-fns';
import { useSettingsStore } from '../../stores/settingsStore';
import { useNotionReady } from '../../stores/notionConnectionStore';
import { useAuthStore } from '../../stores/authStore';
import { useTaskStore } from '../../stores/taskStore';
import { useHabitStore } from '../../stores/habitStore';
import { useProStore } from '../../stores/proStore';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, LogOut, Pin, Plug, Zap, Leaf } from 'lucide-react';
import { useToday } from '../../hooks/useToday';
import { navGroups } from './navConfig';

export default function Sidebar() {
  const collapsed = useSettingsStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useSettingsStore((s) => s.toggleSidebar);
  const sidebarAutoHide = useSettingsStore((s) => s.sidebarAutoHide);
  const toggleSidebarAutoHide = useSettingsStore((s) => s.toggleSidebarAutoHide);
  const openIntegrationsModal = useSettingsStore((s) => s.openIntegrationsModal);
  const [hoverActive, setHoverActive] = useState(false);
  const reduceMotion = useReducedMotion();

  const notionReady = useNotionReady();
  const microsoftAccessToken = useSettingsStore((s) => s.microsoftAccessToken);

  const tasks = useTaskStore((s) => s.tasks);
  const habits = useHabitStore((s) => s.habits);
  const habitLogs = useHabitStore((s) => s.logs);
  const today = useToday();
  const pendingTasksCount = useMemo(
    () => tasks.filter((t) => t.status !== 'completed').length,
    [tasks]
  );
  const openHabitsCount = useMemo(
    () =>
      habits.filter(
        (h) => !h.archived && !habitLogs.some((l) => l.habitId === h.id && l.date === today && l.completed)
      ).length,
    [habits, habitLogs, today]
  );

  const user = useAuthStore((s) => s.user);
  const isGuest = useAuthStore((s) => s.isGuest);
  const signOut = useAuthStore((s) => s.signOut);
  const isPro = useProStore((s) => s.isPro());
  const location = useLocation();
  const navigate = useNavigate();

  const now = new Date();
  const dayOfMonth = now.getDate();
  const daysInMonth = getDaysInMonth(now);
  const daysLeft = Math.max(0, daysInMonth - dayOfMonth);
  const monthLabel = format(now, 'MMMM yyyy');

  const displayName = isGuest ? 'Guest User' : user?.name || 'Personal OS';
  const initials = useMemo(() => {
    const parts = displayName.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return displayName.slice(0, 2).toUpperCase() || 'LO';
  }, [displayName]);

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  const hasActiveIntegrations = Boolean(notionReady || microsoftAccessToken);

  return (
    <>
      {sidebarAutoHide && (
        <div
          className="sidebar-trigger-zone"
          onMouseEnter={() => setHoverActive(true)}
          onMouseLeave={() => setHoverActive(false)}
        >
          <div className="sidebar-trigger-strip" />
        </div>
      )}

      <aside
        onMouseEnter={() => sidebarAutoHide && setHoverActive(true)}
        onMouseLeave={() => sidebarAutoHide && setHoverActive(false)}
        className={sidebarAutoHide ? `sidebar-autohide ${hoverActive ? 'hover-active' : ''}` : ''}
        style={{
          width: collapsed ? 'var(--spacing-sidebar-collapsed)' : 'var(--spacing-sidebar)',
          height: '100vh',
          maxHeight: '100vh',
          position: 'fixed',
          left: 0,
          top: 0,
          bottom: 0,
          zIndex: 40,
          display: 'flex',
          flexDirection: 'column',
          transition: 'width 240ms cubic-bezier(0.23, 1, 0.32, 1), transform 300ms cubic-bezier(0.23, 1, 0.32, 1)',
          background: 'var(--color-sidebar-bg)',
          borderRight: '1px solid var(--color-sidebar-border)',
          overflow: 'hidden',
          boxSizing: 'border-box',
        }}
      >
        {/* Brand Header (Matches Tendly sprout emblem + title + subtitle + collapse button) */}
        <div
          style={{
            height: 70,
            minHeight: 70,
            padding: collapsed ? '0 12px' : '0 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'space-between',
            gap: 10,
            flexShrink: 0,
          }}
        >
          <div
            onClick={() => navigate('/')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 11,
              cursor: 'pointer',
              minWidth: 0,
            }}
          >
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 11,
                background: 'rgba(255, 255, 255, 0.1)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                color: 'var(--color-evergreen-ink-soft)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Leaf size={17} />
            </div>
            {!collapsed && (
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span
                    className="font-display"
                    style={{
                      fontSize: 16,
                      fontWeight: 700,
                      letterSpacing: '-0.025em',
                      color: 'var(--color-evergreen-ink)',
                      lineHeight: 1.15,
                    }}
                  >
                    LifeOS
                  </span>
                  {isPro && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        fontSize: 9.5,
                        fontWeight: 600,
                        padding: '1px 6px',
                        borderRadius: 6,
                        background: 'rgba(194, 212, 166, 0.16)',
                        border: '1px solid rgba(194, 212, 166, 0.28)',
                        color: 'var(--color-evergreen-muted)',
                      }}
                    >
                      <Zap size={8} />
                      Pro
                    </span>
                  )}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    color: 'var(--color-sidebar-muted)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    marginTop: 1,
                  }}
                >
                  {monthLabel}
                </div>
              </div>
            )}
          </div>

          {!collapsed && (
            <button
              onClick={toggleSidebar}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                background: 'rgba(255, 255, 255, 0.07)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                color: 'rgba(240, 245, 238, 0.72)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
                transition: 'background-color 150ms ease, color 150ms ease, transform 120ms ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.13)';
                e.currentTarget.style.color = '#FFFFFF';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.07)';
                e.currentTarget.style.color = 'rgba(240, 245, 238, 0.72)';
              }}
            >
              <ChevronLeft size={14} />
            </button>
          )}
        </div>

        {/* Navigation Groups with Gliding Active Cream Pill */}
        <nav
          className="custom-scrollbar"
          style={{
            flex: 1,
            minHeight: 0,
            padding: collapsed ? '6px 10px 12px' : '4px 12px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            overflowY: 'auto',
            overflowX: 'hidden',
          }}
        >
          {navGroups.map((group) => (
            <div key={group.title} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {!collapsed && (
                <div
                  style={{
                    padding: '6px 12px 4px',
                    fontSize: 11,
                    fontWeight: 500,
                    color: 'var(--color-sidebar-muted)',
                    letterSpacing: 'normal',
                  }}
                >
                  {group.title}
                </div>
              )}
              {group.items.map((item) => {
                const isActive =
                  item.path === '/'
                    ? location.pathname === '/'
                    : location.pathname === item.path ||
                      location.pathname.startsWith(`${item.path}/`);
                const Icon = item.icon;
                const badgeCount =
                  item.path === '/tasks'
                    ? pendingTasksCount
                    : item.path === '/habits'
                      ? openHabitsCount
                      : 0;

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    className={`sidebar-evergreen-link ${isActive ? 'active' : ''}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: collapsed ? '9px 0' : '8px 12px',
                      justifyContent: collapsed ? 'center' : 'flex-start',
                      borderRadius: 12,
                      textDecoration: 'none',
                      fontSize: 13.5,
                      fontWeight: isActive ? 600 : 450,
                      color: isActive
                        ? 'var(--color-sidebar-pill-text)'
                        : 'var(--color-sidebar-text)',
                      position: 'relative',
                      zIndex: 1,
                    }}
                    title={collapsed ? item.label : undefined}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="sidebar-active-cream-pill"
                        transition={
                          reduceMotion
                            ? { duration: 0.1 }
                            : { type: 'spring', bounce: 0, duration: 0.34 }
                        }
                        style={{
                          position: 'absolute',
                          inset: 0,
                          borderRadius: 12,
                          background: 'var(--color-sidebar-pill)',
                          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.14)',
                          zIndex: -1,
                        }}
                      />
                    )}
                    <Icon
                      size={16}
                      style={{
                        flexShrink: 0,
                        color: isActive
                          ? 'var(--color-sidebar-pill-text)'
                          : 'rgba(232, 240, 230, 0.72)',
                      }}
                    />
                    {!collapsed && (
                      <>
                        <span
                          style={{
                            flex: 1,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {item.label}
                        </span>
                        {badgeCount > 0 && (
                          <span
                            className="tabular-nums"
                            style={{
                              minWidth: 20,
                              height: 20,
                              padding: '0 6px',
                              borderRadius: 99,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 11,
                              fontWeight: 600,
                              background: isActive
                                ? 'var(--color-sidebar-bg)'
                                : 'rgba(255, 255, 255, 0.14)',
                              color: isActive ? 'var(--color-evergreen-ink)' : 'var(--color-evergreen-badge-text)',
                            }}
                          >
                            {badgeCount}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}

              {/* Sync & Data inside SYSTEM group */}
              {group.title === 'SYSTEM' && (
                <button
                  onClick={openIntegrationsModal}
                  className="sidebar-evergreen-link"
                  title="Notion & Microsoft To Do Sync"
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: collapsed ? '9px 0' : '8px 12px',
                    justifyContent: collapsed ? 'center' : 'flex-start',
                    borderRadius: 12,
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: 13.5,
                    color: 'var(--color-sidebar-text)',
                    fontWeight: 450,
                  }}
                >
                  <Plug
                    size={16}
                    style={{
                      flexShrink: 0,
                      color: hasActiveIntegrations ? 'var(--color-evergreen-subtle)' : 'rgba(232, 240, 230, 0.72)',
                    }}
                  />
                  {!collapsed && (
                    <>
                      <span style={{ flex: 1, textAlign: 'left', whiteSpace: 'nowrap' }}>
                        Sync &amp; Data
                      </span>
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          background: hasActiveIntegrations
                            ? '#C2D4A6'
                            : 'rgba(255, 255, 255, 0.25)',
                        }}
                      />
                    </>
                  )}
                </button>
              )}
            </div>
          ))}

          {/* Subtle Upgrade CTA for free non-guest users */}
          {!isPro && !collapsed && !isGuest && (
            <button
              onClick={() => navigate('/pricing')}
              style={{
                marginTop: 4,
                width: '100%',
                padding: '9px 12px',
                borderRadius: 12,
                border: '1px solid rgba(194, 212, 166, 0.28)',
                background: 'rgba(194, 212, 166, 0.1)',
                color: 'var(--color-evergreen-active)',
                fontSize: 12.5,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                transition: 'background-color 150ms ease, transform 120ms ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(194, 212, 166, 0.18)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(194, 212, 166, 0.1)';
              }}
            >
              <Zap size={13} />
              Upgrade to Pro
            </button>
          )}
        </nav>

        {/* Bottom User Profile Pill Card (Matches Tendly bottom-left user card) */}
        <div
          style={{
            padding: collapsed ? '10px 8px 14px' : '10px 12px 14px',
            borderTop: '1px solid var(--color-sidebar-border)',
            flexShrink: 0,
          }}
        >
          {!collapsed ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '9px 10px',
                borderRadius: 14,
                background: 'var(--color-sidebar-surface)',
                border: '1px solid var(--color-sidebar-border)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: '50%',
                    background: 'var(--color-evergreen-paper)',
                    color: 'var(--color-evergreen-deep)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 11,
                    fontWeight: 700,
                    flexShrink: 0,
                    letterSpacing: '-0.01em',
                  }}
                >
                  {initials}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 12.5,
                      fontWeight: 600,
                      color: 'var(--color-evergreen-ink)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      lineHeight: 1.2,
                    }}
                  >
                    {displayName}
                  </div>
                  <div
                    className="tabular-nums"
                    style={{
                      fontSize: 10.5,
                      color: 'var(--color-sidebar-muted)',
                      whiteSpace: 'nowrap',
                      marginTop: 1,
                    }}
                  >
                    Day {dayOfMonth} · {daysLeft} to go
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
                <button
                  onClick={toggleSidebarAutoHide}
                  title={sidebarAutoHide ? 'Pin sidebar' : 'Auto-hide sidebar'}
                  aria-label={sidebarAutoHide ? 'Pin sidebar' : 'Auto-hide sidebar'}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: sidebarAutoHide ? 'var(--color-evergreen-subtle)' : 'rgba(235, 242, 232, 0.55)',
                    cursor: 'pointer',
                    padding: 5,
                    borderRadius: 6,
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  <Pin
                    size={13}
                    style={{ transform: sidebarAutoHide ? 'rotate(0deg)' : 'rotate(45deg)' }}
                  />
                </button>
                <button
                  onClick={handleLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'rgba(235, 242, 232, 0.55)',
                    cursor: 'pointer',
                    padding: 5,
                    borderRadius: 6,
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  <LogOut size={13} />
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={toggleSidebar}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              style={{
                width: '100%',
                height: 36,
                borderRadius: 10,
                background: 'var(--color-sidebar-surface)',
                border: '1px solid var(--color-sidebar-border)',
                color: 'var(--color-evergreen-sage)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ChevronRight size={15} />
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
