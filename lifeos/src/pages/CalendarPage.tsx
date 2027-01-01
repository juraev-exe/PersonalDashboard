import { useState, useMemo, useEffect, useCallback } from 'react';
import { useCalendarStore } from '../stores/calendarStore';
import { useTaskStore } from '../stores/taskStore';
import { useProjectStore } from '../stores/projectStore';
import { useSettingsStore } from '../stores/settingsStore';
import { getUpcomingEvents, mapGoogleEvent } from '../services/googleCalendarService';
import { clockTime, withoutLocalCopies } from '../utils/calendarEvents';
import { dayNames, useFirstDay } from '../utils/firstDay';
import { deleteWithUndo } from '../services/deleteWithUndo';
import EventDialog from '../components/calendar/EventDialog';
import CalendarFileActions from '../components/calendar/CalendarFileActions';
import { useIsMobile } from '../hooks/useMediaQuery';
import type { CalendarEvent } from '../types';
import PageBanner from '../components/scene/PageBanner';
import CardHead from '../components/ui/CardHead';
import { toneOf } from '../utils/pickColors';
import '../components/calendar/calendar.css';
import { CalendarDays, ChevronLeft, ChevronRight, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, startOfWeek, endOfWeek, isSameDay, isSameMonth, addMonths, subMonths } from 'date-fns';

const parseLocalDate = (dateStr: string) => {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
};

export default function CalendarPage() {
  const isMobile = useIsMobile();
  const customEvents = useCalendarStore((s) => s.events);
  const deleteEvent = useCalendarStore((s) => s.deleteEvent);

  const tasks = useTaskStore((s) => s.tasks);
  const projects = useProjectStore((s) => s.projects);

  const googleCalendarToken = useSettingsStore((s) => s.googleCalendarToken);
  const [googleEvents, setGoogleEvents] = useState<CalendarEvent[]>([]);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [loadingGoogle, setLoadingGoogle] = useState(false);

  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  
  /** The event being edited, or 'new' while adding one. */
  const [dialog, setDialog] = useState<CalendarEvent | 'new' | null>(null);

  const fetchGoogleEvents = useCallback(async () => {
    if (!googleCalendarToken) return;
    setLoadingGoogle(true);
    try {
      const monthStart = startOfMonth(currentMonth).toISOString();
      const events = await getUpcomingEvents(monthStart, 100);
      setGoogleEvents(events.map(mapGoogleEvent).filter((e: CalendarEvent | null) => e !== null));
      setGoogleError(null);
    } catch (error) {
      setGoogleError(error instanceof Error ? error.message : 'Could not load Google Calendar.');
    } finally {
      setLoadingGoogle(false);
    }
  }, [googleCalendarToken, currentMonth]);

  useEffect(() => {
    fetchGoogleEvents();
  }, [fetchGoogleEvents]);

  // Synthesize events from tasks and projects
  const allEvents = useMemo(() => {
    const eventsList: Array<CalendarEvent & { isGenerated?: boolean; originalId?: string; source?: string }> = [
      ...customEvents.map(e => ({ ...e, isGenerated: false }))
    ];

    // Add tasks
    tasks.forEach(t => {
      if (t.dueDate) {
        eventsList.push({
          id: `task-${t.id}`,
          originalId: t.id,
          title: t.title,
          description: t.description,
          date: t.dueDate,
          type: 'task',
          source: 'Task',
          color: t.status === 'completed' ? '#0e9f6e' : '#1d8fe1',
          isGenerated: true
        });
      }
    });

    // Add projects
    projects.forEach(p => {
      if (p.deadline) {
        eventsList.push({
          id: `proj-${p.id}`,
          originalId: p.id,
          title: `${p.title} deadline`,
          description: p.description,
          date: p.deadline,
          type: 'deadline',
          source: 'Project',
          color: '#e09600',
          isGenerated: true
        });
      }
    });

    // Add Google Calendar events
    withoutLocalCopies(customEvents, googleEvents).forEach((g) => {
      eventsList.push({ ...g, source: 'Google Calendar', color: '#3451e8', isGenerated: true });
    });

    return eventsList;
  }, [customEvents, tasks, projects, googleEvents]);

  // Calendar days generation
  const firstDay = useFirstDay();
  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart, { weekStartsOn: firstDay });
    const endDate = endOfWeek(monthEnd, { weekStartsOn: firstDay });

    return eachDayOfInterval({ start: startDate, end: endDate });
  }, [currentMonth, firstDay]);

  const handlePrevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
  const handleNextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const handleToday = () => {
    setCurrentMonth(new Date());
    setSelectedDate(new Date());
  };

  const getEventsForDate = (date: Date) => {
    return allEvents
      .filter(e => isSameDay(parseLocalDate(e.date), date))
      .sort((a, b) => clockTime(a.startTime).localeCompare(clockTime(b.startTime)));
  };

  const selectedDayEvents = useMemo(() => {
    return getEventsForDate(selectedDate);
  }, [selectedDate, allEvents]);

  const now = new Date();
  const weeks = Array.from({ length: calendarDays.length / 7 }, (_, i) => calendarDays.slice(i * 7, i * 7 + 7));

  return (
    <div className="animate-fade-in flex flex-col gap-5 max-md:gap-3.5">
      <PageBanner title="Calendar" subtitle="Your events, with the days tasks and projects are due.">
        <button type="button" onClick={() => setDialog('new')} className="btn btn-primary"><Plus size={16} /> Add event</button>
      </PageBanner>

      <div className="grid gap-5 items-start max-md:gap-3.5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="tendly-card p-5 max-md:p-3.5 flex flex-col gap-4 min-w-0" aria-label={format(currentMonth, 'MMMM yyyy')}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={handlePrevMonth} aria-label="Previous month" className="btn btn-ghost btn-icon"><ChevronLeft size={18} /></button>
              <h2 className="card-title min-w-[138px] text-center" aria-live="polite">{format(currentMonth, 'MMMM yyyy')}</h2>
              <button type="button" onClick={handleNextMonth} aria-label="Next month" className="btn btn-ghost btn-icon"><ChevronRight size={18} /></button>
            </div>
            <div className="flex items-center gap-2">
              {googleCalendarToken && (
                <button type="button" onClick={fetchGoogleEvents} className="btn btn-secondary btn-icon" aria-label="Sync Google Calendar" title="Sync Google Calendar" disabled={loadingGoogle}>
                  <RefreshCw size={15} className={loadingGoogle ? 'animate-spin' : ''} />
                </button>
              )}
              <button type="button" onClick={handleToday} className="btn btn-secondary btn-sm">Today</button>
            </div>
          </div>

          {googleError && googleCalendarToken && <p role="alert" className="text-[13px]" style={{ color: 'var(--coral-ink)' }}>{googleError}</p>}

          <div>
            <div className="cal-names">
              {dayNames(firstDay).map((d) => <span key={d}>{d}</span>)}
            </div>
            {weeks.map((week) => (
              <div key={week[0].toISOString()} className="cal-week">
                {week.map((day) => {
                  const events = getEventsForDate(day);
                  const picked = isSameDay(day, selectedDate);
                  const count = events.length ? `, ${events.length} ${events.length === 1 ? 'event' : 'events'}` : '';
                  return (
                    <button
                      key={day.toISOString()}
                      type="button"
                      aria-pressed={picked}
                      aria-label={`${format(day, 'd MMMM')}${count}`}
                      onClick={() => setSelectedDate(day)}
                      onDoubleClick={() => {
                        setSelectedDate(day);
                        setDialog('new');
                      }}
                      className={`cal-day${picked ? ' is-picked' : ''}${isSameMonth(day, currentMonth) ? '' : ' is-other'}${isSameDay(day, now) ? ' is-today' : ''}`}
                    >
                      <span className="cal-num">{format(day, 'd')}</span>
                      {/* Titles do not fit in a phone-sized day, so events are dots there. */}
                      {isMobile ? (
                        <span className="cal-dots">{events.slice(0, 3).map((e) => <i key={e.id} data-tone={toneOf(e.color)} />)}</span>
                      ) : (
                        <>
                          {events.slice(0, 3).map((e) => (
                            <span key={e.id} className="cal-event" data-tone={toneOf(e.color)} title={e.title}><span>{e.title}</span></span>
                          ))}
                          {events.length > 3 && <span className="cal-more">{events.length - 3} more</span>}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <CalendarFileActions />
        </section>

        <section className="tendly-card p-5 flex flex-col gap-4 min-w-0 lg:min-h-[380px]" aria-label="Chosen day">
          <CardHead icon={CalendarDays} title={format(selectedDate, 'EEEE')} subtitle={format(selectedDate, 'd MMMM yyyy')}>
            <button type="button" onClick={() => setDialog('new')} className="btn btn-secondary btn-icon" aria-label="Add an event on this day" title="Add an event on this day"><Plus size={17} /></button>
          </CardHead>

          {selectedDayEvents.length === 0 ? (
            <p className="text-[14px] text-muted-foreground">Nothing on this day.</p>
          ) : (
            <ul className="flex flex-col gap-2.5 overflow-y-auto max-h-[520px]">
              {selectedDayEvents.map((event) => {
                const time = event.startTime ? `${clockTime(event.startTime)}${event.endTime ? ` to ${clockTime(event.endTime)}` : ''}` : 'All day';
                return (
                  <li key={event.id} className="cal-item" data-tone={toneOf(event.color)}>
                    <div className="flex-1 min-w-0">
                      <p className="text-[14px] font-semibold text-foreground break-words">{event.title}</p>
                      <p className="text-[12.5px] mt-0.5" style={{ color: 'var(--ink-2)' }}>
                        {event.source === 'Task' || event.source === 'Project' ? `${event.source} due` : [time, event.source ?? event.type.replace('_', ' ')].join(', ')}
                      </p>
                      {event.description && <p className="text-[12.5px] mt-1.5 whitespace-pre-line [overflow-wrap:anywhere]" style={{ color: 'var(--ink-2)' }}>{event.description}</p>}
                    </div>
                    {!event.isGenerated && (
                      <span className="flex shrink-0 -my-1">
                        <button type="button" onClick={() => setDialog(customEvents.find((e) => e.id === event.id) ?? null)} className="btn btn-ghost btn-icon" title="Edit event" aria-label={`Edit ${event.title}`}><Pencil size={14} /></button>
                        <button
                          type="button"
                          onClick={() => {
                            const saved = customEvents.find((e) => e.id === event.id);
                            if (saved) void deleteWithUndo({ collection: 'calendar_events', item: saved, name: saved.title, remove: deleteEvent, reload: useCalendarStore.getState().loadEvents });
                          }}
                          className="btn btn-ghost btn-icon"
                          title="Delete event"
                          aria-label={`Delete ${event.title}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {dialog && (
        <EventDialog
          event={dialog === 'new' ? null : dialog}
          date={format(selectedDate, 'yyyy-MM-dd')}
          onClose={() => setDialog(null)}
          onGoogleChange={fetchGoogleEvents}
        />
      )}
    </div>
  );
}
