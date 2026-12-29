import { useState } from 'react';
import { AlarmClock, NotebookPen, PanelRightClose, Star, WandSparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useDay } from '../../hooks/useDay';
import { clockOf, whatsOn } from '../../services/dayPlanner';
import { useNoteStore } from '../../stores/noteStore';
import { useToastStore } from '../../stores/toastStore';
import { toneFor } from '../../utils/tones';
import type { Tone } from '../layout/navConfig';
import { AskForm, ReplyBubble } from './AskBar';
import CloseDayDialog from './CloseDayDialog';
import { useAsk } from './useAsk';

function Assistant() {
  const day = useDay();
  const [closing, setClosing] = useState(false);
  const ask = useAsk(() => setClosing(true));
  const { current, next } = whatsOn(day.blocks, day.minute);
  const count = day.todo.length;
  const actions: { say: string; sub: string; icon: typeof Star; tone: Tone }[] = [
    { say: 'Plan my day', sub: count ? `${count} ${count === 1 ? 'task needs' : 'tasks need'} a time` : 'Every task has a time', icon: WandSparkles, tone: 'violet' },
    { say: 'What should I do first?', sub: day.todo[0]?.title ?? 'Nothing is waiting', icon: Star, tone: 'green' },
    { say: "I'm running late", sub: 'Moves the rest of your plan', icon: AlarmClock, tone: 'coral' },
  ];
  return (
    <>
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col justify-center gap-6 px-1 py-4">
        <div>
          <span className={`orb${ask.busy ? ' is-busy' : ''}`} aria-hidden="true" />
          <h2 className="font-serif-display text-[34px] leading-[1.05] text-foreground mt-7">What's next?</h2>
          <p className="text-[14px] text-muted-foreground mt-2">
            {current ? `"${current.item.title}" is on until ${clockOf(current.end)}.` : next ? `Next is "${next.item.title}" at ${clockOf(next.start)}.` : 'Nothing is planned from here on.'}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          {actions.map(({ say, sub, icon: Icon, tone }) => (
            <button key={say} type="button" className="ask-row" data-tone={tone} disabled={ask.busy} onClick={() => void ask.ask(say)}>
              <span className="tone-tile"><Icon size={20} /></span>
              <span className="min-w-0">
                <span className="block text-[14px] font-semibold text-foreground">{say}</span>
                <span className="block text-[12.5px] text-muted-foreground truncate">{sub}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2.5">
        <ReplyBubble ask={ask} />
        {!ask.reply && ask.note && <p className="text-[12.5px] text-muted-foreground px-2" aria-hidden="true">{ask.note}</p>}
        <AskForm ask={ask} id="ask-assistant" label="Ask the assistant" placeholder="Move lunch to 2pm" className="is-small" />
      </div>
      {closing && <CloseDayDialog day={day} onClose={() => setClosing(false)} />}
    </>
  );
}

function Notes() {
  const navigate = useNavigate();
  const notes = useNoteStore((s) => s.notes);
  const [text, setText] = useState('');
  const recent = notes.filter((n) => !n.archived).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6);
  const { show } = useToastStore.getState();

  const save = async () => {
    const content = text.trim();
    if (!content) return;
    try {
      const { id } = await useNoteStore.getState().addNote({ title: content.split('\n')[0].slice(0, 80), content, tags: [] });
      setText('');
      show({ id: `note-${id}`, message: 'Note saved.', onUndo: () => { void useNoteStore.getState().deleteNote(id); setText(content); } });
    } catch (error) {
      console.error('Could not save a note:', error);
      show({ id: `note-${Date.now()}`, message: 'The note was not saved. Try again.', warning: true });
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4 pt-4">
      <div className="tendly-subtile p-3 flex flex-col gap-2">
        <label htmlFor="side-note" className="sr-only">New note</label>
        <textarea id="side-note" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write something down" className="w-full resize-none bg-transparent border-0 outline-none text-[14px] leading-relaxed text-foreground placeholder:text-muted-foreground" />
        <button type="button" className="btn btn-primary btn-sm self-end" disabled={!text.trim()} onClick={() => void save()}>Save note</button>
      </div>
      <ul className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1">
        {recent.length === 0 && <li className="text-[13px] text-muted-foreground px-2">Your notes show up here.</li>}
        {recent.map((n) => (
          <li key={n.id}>
            <button type="button" className="menu-row" data-tone={toneFor(n.title)} onClick={() => { useNoteStore.getState().setActiveNote(n.id); navigate('/notes'); }}>
              <span className="tone-icon"><NotebookPen size={16} /></span>
              <span className="min-w-0 flex-1 text-[13.5px] font-medium text-foreground truncate">{n.title || 'Untitled'}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-secondary btn-sm self-start" onClick={() => navigate('/notes')}>All notes</button>
    </div>
  );
}

/** Stays beside the home page on a wide screen. */
export default function SidePanel({ onHide }: { onHide: () => void }) {
  const [tab, setTab] = useState<'assistant' | 'notes'>('assistant');
  return (
    <aside className="side-panel" aria-label="Assistant and notes">
      <div className="flex items-center justify-between gap-2">
        <div className="segmented" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'assistant'} onClick={() => setTab('assistant')}><span className="orb is-tiny" aria-hidden="true" /> Assistant</button>
          <button type="button" role="tab" aria-selected={tab === 'notes'} onClick={() => setTab('notes')}><NotebookPen size={15} /> Notes</button>
        </div>
        <button type="button" className="btn btn-ghost btn-icon" aria-label="Hide this panel" title="Hide this panel" onClick={onHide}><PanelRightClose size={18} /></button>
      </div>
      {tab === 'assistant' ? <Assistant /> : <Notes />}
    </aside>
  );
}
