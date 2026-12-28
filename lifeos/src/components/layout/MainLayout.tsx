// ============================================
// LifeOS — Main Layout Component
// ============================================

import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import BottomNav from './BottomNav';
import TopNav from './TopNav';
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

export default function MainLayout() {
  const collapsed = useSettingsStore((s) => s.sidebarCollapsed);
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
  const showBottomNav = isMobile && !hideNavigation;

  const marginLeft =
    isMobile || hideNavigation || sidebarAutoHide
      ? 0
      : collapsed
        ? 'var(--spacing-sidebar-collapsed)'
        : 'var(--spacing-sidebar)';

  const mainPadding = hideNavigation ? 0 : isMobile ? '16px' : '20px 32px 40px';

  return (
    <div style={{ display: 'flex', minHeight: '100dvh', background: 'var(--color-bg-primary)' }}>
      {!hideNavigation && !isMobile && <Sidebar />}
      <IntegrationsModal
        isOpen={integrationsModalOpen}
        onClose={closeIntegrationsModal}
      />
      <div
        style={{
          flex: 1,
          minWidth: 0,
          marginLeft,
          transition: 'margin-left 240ms cubic-bezier(0.23, 1, 0.32, 1)',
        }}
      >
        {!hideNavigation && <TopNav />}
        <main
          className={showBottomNav ? 'pb-[calc(var(--spacing-bottomnav)+env(safe-area-inset-bottom,0px)+16px)]!' : undefined}
          style={{
            marginTop: hideNavigation ? 0 : 'var(--spacing-topnav)',
            padding: mainPadding,
            minHeight: hideNavigation ? '100dvh' : 'calc(100dvh - var(--spacing-topnav))',
          }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(6px)' }}
              animate={reduceMotion ? { opacity: 1 } : { opacity: 1, transform: 'translateY(0px)' }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(-4px)' }}
              transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      {showBottomNav && <BottomNav />}
      <FloatingUndoToast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
