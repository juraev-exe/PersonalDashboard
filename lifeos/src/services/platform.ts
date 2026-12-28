// ============================================
// LifeOS — Where the app is running: website, Android app or Windows app
// ============================================

import { Capacitor } from '@capacitor/core';

/** The website. The apps carry their own copy of the pages, so they reach its server by full address. */
const WEBSITE = 'https://personal-dashboard-vert-six.vercel.app';

export const isAndroidApp = Capacitor.getPlatform() === 'android';
export const isWindowsApp = '__TAURI_INTERNALS__' in globalThis;
export const isInstalledApp = isAndroidApp || isWindowsApp;

export const apiUrl = (path: string) => (isInstalledApp ? WEBSITE + path : path);
