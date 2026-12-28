// ============================================
// LifeOS — What only the Android app needs
// ============================================

import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { useSettingsStore } from '../stores/settingsStore';

export function setUpAndroidApp(): void {
  // The back button closes what is open, then goes back, then leaves the app.
  void App.addListener('backButton', ({ canGoBack }) => {
    if (document.querySelector('[role="dialog"], [role="menu"]')) {
      (document.activeElement ?? document.body).dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
      );
    } else if (canGoBack && window.location.pathname !== '/') {
      window.history.back();
    } else {
      void App.minimizeApp();
    }
  });

  // The clock and battery must stay readable on the app's own theme, not the phone's.
  const matchTheme = (theme: 'dark' | 'light') =>
    void SystemBars.setStyle({ style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light });
  matchTheme(useSettingsStore.getState().theme);
  useSettingsStore.subscribe((s, before) => {
    if (s.theme !== before.theme) matchTheme(s.theme);
  });
}
