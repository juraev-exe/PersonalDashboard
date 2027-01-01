// ============================================
// LifeOS — Supabase Client
// ============================================
// The library is large and nothing on screen waits for it, so it comes in its own file after the start.

import type { SupabaseClient } from '@supabase/supabase-js';

/** An address or key kept in this browser comes before the one the app was built with. */
function configured(saved: string, setting: 'supabaseUrl' | 'supabaseAnonKey', built: string | undefined): string {
  const own = localStorage.getItem(saved);
  if (own) return own.trim();
  try {
    const settings = JSON.parse(localStorage.getItem('settings') ?? '{}');
    if (settings[setting]) return settings[setting].trim();
  } catch {}
  return (built || '').trim();
}

const url = configured('lifeos_supabase_url', 'supabaseUrl', import.meta.env.VITE_SUPABASE_URL);
const key = configured('lifeos_supabase_anon_key', 'supabaseAnonKey', import.meta.env.VITE_SUPABASE_ANON_KEY);

export const isSupabaseConfigured = Boolean(url && key);

/** Empty until `connectSupabase` is done. */
export let supabase: SupabaseClient | null = null;

let connecting: Promise<SupabaseClient | null> | null = null;

/** The client, or null where no server is set up. Fails when its file can't be loaded, and the next call tries again. */
export function connectSupabase(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured) return Promise.resolve(null);
  connecting ??= import('@supabase/supabase-js').then(
    ({ createClient }) => (supabase = createClient(url, key)),
    (e) => {
      connecting = null;
      throw e;
    }
  );
  return connecting;
}
