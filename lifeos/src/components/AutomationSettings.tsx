import { useState } from 'react';
import { Globe, Search } from 'lucide-react';
import { useSettingsStore } from '../stores/settingsStore';
import { getPrayerPreferences } from '../hooks/usePrayerTimes';
import { PRAYER_METHODS } from '../services/prayerTimes';
import { searchPlaces } from '../services/weather';
import type { PrayerMethod, UserLocation } from '../types';

const labelStyle = {
  display: 'block',
  fontSize: 12,
  fontWeight: 500,
  color: 'var(--color-text-secondary)',
  marginBottom: 6,
} as const;
const hintStyle = { fontSize: 11.5, color: 'var(--color-text-muted)', marginTop: 6, lineHeight: 1.5 } as const;

/** Place, prayer calculation and focus goal: what the automatic parts of the app rely on. */
export default function AutomationSettings() {
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const { location, method, asrMethod } = getPrayerPreferences(useSettingsStore());
  const weeklyGoal = useSettingsStore((s) => s.weeklyFocusGoalHours) ?? 14;

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserLocation[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [goalText, setGoalText] = useState(String(weeklyGoal));

  const choose = (place: UserLocation) => {
    updateSettings({ location: place });
    setResults([]);
    setQuery('');
    setMessage('');
  };

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setBusy(true);
    setMessage('');
    try {
      const found = await searchPlaces(query.trim());
      setResults(found);
      if (found.length === 0) setMessage(`No place found for "${query.trim()}".`);
    } catch {
      setMessage('Place search is not reachable. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const useDeviceLocation = () => {
    if (!navigator.geolocation) {
      setMessage('This browser cannot share a location. Search for your city instead.');
      return;
    }
    setBusy(true);
    setMessage('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBusy(false);
        choose({ name: 'Current location', latitude: coords.latitude, longitude: coords.longitude });
      },
      () => {
        setBusy(false);
        setMessage('Location was not shared. Search for your city instead.');
      },
      { timeout: 15_000 }
    );
  };

  const saveGoal = () => {
    const hours = Math.min(100, Math.max(1, Math.round(Number(goalText)) || weeklyGoal));
    setGoalText(String(hours));
    updateSettings({ weeklyFocusGoalHours: hours });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <label htmlFor="place-search" style={labelStyle}>
          Your place: <strong style={{ color: 'var(--color-text-primary)' }}>{location.name}</strong>
        </label>
        <form onSubmit={search} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <input
            id="place-search"
            className="input"
            style={{ flex: '1 1 200px' }}
            placeholder="Search for a city"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" className="btn btn-secondary" disabled={busy || query.trim().length < 2} style={{ gap: 6 }}>
            <Search size={14} /> Search
          </button>
          <button type="button" className="btn btn-secondary" onClick={useDeviceLocation} disabled={busy} style={{ gap: 6 }}>
            <Globe size={14} /> Use my location
          </button>
        </form>
        {results.length > 0 && (
          <div className="tendly-subtile" style={{ marginTop: 8, padding: 6, display: 'flex', flexDirection: 'column' }}>
            {results.map((place) => (
              <button
                key={`${place.latitude},${place.longitude}`}
                type="button"
                onClick={() => choose(place)}
                className="text-left rounded-lg px-3 py-2 text-[13px] text-foreground cursor-pointer hover:bg-[var(--color-bg-hover)]"
              >
                {place.name}
              </button>
            ))}
          </div>
        )}
        {message && (
          <p role="status" style={{ ...hintStyle, color: 'var(--color-amber-ink)' }}>
            {message}
          </p>
        )}
        <p style={hintStyle}>
          Used for weather and prayer times. Prayer times are calculated on this device. Weather is requested for a
          point rounded to about a kilometre.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
        <div>
          <label htmlFor="prayer-method" style={labelStyle}>Prayer time method</label>
          <select
            id="prayer-method"
            className="input"
            value={method}
            onChange={(e) => updateSettings({ prayerMethod: e.target.value as PrayerMethod })}
          >
            {PRAYER_METHODS.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="asr-method" style={labelStyle}>Asr begins</label>
          <select
            id="asr-method"
            className="input"
            value={asrMethod}
            onChange={(e) => updateSettings({ asrMethod: e.target.value as 'standard' | 'hanafi' })}
          >
            <option value="hanafi">Hanafi (later)</option>
            <option value="standard">Shafi, Maliki, Hanbali (earlier)</option>
          </select>
        </div>
        <div>
          <label htmlFor="focus-goal" style={labelStyle}>Weekly focus goal, in hours</label>
          <input
            id="focus-goal"
            type="number"
            min={1}
            max={100}
            className="input"
            value={goalText}
            onChange={(e) => setGoalText(e.target.value)}
            onBlur={saveGoal}
          />
        </div>
      </div>
    </div>
  );
}
