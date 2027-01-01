// ============================================
// LifeOS — The name in the browser tab
// ============================================

import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { usePomodoroStore } from '../../stores/pomodoroStore';
import { TimerMode } from '../../types';
import { sectionAt } from './navConfig';
import { hasPage } from './pages';

const clock = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

export function pageTitle(pathname: string): string {
  if (!hasPage(pathname)) return 'Page not found - LifeOS';
  const section = sectionAt(pathname);
  return section && section.path !== '/' ? `${section.label} - LifeOS` : 'LifeOS';
}

/** Names the page, or shows the time left while the focus timer runs. Its own component, so only this follows the seconds. */
export default function PageTitle() {
  const page = pageTitle(useLocation().pathname);
  const timer = usePomodoroStore((s) =>
    s.isRunning ? `${clock(s.timeRemaining)}, ${s.mode === TimerMode.FOCUS ? 'Focus' : 'Break'}` : null
  );
  const title = timer ?? page;
  useEffect(() => {
    document.title = title;
  }, [title]);
  return null;
}
