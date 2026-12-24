// ============================================
// LifeOS — Bring in or save an .ics calendar file
// ============================================

import { useRef, useState, type ChangeEvent } from 'react';
import { format, parseISO } from 'date-fns';
import { Download, Upload } from 'lucide-react';
import { useCalendarStore } from '../../stores/calendarStore';
import { notYetAdded } from '../../utils/calendarEvents';

const count = (n: number) => `${n} event${n === 1 ? '' : 's'}`;

interface Result {
  message: string;
  failed?: boolean;
  /** The events to take out again on Undo. */
  added?: string[];
}

export default function CalendarFileActions() {
  const input = useRef<HTMLInputElement>(null);
  const hasEvents = useCalendarStore((s) => s.events.length > 0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const run = async (work: () => Promise<Result | null>, failure: string) => {
    setBusy(true);
    try {
      setResult(await work());
    } catch (error) {
      console.error(failure, error);
      setResult({ message: failure, failed: true });
    } finally {
      setBusy(false);
    }
  };

  const importFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // Lets the same file be chosen again.
    if (!file) return;
    void run(async () => {
      const text = await file.text();
      const { parseCalendarFile } = await import('../../services/calendarFile');
      let parsed;
      try {
        parsed = parseCalendarFile(text);
      } catch (error) {
        return { message: (error as Error).message, failed: true };
      }
      if (parsed.events.length === 0) return { message: `${file.name} has no events to add.` };
      const { events, addEvents } = useCalendarStore.getState();
      const fresh = notYetAdded(events, parsed.events);
      if (fresh.length === 0) return { message: `Nothing new in ${file.name}. Its events are already here.` };
      const added = await addEvents(fresh);
      const known = parsed.events.length - fresh.length;
      return {
        added: added.map((event) => event.id),
        message: [
          `Added ${count(fresh.length)} from ${file.name}.`,
          known > 0 && `${known} ${known === 1 ? 'was' : 'were'} already here.`,
          parsed.endsAt && `Repeating events are filled in until ${format(parseISO(parsed.endsAt), 'd MMM yyyy')}.`,
        ].filter(Boolean).join(' '),
      };
    }, 'The events could not be saved. Nothing was added.');
  };

  const undo = (ids: string[]) =>
    run(async () => {
      await useCalendarStore.getState().deleteEvents(ids);
      return { message: `Removed ${count(ids.length)}.` };
    }, 'Not all of those events could be removed. Check your connection.');

  const exportFile = () =>
    run(async () => {
      const { toCalendarFile } = await import('../../services/calendarFile');
      const url = URL.createObjectURL(new Blob([toCalendarFile(useCalendarStore.getState().events)], { type: 'text/calendar' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `lifeos-calendar-${format(new Date(), 'yyyy-MM-dd')}.ics`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return null;
    }, 'The calendar file could not be made.');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <input ref={input} type="file" accept=".ics,text/calendar" aria-label="Calendar file" onChange={importFile} hidden />
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="btn btn-secondary btn-sm" style={{ gap: 6 }}>
          <Upload size={13} /> Add from Outlook or Apple (.ics)
        </button>
        <button type="button" onClick={exportFile} disabled={busy || !hasEvents} className="btn btn-ghost btn-sm" style={{ gap: 6 }}>
          <Download size={13} /> Export
        </button>
      </div>
      {result && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12.5 }}>
          <p role={result.failed ? 'alert' : 'status'} style={{ color: result.failed ? 'var(--color-danger)' : 'var(--color-text-secondary)' }}>
            {result.message}
          </p>
          {result.added && (
            <button type="button" onClick={() => undo(result.added!)} disabled={busy} className="btn btn-ghost btn-sm">
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
