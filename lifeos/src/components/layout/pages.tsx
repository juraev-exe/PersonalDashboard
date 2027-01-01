// ============================================
// LifeOS — Every page and its address
// ============================================

import { lazy, Suspense, useState, type ComponentType, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import DashboardPage from '../../pages/DashboardPage';

function PageSpinner() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
      <div
        style={{
          width: 24, height: 24, borderRadius: '50%',
          border: '2.5px solid var(--color-border-light)',
          borderTopColor: 'var(--color-accent)',
          animation: 'spin 0.8s linear infinite',
        }}
      />
    </div>
  );
}

type Load = () => Promise<{ default: ComponentType }>;
const loaders = new Map<string, Load>();

/** A page in its own file, so the app starts without it. */
function later(path: string, load: Load): ReactNode {
  let ready: ComponentType | undefined;
  const get: Load = async () => {
    const file = await load();
    ready = file.default;
    return file;
  };
  loaders.set(path, get);
  const Lazy = lazy(get);
  // Once loaded it shows at once. `lazy` alone shows the spinner for a moment, also when the file is there.
  const Page = () => {
    const [Now] = useState<ComponentType>(() => ready ?? Lazy);
    return <Now />;
  };
  return <Suspense fallback={<PageSpinner />}><Page /></Suspense>;
}

const pages: Record<string, ReactNode> = {
  '/': <DashboardPage />,
  // The start file itself, in case a browser or an installed app opens it by name.
  '/index.html': <Navigate to="/" replace />,
  '/pomodoro': <Navigate to="/focus" replace />,
  '/focus': later('/focus', () => import('../../pages/FocusPage')),
  '/tasks': later('/tasks', () => import('../../pages/TasksPage')),
  '/day': later('/day', () => import('../../pages/MyDayPage')),
  '/habits': later('/habits', () => import('../../pages/HabitsPage')),
  '/prayers': later('/prayers', () => import('../../pages/PrayersPage')),
  '/projects': later('/projects', () => import('../../pages/ProjectsPage')),
  '/calendar': later('/calendar', () => import('../../pages/CalendarPage')),
  '/notes': later('/notes', () => import('../../pages/NotesPage')),
  '/journal': later('/journal', () => import('../../pages/JournalPage')),
  '/review': later('/review', () => import('../../pages/WeeklyReviewPage')),
  '/goals': later('/goals', () => import('../../pages/GoalsPage')),
  '/analytics': later('/analytics', () => import('../../pages/AnalyticsPage')),
  '/settings': later('/settings', () => import('../../pages/SettingsPage')),
  '/finance': later('/finance', () => import('../../pages/FinancePage')),
  '/detox': later('/detox', () => import('../../pages/DetoxPage')),
  '/widget-demo': later('/widget-demo', () => import('../ui/demo')),
};

const notFound = later('not-found', () => import('../../pages/NotFoundPage'));

const named = (path: string): ReactNode | undefined => pages[path.replace(/(.)\/+$/, '$1')];
export const hasPage = (path: string): boolean => named(path) !== undefined;
export const pageAt = (path: string): ReactNode => named(path) ?? notFound;

/** Fetches a page before it is needed, so there is something to show under the finger. */
export const preloadPage = (path: string): void => {
  // Offline it stays on the spinner, and opening the page tries again.
  loaders.get(path)?.().catch(() => {});
};
