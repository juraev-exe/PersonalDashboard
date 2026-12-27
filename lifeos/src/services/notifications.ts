// ============================================
// LifeOS — Notifications Service
// ============================================
// Reminders are scheduled *locally* against the Notification API and shown via
// the service worker when one is registered (Android and installed PWAs refuse
// `new Notification()` and require the SW path).
//
// This is deliberately not server-driven Web Push: that needs VAPID keys and a
// backend to hold subscriptions, neither of which this app has. The trade-off
// is that reminders only fire while LifeOS is open in a tab or installed window.

import { isAndroidApp } from './platform';

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

/** Android answers only asynchronously, so its last answer is kept here. */
let androidPermission: NotificationPermissionState = 'default';
const fromAndroid = (display: string): NotificationPermissionState =>
  display === 'granted' || display === 'denied' ? display : 'default';

export async function refreshAndroidPermission(): Promise<void> {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  androidPermission = fromAndroid((await LocalNotifications.checkPermissions()).display);
}

export function getPermission(): NotificationPermissionState {
  if (isAndroidApp) return androidPermission;
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission as NotificationPermissionState;
}

/**
 * Ask the browser for notification permission.
 * Must be called from a user gesture or browsers will auto-deny.
 */
export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (isAndroidApp) {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    androidPermission = fromAndroid((await LocalNotifications.requestPermissions()).display);
    return androidPermission;
  }
  if (!isNotificationSupported()) return 'unsupported';
  if (Notification.permission !== 'default') {
    return Notification.permission as NotificationPermissionState;
  }
  try {
    return (await Notification.requestPermission()) as NotificationPermissionState;
  } catch {
    return 'denied';
  }
}

/**
 * Show a notification, preferring the service worker registration so it also
 * works in installed/standalone windows.
 */
export async function showNotification(
  title: string,
  options: NotificationOptions = {}
): Promise<boolean> {
  // On Android the system already has it, see services/phoneReminders.ts.
  if (isAndroidApp || getPermission() !== 'granted') return false;

  const withDefaults: NotificationOptions = {
    icon: '/icons/pwa/icon-192.png',
    badge: '/icons/pwa/icon-192.png',
    ...options,
  };

  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration) {
        await registration.showNotification(title, withDefaults);
        return true;
      }
    } catch {
      // Fall through to the constructor path below.
    }
  }

  try {
    new Notification(title, withDefaults);
    return true;
  } catch {
    return false;
  }
}
