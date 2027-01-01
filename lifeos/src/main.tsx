import React, { useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LucideProvider } from 'lucide-react';
import MainLayout from './components/layout/MainLayout';
import OfflineIndicator from './components/layout/OfflineIndicator';
import ErrorBoundary from './components/ErrorBoundary';
import { useInitData } from './hooks/useInitData';
import { useReminders } from './hooks/useReminders';
import { useFocusTimerEngine } from './hooks/useFocusTimerEngine';
import { useAuthStore } from './stores/authStore';
import { keepDevicesInSync } from './stores/deviceSyncStore';
import { keepAccountData } from './services/accountData';
import { refreshAndroidPermission } from './services/notifications';
import { isAndroidApp } from './services/platform';
import '@fontsource-variable/geist/index.css';
import '@fontsource-variable/jetbrains-mono/index.css';
import '@fontsource/instrument-serif/index.css';
import './index.css';

// Before the stores load and before anything syncs.
keepAccountData();

if (isAndroidApp) {
  void import('./services/androidApp').then(({ setUpAndroidApp }) => setUpAndroidApp());
  void refreshAndroidPermission();
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function App() {
  const watchConnection = useAuthStore((s) => s.watchConnection);

  // Load everything saved in this browser
  useInitData();

  // Runs the focus timer on every page, and resumes it after a reload
  useFocusTimerEngine();

  // Event, prayer and evening reminders
  useReminders();

  useEffect(() => watchConnection(), [watchConnection]);

  // Phone, Windows and web share the same data once they are linked
  useEffect(() => keepDevicesInSync(), []);

  return (
    <BrowserRouter>
      <OfflineIndicator />
      <MainLayout />
    </BrowserRouter>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <LucideProvider strokeWidth={1.8}>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
      </LucideProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
