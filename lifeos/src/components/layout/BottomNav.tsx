// ============================================
// LifeOS — Bottom bar (phones)
// ============================================

import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Moon, Plus, Search, Sun, X } from 'lucide-react';
import { useSettingsStore } from '../../stores/settingsStore';
import { isActivePath, moreNavIcon as MoreIcon, primaryMobileNav, secondaryNavGroups, type NavItem } from './navConfig';
import { NewPanel, SectionsPanel, UpNextPanel } from './MenuPanels';
import { useUpNext } from './useUpNext';
import './shell.css';

type Sheet = 'new' | 'more';

export default function BottomNav({ onSearch = () => {} }: { onSearch?: () => void }) {
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const theme = useSettingsStore((s) => s.theme);
  const upNext = useUpNext();
  const close = () => setSheet(null);

  useEffect(close, [pathname]);

  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheet]);

  const inMore = secondaryNavGroups.flatMap((g) => g.items).find((i) => isActivePath(pathname, i.path));

  const tab = ({ path, label, icon: Icon, tone }: NavItem) => (
    <button
      key={path}
      type="button"
      className="dock-btn"
      data-tone={tone}
      aria-current={isActivePath(pathname, path) ? 'page' : undefined}
      onClick={() => navigate(path)}
    >
      <Icon size={21} />
      {label}
    </button>
  );

  return (
    <>
      {/* Two AnimatePresence blocks rather than one wrapping a Fragment:
          AnimatePresence only tracks keyed element children, and a Fragment
          child leaves its contents stuck at their `initial` values. */}
      <AnimatePresence>
        {sheet && (
          <motion.div key="back" className="sheet-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} onClick={close} />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {sheet && (
          <motion.div
            key="sheet"
            className="sheet"
            role="dialog"
            aria-label={sheet === 'new' ? 'New' : 'All sections'}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
          >
            <div className="flex items-center justify-between gap-3 pl-2.5 pb-3">
              <h2 className="card-title" style={{ fontSize: 27 }}>{sheet === 'new' ? 'New' : 'All sections'}</h2>
              <button type="button" className="btn btn-ghost btn-icon" aria-label="Close" onClick={close}><X size={20} /></button>
            </div>
            {sheet === 'new' ? (
              <NewPanel onSearch={onSearch} onDone={close} />
            ) : (
              <div className="flex flex-col gap-5">
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" className="btn btn-secondary" onClick={() => { close(); onSearch(); }}><Search size={17} /> Search</button>
                  <button type="button" className="btn btn-secondary" onClick={() => useSettingsStore.getState().toggleTheme()}>
                    {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />} {theme === 'dark' ? 'Light mode' : 'Dark mode'}
                  </button>
                </div>
                <SectionsPanel groups={secondaryNavGroups} onDone={close} />
                {upNext.length > 0 && (
                  <div>
                    <p className="px-2.5 pb-1 text-[12px] font-medium text-muted-foreground">Up next</p>
                    <UpNextPanel items={upNext} onDone={close} />
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <nav aria-label="Primary" className="dock">
        {primaryMobileNav.slice(0, 2).map(tab)}
        <button type="button" className="dock-new" aria-label="New" aria-expanded={sheet === 'new'} onClick={() => setSheet((s) => (s === 'new' ? null : 'new'))}>
          <Plus size={24} />
        </button>
        {primaryMobileNav.slice(2).map(tab)}
        <button
          type="button"
          className="dock-btn"
          data-tone={inMore?.tone}
          aria-current={inMore ? 'page' : undefined}
          aria-expanded={sheet === 'more'}
          onClick={() => setSheet((s) => (s === 'more' ? null : 'more'))}
        >
          <MoreIcon size={21} />
          More
        </button>
      </nav>
    </>
  );
}
