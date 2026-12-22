// ============================================
// LifeOS — Weather Store (cached, refreshed in the background)
// ============================================

import { create } from 'zustand';
import type { UserLocation } from '../types';
import { fetchWeather, type WeatherData } from '../services/weather';
import { getValue, setValue } from '../services/storage';
import { useSettingsStore } from './settingsStore';

const CACHE_KEY = 'weather_cache';
const FRESH_MS = 30 * 60 * 1000;
/** Older than this is no longer "now", so it is not shown. */
const USABLE_MS = 3 * 60 * 60 * 1000;

interface WeatherCache {
  place: string;
  data: WeatherData;
}

interface WeatherState {
  weather: WeatherData | null;
  /** Fetch when the cached reading is old or for another place. */
  refresh: () => Promise<void>;
}

const placeKey = (l: UserLocation) => `${l.latitude.toFixed(2)},${l.longitude.toFixed(2)}`;

/** Place being fetched right now, so two callers share one request. */
let loadingPlace: string | null = null;

function readCache(place: string): WeatherData | null {
  const cache = getValue<WeatherCache | null>(CACHE_KEY, null);
  if (!cache || cache.place !== place) return null;
  return Date.now() - cache.data.fetchedAt < USABLE_MS ? cache.data : null;
}

export const useWeatherStore = create<WeatherState>((set) => ({
  weather: null,

  refresh: async () => {
    const { location } = useSettingsStore.getState();
    if (!location) return;
    const place = placeKey(location);
    const cached = readCache(place);
    set({ weather: cached });
    if (loadingPlace === place || (cached && Date.now() - cached.fetchedAt < FRESH_MS)) return;
    loadingPlace = place;

    try {
      const data = await fetchWeather(location);
      setValue<WeatherCache>(CACHE_KEY, { place, data });
      // The place may have changed while this was loading.
      if (placeKey(useSettingsStore.getState().location ?? location) === place) set({ weather: data });
    } catch (e) {
      console.warn('Could not refresh the weather:', e);
    } finally {
      if (loadingPlace === place) loadingPlace = null;
    }
  },
}));
