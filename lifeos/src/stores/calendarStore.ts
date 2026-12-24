// ============================================
// LifeOS — Calendar Store
// ============================================

import { create } from 'zustand';
import type { CalendarEvent } from '../types';
import * as storage from '../services/storage';
import { supabase, isSupabaseConfigured } from '../services/supabase';
import { useAuthStore } from './authStore';
import { mapCalendarEventFromDB, mapCalendarEventToDB } from '../services/dbMapper';
import { getUpcomingEvents, mapGoogleEvent } from '../services/googleCalendarService';
import { toLocalDateKey } from '../utils/activityDates';
import { startOfDay } from 'date-fns';
import { v4 as uuid } from 'uuid';

const COLLECTION = 'calendar_events';
/** IDs travel in the address of a delete request, which has a length limit. */
const DELETE_BATCH = 100;
const LOAD_PAGE = 1000;

interface CalendarState {
  events: CalendarEvent[];
  /** Read-only copies from Google Calendar, refreshed in the background. */
  googleEvents: CalendarEvent[];
  viewMode: 'month' | 'week' | 'day';
  selectedDate: string;
  loadEvents: () => Promise<void>;
  syncGoogleEvents: () => Promise<void>;
  addEvent: (data: Omit<CalendarEvent, 'id'>) => Promise<CalendarEvent>;
  /** Saves all of them or, when that fails, none. */
  addEvents: (items: Omit<CalendarEvent, 'id'>[]) => Promise<CalendarEvent[]>;
  updateEvent: (id: string, updates: Partial<CalendarEvent>) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;
  deleteEvents: (ids: string[]) => Promise<void>;
  setViewMode: (mode: 'month' | 'week' | 'day') => void;
  setSelectedDate: (date: string) => void;
}

export const useCalendarStore = create<CalendarState>((set, get) => ({
  events: [],
  googleEvents: [],
  viewMode: 'month',
  selectedDate: toLocalDateKey(new Date())!,

  syncGoogleEvents: async () => {
    const items = await getUpcomingEvents(startOfDay(new Date()).toISOString(), 50);
    set({ googleEvents: items.map(mapGoogleEvent).filter((e: CalendarEvent | null) => e !== null) });
  },

  loadEvents: async () => {
    const { user, isGuest } = useAuthStore.getState();
    if (isSupabaseConfigured && !isGuest && user) {
      try {
        // Supabase hands out a limited number of rows per request, 1,000 by default.
        const rows: any[] = [];
        for (;;) {
          const { data, count, error } = await supabase!
            .from('calendar_events')
            .select('*', { count: 'exact' })
            .eq('user_id', user.id)
            .order('id')
            .range(rows.length, rows.length + LOAD_PAGE - 1);
          if (error) throw error;
          rows.push(...data);
          if (data.length === 0 || rows.length >= (count ?? 0)) break;
        }
        set({ events: rows.map(mapCalendarEventFromDB) });
        return;
      } catch (e) {
        console.error('Error loading calendar events from Supabase:', e);
      }
    }
    const events = storage.getAll<CalendarEvent>(COLLECTION);
    set({ events });
  },

  addEvent: async (data) => {
    const { user, isGuest } = useAuthStore.getState();
    const event: CalendarEvent = { ...data, id: uuid() };
    
    if (isSupabaseConfigured && !isGuest && user) {
      try {
        const { error } = await supabase!
          .from('calendar_events')
          .insert(mapCalendarEventToDB(event, user.id));
        if (error) throw error;
      } catch (e) {
        console.error('Error saving calendar event to Supabase:', e);
        throw e;
      }
    } else {
      storage.create(COLLECTION, event);
    }

    set((s) => ({ events: [...s.events, event] }));
    return event;
  },

  addEvents: async (items) => {
    const { user, isGuest } = useAuthStore.getState();
    const added: CalendarEvent[] = items.map((item) => ({ ...item, id: uuid() }));
    if (isSupabaseConfigured && !isGuest && user) {
      const { error } = await supabase!
        .from('calendar_events')
        .insert(added.map((event) => mapCalendarEventToDB(event, user.id)));
      if (error) throw error;
    } else {
      storage.setAll(COLLECTION, [...storage.getAll<CalendarEvent>(COLLECTION), ...added]);
    }
    set((s) => ({ events: [...s.events, ...added] }));
    return added;
  },

  updateEvent: async (id, updates) => {
    const { user, isGuest } = useAuthStore.getState();
    
    if (isSupabaseConfigured && !isGuest && user) {
      try {
        const dbUpdates: any = {};
        if (updates.title !== undefined) dbUpdates.title = updates.title;
        if ('description' in updates) dbUpdates.description = updates.description || null;
        if (updates.date !== undefined) dbUpdates.date = updates.date;
        if ('startTime' in updates) dbUpdates.start_time = updates.startTime || null;
        if ('endTime' in updates) dbUpdates.end_time = updates.endTime || null;
        if (updates.type !== undefined) dbUpdates.type = updates.type;
        if (updates.color !== undefined) dbUpdates.color = updates.color;

        const { error } = await supabase!
          .from('calendar_events')
          .update(dbUpdates)
          .eq('id', id);
        if (error) throw error;
      } catch (e) {
        console.error('Error updating calendar event in Supabase:', e);
        throw e;
      }
    } else {
      storage.update<CalendarEvent>(COLLECTION, id, updates);
    }

    set((s) => ({ events: s.events.map((e) => (e.id === id ? { ...e, ...updates } : e)) }));
  },

  deleteEvent: async (id) => {
    const { user, isGuest } = useAuthStore.getState();
    
    if (isSupabaseConfigured && !isGuest && user) {
      try {
        const { error } = await supabase!
          .from('calendar_events')
          .delete()
          .eq('id', id);
        if (error) throw error;
      } catch (e) {
        console.error('Error deleting calendar event in Supabase:', e);
        throw e;
      }
    } else {
      storage.remove<CalendarEvent>(COLLECTION, id);
    }

    set((s) => ({ events: s.events.filter((e) => e.id !== id) }));
  },

  deleteEvents: async (ids) => {
    const { user, isGuest } = useAuthStore.getState();
    const drop = (batch: Set<string>) => set((s) => ({ events: s.events.filter((e) => !batch.has(e.id)) }));
    if (isSupabaseConfigured && !isGuest && user) {
      for (let i = 0; i < ids.length; i += DELETE_BATCH) {
        const batch = ids.slice(i, i + DELETE_BATCH);
        const { error } = await supabase!.from('calendar_events').delete().in('id', batch);
        if (error) throw error;
        drop(new Set(batch));
      }
      return;
    }
    const gone = new Set(ids);
    storage.setAll(COLLECTION, storage.getAll<CalendarEvent>(COLLECTION).filter((e) => !gone.has(e.id)));
    drop(gone);
  },

  setViewMode: (viewMode) => set({ viewMode }),
  setSelectedDate: (selectedDate) => set({ selectedDate }),
}));
