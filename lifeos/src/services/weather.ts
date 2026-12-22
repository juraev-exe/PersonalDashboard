// ============================================
// LifeOS — Weather & Place Search (Open-Meteo, no API key)
// ============================================

import type { UserLocation } from '../types';

export interface WeatherData {
  temp: number;
  feelsLike: number;
  high: number;
  low: number;
  /** Highest chance of rain or snow today, in percent. */
  rainChance: number | null;
  code: number;
  isDay: boolean;
  text: string;
  fetchedAt: number;
}

export function describeWeather(code: number): string {
  if (code === 0) return 'Clear sky';
  if (code <= 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Foggy';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'Rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'Snow';
  if (code >= 95) return 'Thunderstorm';
  return 'Mixed conditions';
}

/** Two decimals is about a kilometre: enough for weather, less than an exact address. */
const coarse = (n: number) => n.toFixed(2);

export async function fetchWeather(location: UserLocation): Promise<WeatherData> {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: coarse(location.latitude),
    longitude: coarse(location.longitude),
    current: 'temperature_2m,apparent_temperature,weather_code,is_day',
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: 'auto',
    forecast_days: '1',
  }).toString();

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Weather service returned ${res.status}`);
  const { current, daily } = await res.json();
  return {
    temp: Math.round(current.temperature_2m),
    feelsLike: Math.round(current.apparent_temperature),
    high: Math.round(daily.temperature_2m_max[0]),
    low: Math.round(daily.temperature_2m_min[0]),
    rainChance: daily.precipitation_probability_max[0] ?? null,
    code: current.weather_code,
    isDay: current.is_day === 1,
    text: describeWeather(current.weather_code),
    fetchedAt: Date.now(),
  };
}

export async function searchPlaces(query: string): Promise<UserLocation[]> {
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.search = new URLSearchParams({ name: query, count: '5', language: 'en' }).toString();
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Place search returned ${res.status}`);
  const { results = [] } = await res.json();
  return results.map((r: any) => ({
    name: [...new Set([r.name, r.admin1, r.country].filter(Boolean))].join(', '),
    latitude: r.latitude,
    longitude: r.longitude,
  }));
}
