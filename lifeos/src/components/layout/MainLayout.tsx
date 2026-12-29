// ============================================
// LifeOS — Main Layout Component
// ============================================

import { useEffect, useLayoutEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import BottomNav from './BottomNav';
import CommandPalette from './CommandPalette';
import { sectionAt } from './navConfig';
import IntegrationsModal from '../IntegrationsModal';
import { FloatingUndoToast } from '../ui/BotanicalPrimitives';
import { useToastStore } from '../../stores/toastStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { usePomodoroStore } from '../../stores/pomodoroStore';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { useIsMobile } from '../../hooks/useMediaQuery';
import { useAutoSync } from '../../hooks/useAutoSync';
import { useHabitAutomation } from '../../hooks/useHabitAutomation';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import './shell.css';

export default function MainLayout() {
  const menuLabels = useSettingsStore((s) => s.menuLabels ?? false);
  const [searchOpen, setSearchOpen] = useState(false);
  const sidebarAutoHide = useSettingsStore((s) => s.sidebarAutoHide);
  const integrationsModalOpen = useSettingsStore((s) => s.integrationsModalOpen);
  const closeIntegrationsModal = useSettingsStore((s) => s.closeIntegrationsModal);
  const isRunning = usePomodoroStore((s) => s.isRunning);
  const toast = useToastStore((s) => s.toast);
  const dismissToast = useToastStore((s) => s.dismiss);
  const isMobile = useIsMobile();
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  useKeyboardShortcuts();
  useAutoSync();
  useHabitAutomation();

  const hideNavigation = location.pathname === '/focus' && isRunning;
  const railClass = isMobile || hideNavigation || sidebarAutoHide ? '' : menuLabels ? ' has-wide-rail' : ' has-rail';

  // On the document, so dialogs outside the page area take the section's colour too.
  const tone = sectionAt(location.pathname)?.tone ?? 'blue';
  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-tone', tone);
  }, [tone]);

  // Ctrl/Cmd+K opens search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--color-bg-primary)' }}>
      {!hideNavigation && !isMobile && <Sidebar onSearch={() => setSearchOpen(true)} />}
      <IntegrationsModal
        isOpen={integrationsModalOpen}
        onClose={closeIntegrationsModal}
      />
      <main className={`app-main${railClass}`} style={hideNavigation ? { padding: 0 } : undefined}>
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            className={hideNavigation ? undefined : 'app-page'}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(6px)' }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, transform: 'translateY(0px)' }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(-4px)' }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>
      {isMobile && !hideNavigation && <BottomNav onSearch={() => setSearchOpen(true)} />}
      <CommandPalette isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      <FloatingUndoToast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
