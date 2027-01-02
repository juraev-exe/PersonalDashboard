// ============================================
// LifeOS — Floating bottom bar (phones)
// ============================================

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Moon, Plus, Search, SlidersHorizontal, Sun, X } from 'lucide-react';
import { tabDrag } from '../../lib/tabDrag';
import { buzz } from '../../services/haptics';
import { useSettingsStore } from '../../stores/settingsStore';
import { Grip, useSheetDrag } from '../ui/sheet';
import BarOptions from './BarOptions';
import { barTabs, groupsOutsideBar, isActivePath, moreNavIcon as MoreIcon, sectionAt, type NavItem } from './navConfig';
import { NewPanel, SectionsPanel, UpNextPanel } from './MenuPanels';
import { useUpNext } from './useUpNext';
import './shell.css';

type SheetName = 'new' | 'more' | 'bar';
const TITLES: Record<SheetName, string> = { new: 'New', more: 'All sections', bar: 'Bottom bar' };

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { panel, handle } = useSheetDrag(onClose);
  return (
    <motion.div
      className="sheet"
      role="dialog"
      aria-label={title}
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
      {...panel}
    >
      <div {...handle}>
        <Grip />
        <div className="flex items-center justify-between gap-3 pl-6 pr-3.5 pb-3">
          <h2 className="card-title" style={{ fontSize: 22 }}>{title}</h2>
          <button type="button" className="btn btn-ghost btn-icon" aria-label="Close" onClick={onClose}><X size={20} /></button>
        </div>
      </div>
      {/* Keyed, so other content starts at its top. */}
      <div key={title} className="sheet-body">{children}</div>
    </motion.div>
  );
}

/** The highlight behind the current tab. While a page is swiped it goes along with the finger. */
function useHighlight(active: string) {
  const bar = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const place = () => {
      const button = (tab: string | null) => bar.current?.querySelector<HTMLElement>(`[data-tab="${tab}"]`);
      const from = button(active);
      if (!mark.current || !from) return;
      const { to, progress, held } = tabDrag.getState();
      const next = button(to) ?? from;
      const between = (a: number, b: number) => a + (b - a) * (to ? progress : 0);
      const near = progress > 0.5 ? next : from;
      mark.current.dataset.tone = near.dataset.tone ?? 'brand';
      // The first time there is nothing to slide from.
      mark.current.classList.toggle('is-held', held || !mark.current.style.width);
      mark.current.style.width = `${between(from.offsetWidth, next.offsetWidth)}px`;
      mark.current.style.transform = `translateX(${between(from.offsetLeft, next.offsetLeft)}px)`;
    };
    place();
    const stop = tabDrag.subscribe(place);
    const size = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    // The buttons too: picking other tabs or hiding the names changes them, not the bar.
    if (bar.current) [bar.current, ...bar.current.querySelectorAll('[data-tab]')].forEach((el) => size?.observe(el));
    return () => {
      stop();
      size?.disconnect();
    };
  });

  return { bar, mark };
}

export default function BottomNav({ onSearch = () => {} }: { onSearch?: () => void }) {
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const theme = useSettingsStore((s) => s.theme);
  const chosen = useSettingsStore((s) => s.barTabs);
  const iconsOnly = useSettingsStore((s) => s.barIconsOnly ?? false);
  const tabs = useMemo(() => barTabs(chosen), [chosen]);
  const upNext = useUpNext();
  const close = () => setSheet(null);

  useEffect(close, [pathname]);

  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheet]);

  const current = tabs.find((t) => isActivePath(pathname, t.path));
  const outside = current ? undefined : sectionAt(pathname);
  const { bar, mark } = useHighlight(current?.path ?? 'more');

  const toggle = (name: 'new' | 'more') => {
    buzz();
    setSheet((s) => (s === name || (s === 'bar' && name === 'more') ? null : name));
  };

  const go = (path: string) => {
    buzz();
    close();
    if (path === pathname) window.scrollTo({ top: 0, behavior: 'smooth' });
    else void navigate(path);
  };

  const tab = ({ path, label, icon: Icon, tone }: NavItem) => (
    <button
      key={path}
      type="button"
      className="dock-btn"
      data-tab={path}
      data-tone={tone}
      aria-label={iconsOnly ? label : undefined}
      aria-current={path === current?.path ? 'page' : undefined}
      onClick={() => go(path)}
    >
      <Icon size={iconsOnly ? 23 : 21} />
      {!iconsOnly && <span>{label}</span>}
    </button>
  );
  const half = Math.ceil(tabs.length / 2);

  return (
    <>
      {/* Two AnimatePresence blocks rather than one wrapping a Fragment:
          AnimatePresence only tracks keyed element children, and a Fragment
          child leaves its contents stuck at their `initial` values. */}
      <AnimatePresence>
        {sheet && (
          <motion.div key="back" className="sheet-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={close} />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {sheet && (
          <Sheet key="sheet" title={TITLES[sheet]} onClose={close}>
            {sheet === 'new' && <NewPanel onSearch={onSearch} onDone={close} />}
            {sheet === 'bar' && <BarOptions tabs={tabs} />}
            {sheet === 'more' && (
              <div className="flex flex-col gap-5">
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" className="btn btn-secondary" onClick={() => { close(); onSearch(); }}><Search size={17} /> Search</button>
                  <button type="button" className="btn btn-secondary" onClick={() => useSettingsStore.getState().toggleTheme()}>
                    {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />} {theme === 'dark' ? 'Light mode' : 'Dark mode'}
                  </button>
                </div>
                <SectionsPanel groups={groupsOutsideBar(tabs)} onDone={close} />
                <button type="button" className="btn btn-secondary" onClick={() => setSheet('bar')}><SlidersHorizontal size={17} /> Change the bottom bar</button>
                {upNext.length > 0 && (
                  <div>
                    <p className="px-2.5 pb-1 text-[12px] font-medium text-muted-foreground">Up next</p>
                    <UpNextPanel items={upNext} onDone={close} />
                  </div>
                )}
              </div>
            )}
          </Sheet>
        )}
      </AnimatePresence>

      <nav aria-label="Primary" className={`dock${sheet ? ' is-over' : ''}`}>
        <div ref={bar} className="dock-bar">
          <span ref={mark} className="dock-on" aria-hidden="true" />
          <div className="dock-side">{tabs.slice(0, half).map(tab)}</div>
          <button type="button" className="dock-new" aria-label="New" aria-expanded={sheet === 'new'} onClick={() => toggle('new')}>
            <Plus size={24} />
          </button>
          <div className="dock-side">
            {tabs.slice(half).map(tab)}
            <button
              type="button"
              className="dock-btn"
              data-tab="more"
              data-tone={outside?.tone ?? 'slate'}
              aria-label={iconsOnly ? 'More' : undefined}
              aria-current={outside ? 'page' : undefined}
              aria-expanded={sheet === 'more' || sheet === 'bar'}
              onClick={() => toggle('more')}
            >
              <MoreIcon size={iconsOnly ? 23 : 21} />
              {!iconsOnly && <span>More</span>}
            </button>
          </div>
        </div>
      </nav>
    </>
  );
}
