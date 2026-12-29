// ============================================
// LifeOS — Daily Journal Page
// ============================================

import { useState, useEffect, useMemo, useRef } from 'react';
import { useJournalStore } from '../stores/journalStore';
import { deleteWithUndo } from '../services/deleteWithUndo';
import { format, subDays, addDays, isToday, parseISO } from 'date-fns';
import { BookOpen, ChevronLeft, ChevronRight, Frown, History, Meh, Save, Smile, Trash2 } from 'lucide-react';
import PageBanner from '../components/scene/PageBanner';
import CardHead from '../components/ui/CardHead';
import type { Tone } from '../components/layout/navConfig';

const MOODS: { icon: typeof Smile; label: string; tone: Tone; value: string }[] = [
  { icon: Smile, label: 'Great', tone: 'green', value: 'great' },
  { icon: Meh, label: 'Okay', tone: 'sun', value: 'okay' },
  { icon: Frown, label: 'Bad', tone: 'coral', value: 'bad' },
];

export default function JournalPage() {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const dateStr = format(selectedDate, 'yyyy-MM-dd');
  
  const entries = useJournalStore((s) => s.entries);
  const loadEntries = useJournalStore((s) => s.loadEntries);
  const saveEntry = useJournalStore((s) => s.saveEntry);
  const deleteEntry = useJournalStore((s) => s.deleteEntry);

  const currentEntry = useMemo(() => entries.find(e => e.date === dateStr), [entries, dateStr]);

  const [content, setContent] = useState('');
  const [mood, setMood] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  // What the editor last showed from storage, to tell apart text that is not saved yet.
  const shown = useRef<{ date: string; content: string; mood?: string }>({ date: dateStr, content: '' });
  useEffect(() => {
    const next = { date: dateStr, content: currentEntry?.content ?? '', mood: currentEntry?.mood };
    const last = shown.current;
    const unsaved = last.date === dateStr && (content !== last.content || mood !== last.mood);
    // Another device changed this entry while something is being written here: keep what is being written.
    if (unsaved && content !== next.content) return;
    shown.current = next;
    setContent(next.content);
    setMood(next.mood);
    setLastSaved(currentEntry ? new Date(currentEntry.updatedAt) : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the saved entry changes, not on every key
  }, [currentEntry?.id, currentEntry?.updatedAt, dateStr]);

  const handleSave = () => {
    setIsSaving(true);
    shown.current = { date: dateStr, content, mood };
    saveEntry(dateStr, content, mood);
    setLastSaved(new Date());
    setTimeout(() => setIsSaving(false), 500);
  };

  const handleDelete = () => {
    if (!currentEntry) return;
    void deleteWithUndo({
      collection: 'journal_entries',
      item: currentEntry,
      name: `Journal, ${format(selectedDate, 'd MMMM')}`,
      remove: deleteEntry,
      reload: loadEntries,
    });
  };

  const handlePrevDay = () => setSelectedDate(subDays(selectedDate, 1));
  const handleNextDay = () => setSelectedDate(addDays(selectedDate, 1));
  const handleToday = () => setSelectedDate(new Date());

  const words = content.trim() ? content.trim().split(/\s+/).length : 0;
  const earlier = useMemo(() => entries.filter((e) => e.date !== dateStr && (e.content.trim() || e.mood)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7), [entries, dateStr]);

  return (
    <div className="animate-fade-in flex flex-col gap-5 max-md:gap-3.5">
      <PageBanner title="Journal" subtitle={`${isToday(selectedDate) ? 'Today, ' : ''}${format(selectedDate, 'EEEE d MMMM yyyy')}`}>
        <button type="button" onClick={handlePrevDay} aria-label="Previous day" className="btn btn-icon btn-secondary"><ChevronLeft size={18} /></button>
        <button type="button" onClick={handleToday} disabled={isToday(selectedDate)} className="btn btn-secondary">Today</button>
        <button type="button" onClick={handleNextDay} aria-label="Next day" className="btn btn-icon btn-secondary"><ChevronRight size={18} /></button>
      </PageBanner>

      <div className="grid gap-5 items-start max-md:gap-3.5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="tendly-card p-5 md:p-7 flex flex-col gap-5 min-h-[520px]" aria-label="Entry">
          <CardHead icon={BookOpen} title="How did it go?" subtitle={lastSaved ? `Saved at ${format(lastSaved, 'HH:mm')}` : 'Not saved yet'}>
            {currentEntry && <button type="button" onClick={handleDelete} aria-label="Delete this entry" title="Delete this entry" className="btn btn-ghost btn-icon"><Trash2 size={15} /></button>}
            <button type="button" onClick={handleSave} className="btn btn-primary" disabled={isSaving}><Save size={14} /> {isSaving ? 'Saving' : 'Save'}</button>
          </CardHead>
          <div className="grid grid-cols-3 gap-2.5 max-w-[440px]" role="group" aria-label="How you felt">
            {MOODS.map(({ icon: Icon, label, tone, value }) => (
              <button key={value} type="button" data-tone={tone} aria-pressed={mood === value} onClick={() => setMood(value)} className="mood">
                <Icon size={26} strokeWidth={1.6} /> {label}
              </button>
            ))}
          </div>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            aria-label="Journal entry"
            placeholder="What happened, what went well, what is on your mind"
            className="flex-1 min-h-[260px] w-full resize-none bg-transparent border-0 outline-none text-[17px] leading-[1.7] text-foreground placeholder:text-muted-foreground"
          />
          <p className="text-[13px] text-muted-foreground tabular-nums">{words} {words === 1 ? 'word' : 'words'}</p>
        </section>

        <section className="tendly-card p-5 flex flex-col gap-3 min-w-0" aria-label="Other days">
          <CardHead icon={History} title="Other days" subtitle={earlier.length ? undefined : 'Days you write about are listed here'} />
          <div className="flex flex-col">
            {earlier.map((entry) => {
              const look = MOODS.find((m) => m.value === entry.mood);
              const Icon = look?.icon ?? BookOpen;
              const date = parseISO(entry.date);
              return (
                <button key={entry.id} type="button" onClick={() => setSelectedDate(date)} className="list-row text-left cursor-pointer" data-tone={look?.tone ?? 'slate'}>
                  <span className="tone-icon"><Icon size={18} /></span>
                  <span className="min-w-0">
                    <span className="block text-[14px] font-medium text-foreground">{format(date, 'EEEE d MMM')}</span>
                    <span className="block text-[12.5px] text-muted-foreground truncate">{entry.content.trim() || look?.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
