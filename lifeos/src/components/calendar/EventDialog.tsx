// ============================================
// LifeOS — Add or edit a calendar event
// ============================================

import { useId, useState, type FormEvent, type ReactNode } from 'react';
import Modal from '../ui/Modal';
import { useCalendarStore } from '../../stores/calendarStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useToastStore } from '../../stores/toastStore';
import { createEvent } from '../../services/googleCalendarService';
import { UNTIMED_GOOGLE_START, clockTime } from '../../utils/calendarEvents';
import type { CalendarEvent } from '../../types';

const TYPES: { value: CalendarEvent['type']; label: string }[] = [
  { value: 'event', label: 'General event' },
  { value: 'exam', label: 'Exam' },
  { value: 'deadline', label: 'Deadline' },
  { value: 'study_plan', label: 'Study plan' },
  { value: 'task', label: 'Task' },
];
const COLORS = [
  { value: '#3fb950', name: 'Green' },
  { value: '#58a6ff', name: 'Blue' },
  { value: '#d29922', name: 'Amber' },
  { value: '#f85149', name: 'Red' },
  { value: '#a371f7', name: 'Violet' },
  { value: '#56d364', name: 'Light green' },
];

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 6 }}>
        {label}
      </label>
      {children}
    </div>
  );
}

/** Google wants a start and an end. Without an end, an event there lasts an hour. */
async function addToGoogle(event: Omit<CalendarEvent, 'id'>) {
  const start = new Date(`${event.date}T${event.startTime ?? UNTIMED_GOOGLE_START}`);
  const end = event.endTime ? new Date(`${event.date}T${event.endTime}`) : new Date(start.getTime() + 60 * 60 * 1000);
  await createEvent(event.title, event.description ?? '', start.toISOString(), end.toISOString());
}

interface EventDialogProps {
  /** The event to edit, or null to add one. */
  event: CalendarEvent | null;
  /** The day a new event starts on, as yyyy-MM-dd. */
  date: string;
  onClose: () => void;
  onGoogleChange?: () => void;
}

export default function EventDialog({ event, date: newDate, onClose, onGoogleChange }: EventDialogProps) {
  const id = useId();
  const googleConnected = useSettingsStore((s) => Boolean(s.googleCalendarToken));
  const [title, setTitle] = useState(event?.title ?? '');
  const [description, setDescription] = useState(event?.description ?? '');
  const [date, setDate] = useState(event?.date ?? newDate);
  const [starts, setStarts] = useState(clockTime(event?.startTime));
  const [ends, setEnds] = useState(clockTime(event?.endTime));
  const [type, setType] = useState<CalendarEvent['type']>(event?.type ?? 'event');
  const [color, setColor] = useState(event?.color ?? COLORS[0].value);
  const [syncToGoogle, setSyncToGoogle] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving || !title.trim() || !date) return;
    if (starts && ends && ends <= starts) {
      setError('The event has to end after it starts.');
      return;
    }
    const fields: Omit<CalendarEvent, 'id'> = {
      title: title.trim(),
      description: description.trim() || undefined,
      date,
      startTime: starts || undefined,
      endTime: (starts && ends) || undefined,
      type,
      color,
    };
    setSaving(true);
    setError(null);
    try {
      const { addEvent, updateEvent } = useCalendarStore.getState();
      if (event) await updateEvent(event.id, fields);
      else await addEvent(fields);
    } catch (err) {
      console.error('Could not save a calendar event:', err);
      setError('The event was not saved. Check your connection and try again.');
      setSaving(false);
      return;
    }
    onClose();
    if (!event && syncToGoogle) {
      try {
        await addToGoogle(fields);
        onGoogleChange?.();
      } catch {
        useToastStore.getState().show({ id: `google-${Date.now()}`, message: 'Saved here, but not in Google Calendar' });
      }
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={event ? 'Edit event' : 'Add event'}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
          <button type="submit" form={id} disabled={saving} className="btn btn-primary">
            {event ? 'Save changes' : 'Add event'}
          </button>
        </>
      }
    >
      <form id={id} onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Field label="Title" htmlFor={`${id}-title`}>
          <input id={`${id}-title`} type="text" required autoFocus placeholder="Team meeting" value={title} onChange={(e) => setTitle(e.target.value)} className="input" />
        </Field>

        <Field label="Date" htmlFor={`${id}-date`}>
          <input id={`${id}-date`} type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="input" />
        </Field>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <Field label="Starts" htmlFor={`${id}-starts`}>
            <input id={`${id}-starts`} type="time" value={starts} onChange={(e) => setStarts(e.target.value)} className="input" />
          </Field>
          <Field label="Ends" htmlFor={`${id}-ends`}>
            <input id={`${id}-ends`} type="time" value={starts ? ends : ''} disabled={!starts} onChange={(e) => setEnds(e.target.value)} className="input" />
          </Field>
        </div>
        {!starts && <p style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: -8 }}>Without a start time it counts as all day.</p>}

        <Field label="Description" htmlFor={`${id}-description`}>
          <textarea id={`${id}-description`} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="input" />
        </Field>

        <Field label="Type" htmlFor={`${id}-type`}>
          <select id={`${id}-type`} value={type} onChange={(e) => setType(e.target.value as CalendarEvent['type'])} className="input">
            {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </Field>

        <div role="group" aria-label="Color" style={{ display: 'flex', gap: 10 }}>
          {COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => setColor(c.value)}
              aria-label={c.name}
              aria-pressed={color === c.value}
              style={{
                width: 28, height: 28, borderRadius: '50%', background: c.value, border: 'none', cursor: 'pointer',
                outline: color === c.value ? '2px solid var(--color-text-primary)' : 'none', outlineOffset: 2,
              }}
            />
          ))}
        </div>

        {googleConnected && !event && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--color-text-primary)', cursor: 'pointer' }}>
            <input type="checkbox" checked={syncToGoogle} onChange={(e) => setSyncToGoogle(e.target.checked)} />
            Add to Google Calendar too
          </label>
        )}
        {googleConnected && event && (
          <p style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>A copy in Google Calendar does not change with it.</p>
        )}

        {error && <p role="alert" style={{ fontSize: 13, color: 'var(--color-danger)' }}>{error}</p>}
      </form>
    </Modal>
  );
}
