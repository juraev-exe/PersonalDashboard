import { useEffect, useMemo, useState } from 'react';
import type { AppSettings } from '../types';
import { useSettingsStore } from '../stores/settingsStore';
import { getPrayerSlots, getPrayerStatus, type PrayerPreferences } from '../services/prayerTimes';

export function getPrayerPreferences(
  settings: Pick<AppSettings, 'location' | 'prayerMethod' | 'asrMethod'>
): PrayerPreferences {
  return {
    location: settings.location ?? { name: 'Dushanbe', latitude: 38.5598, longitude: 68.787 },
    method: settings.prayerMethod ?? 'MuslimWorldLeague',
    asrMethod: settings.asrMethod ?? 'hanafi',
  };
}

/** Today's prayers plus the current and next one, kept up to date by the clock. */
export function usePrayerTimes(every = 15_000) {
  const location = useSettingsStore((s) => s.location);
  const prayerMethod = useSettingsStore((s) => s.prayerMethod);
  const asrMethod = useSettingsStore((s) => s.asrMethod);

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => setNow(new Date());
    const timer = setInterval(update, every);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [every]);

  return useMemo(() => {
    const prefs = getPrayerPreferences({ location, prayerMethod, asrMethod });
    return {
      now,
      location: prefs.location,
      slots: getPrayerSlots(now, prefs),
      ...getPrayerStatus(now, prefs),
    };
  }, [now, location, prayerMethod, asrMethod]);
}
