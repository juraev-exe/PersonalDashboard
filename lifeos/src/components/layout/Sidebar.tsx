// ============================================
// LifeOS — Side menu (desktop)
// A slim floating rail of icons, or a wider one with every section named.
// ============================================

import { useEffect, useRef, useState, type FocusEvent, type MouseEvent, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, LayoutGrid, Moon, PanelLeftClose, PanelLeftOpen, Plus, Search, Settings, Sun } from 'lucide-react';
import { useToday } from '../../hooks/useToday';
import { useHabitStore } from '../../stores/habitStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useTaskStore } from '../../stores/taskStore';
import { isActivePath, navGroups, railNav, type NavItem } from './navConfig';
import { NewPanel, SectionsPanel, UpNextPanel } from './MenuPanels';
import { useUpNext } from './useUpNext';

type Panel = 'new' | 'sections' | 'next';

export default function Sidebar({ onSearch }: { onSearch: () => void }) {
  const wide = useSettingsStore((s) => s.menuLabels ?? false);
  const autoHide = useSettingsStore((s) => s.sidebarAutoHide);
  const theme = useSettingsStore((s) => s.theme);
  const { toggleTheme, updateSettings } = useSettingsStore.getState();

  const { pathname } = useLocation();
  const navigate = useNavigate();
  const today = useToday();
  const openTasks = useTaskStore((s) => s.tasks.filter((t) => t.status !== 'completed').length);
  const openHabits = useHabitStore((s) => {
    const done = new Set(s.logs.filter((l) => l.date === today && l.completed).map((l) => l.habitId));
    return s.habits.filter((h) => !h.archived && !done.has(h.id)).length;
  });
  const upNext = useUpNext();

  const ref = useRef<HTMLElement>(null);
  const [panel, setPanel] = useState<{ name: Panel; top: number } | null>(null);
  const [tip, setTip] = useState<{ text: string; top: number } | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => setPanel(null), [pathname]);

  useEffect(() => {
    if (!panel) return;
    const outside = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setPanel(null);
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setPanel(null);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [panel]);

  /** How far down the menu a button sits, so its label or panel opens next to it. */
  const topOf = (el: Element) => el.getBoundingClientRect().top - ref.current!.getBoundingClientRect().top;
  const open = (name: Panel) => (e: MouseEvent<HTMLButtonElement>) => {
    const top = topOf(e.currentTarget);
    setTip(null);
    setPanel((p) => (p?.name === name ? null : { name, top }));
  };
  const showTip = (e: MouseEvent | FocusEvent) => {
    const el = (e.target as Element).closest('[data-tip]');
    setTip(el && !wide ? { text: el.getAttribute('data-tip')!, top: topOf(el) + el.clientHeight / 2 } : null);
  };

  const count = (path: string) => (path === '/tasks' ? openTasks : path === '/habits' ? openHabits : 0);

  const link = ({ path, label, icon: Icon, tone }: NavItem) => {
    const left = count(path);
    return (
      <button
        key={path}
        type="button"
        className="rail-btn"
        data-tone={tone}
        data-tip={left ? `${label}, ${left} to do` : label}
        aria-label={left ? `${label}, ${left} to do` : label}
        aria-current={isActivePath(pathname, path) ? 'page' : undefined}
        onClick={() => navigate(path)}
      >
        <Icon size={20} />
        {wide && <span className="flex-1 truncate">{label}</span>}
        {left > 0 && (wide ? <span className="rail-count">{left}</span> : <span className="rail-dot" />)}
      </button>
    );
  };

  const tool = (label: string, icon: ReactNode, onClick: (e: MouseEvent<HTMLButtonElement>) => void, extra: { expanded?: boolean; active?: boolean; dot?: boolean; count?: number } = {}) => (
    <button
      type="button"
      className="rail-btn"
      data-tip={label}
      aria-label={label}
      aria-expanded={extra.expanded}
      aria-current={extra.active ? 'page' : undefined}
      onClick={onClick}
    >
      {icon}
      {wide && <span className="flex-1 truncate">{label}</span>}
      {extra.dot && (wide ? <span className="rail-count">{extra.count}</span> : <span className="rail-dot" />)}
    </button>
  );

  const elsewhere = !railNav.some((i) => isActivePath(pathname, i.path)) && !isActivePath(pathname, '/settings');

  return (
    <>
      {autoHide && <div className="menu-edge" onMouseEnter={() => setShown(true)} />}
      <nav
        ref={ref}
        aria-label="Menu"
        className={`rail${wide ? ' is-wide' : ''}${autoHide ? ' menu-hides' : ''}${shown || panel ? ' is-shown' : ''}`}
        onMouseOver={showTip}
        onFocus={showTip}
        onBlur={() => setTip(null)}
        onMouseLeave={() => { setTip(null); setShown(false); }}
      >
        <button type="button" className="rail-new" data-tip="New" aria-label="New" aria-expanded={panel?.name === 'new'} onClick={open('new')}>
          <Plus size={22} />
          {wide && <span>New</span>}
        </button>
        {tool('Search', <Search size={20} />, onSearch)}

        <div className="rail-list">
          {wide
            ? navGroups.map((group) => (
              <div key={group.title} role="group" aria-label={group.title}>
                <p className="rail-title">{group.title}</p>
                {group.items.map(link)}
              </div>
            ))
            : railNav.map(link)}
          {!wide && tool('All sections', <LayoutGrid size={20} />, open('sections'), { expanded: panel?.name === 'sections', active: elsewhere })}
        </div>

        {tool('Up next', <Bell size={20} />, open('next'), { expanded: panel?.name === 'next', dot: upNext.length > 0, count: upNext.length })}
        {tool(theme === 'dark' ? 'Light mode' : 'Dark mode', theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />, (e) => {
          const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
          toggleTheme({ x: left + width / 2, y: top + height / 2 });
        })}
        {!wide && tool('Settings', <Settings size={20} />, () => navigate('/settings'), { active: isActivePath(pathname, '/settings') })}
        {tool(wide ? 'Icons only' : 'Show names', wide ? <PanelLeftClose size={20} /> : <PanelLeftOpen size={20} />, () => { setTip(null); updateSettings({ menuLabels: !wide }); })}

        {tip && !panel && <span className="rail-tip" style={{ top: tip.top }}>{tip.text}</span>}

        {panel && (
          <div
            className="rail-panel"
            role="dialog"
            aria-label={panel.name === 'new' ? 'New' : panel.name === 'next' ? 'Up next' : 'All sections'}
            style={panel.name === 'next' ? { bottom: 0 } : panel.name === 'sections' ? { bottom: 0, width: 440 } : { top: panel.top }}
          >
            {panel.name !== 'new' && <h2 className="card-title px-2.5 pt-1.5 pb-3">{panel.name === 'next' ? 'Up next' : 'All sections'}</h2>}
            {panel.name === 'new' && <NewPanel onSearch={onSearch} onDone={() => setPanel(null)} />}
            {panel.name === 'next' && <UpNextPanel items={upNext} onDone={() => setPanel(null)} />}
            {panel.name === 'sections' && <SectionsPanel onDone={() => setPanel(null)} />}
          </div>
        )}
      </nav>
    </>
  );
}
