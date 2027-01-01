// ============================================
// LifeOS — Main Layout Component
// ============================================

import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import BottomNav from './BottomNav';
import CommandPalette from './CommandPalette';
import PagePager from './PagePager';
import { barTabs, toneAt } from './navConfig';
import IntegrationsModal from '../IntegrationsModal';
import { FloatingUndoToast } from '../ui/BotanicalPrimitives';
import { useToastStore } from '../../stores/toastStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { usePomodoroStore } from '../../stores/pomodoroStore';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { useIsMobile } from '../../hooks/useMediaQuery';
import { useAutoSync } from '../../hooks/useAutoSync';
import { useHabitAutomation } from '../../hooks/useHabitAutomation';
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
  const chosenTabs = useSettingsStore((s) => s.barTabs);
  const order = useMemo(() => barTabs(chosenTabs).map((t) => t.path), [chosenTabs]);
  useKeyboardShortcuts();
  useAutoSync();
  useHabitAutomation();

  const hideNavigation = location.pathname === '/focus' && isRunning;
  const railClass = isMobile || hideNavigation || sidebarAutoHide ? '' : menuLabels ? ' has-wide-rail' : ' has-rail';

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
    // Not on the document itself: changing it there restyles everything, right when a page starts to slide.
    <div data-tone={toneAt(location.pathname)} style={{ minHeight: '100dvh', background: 'var(--color-bg-primary)' }}>
      {!hideNavigation && !isMobile && <Sidebar onSearch={() => setSearchOpen(true)} />}
      <IntegrationsModal
        isOpen={integrationsModalOpen}
        onClose={closeIntegrationsModal}
      />
      <PagePager order={order} phone={isMobile} bare={hideNavigation ? '/focus' : null} railClass={railClass} />
      {isMobile && !hideNavigation && <BottomNav onSearch={() => setSearchOpen(true)} />}
      <CommandPalette isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      <FloatingUndoToast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
