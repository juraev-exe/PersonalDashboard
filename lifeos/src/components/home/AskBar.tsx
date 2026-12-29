import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, Mic, MicOff, MoonStar, X } from 'lucide-react';
import { useAsk, type Ask } from './useAsk';

/** So other parts of the page can put the cursor in it. */
export const ASK_ID = 'ask-anything';

const SUGGESTIONS = ['Plan my day', "I'm running late", 'What should I do first?'];

export function AskForm({ ask, id, label, placeholder, className = '' }: { ask: Ask; id: string; label: string; placeholder: string; className?: string }) {
  const { text, setText, busy, submit, speech, note } = ask;
  return (
    <form onSubmit={submit} className={`ask-bar ${className}`}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <input id={id} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} autoComplete="off" placeholder={placeholder} aria-describedby={`${id}-note`} />
      {speech.supported && (
        <button type="button" className="ask-round" onClick={speech.toggle} aria-pressed={speech.listening} aria-label={speech.listening ? 'Stop listening' : 'Speak instead of typing'}>
          {speech.listening ? <MicOff size={18} /> : <Mic size={18} />}
        </button>
      )}
      <button type="submit" className="ask-round ask-send" disabled={!text.trim() || busy} aria-label="Send">
        <ArrowUp size={18} strokeWidth={2.2} />
      </button>
      <p id={`${id}-note`} className="sr-only" aria-live="polite">{note}</p>
    </form>
  );
}

export function ReplyBubble({ ask }: { ask: Ask }) {
  const { reply, setReply, choose } = ask;
  if (!reply) return null;
  return (
    <div role="status" className="ask-reply">
      <div className="flex flex-col gap-2 min-w-0 py-1">
        <p className="text-[13.5px] leading-snug text-foreground break-words">{reply.text}</p>
        {reply.choices && (
          <div className="flex flex-wrap gap-2">
            {reply.choices.map((c) => <button key={c.label} type="button" className="btn btn-primary btn-sm" onClick={() => choose(c.run)}>{c.label}</button>)}
          </div>
        )}
      </div>
      <button type="button" className="btn btn-ghost btn-icon shrink-0" style={{ width: 30, height: 30 }} aria-label="Dismiss" onClick={() => setReply(null)}>
        <X size={14} />
      </button>
    </div>
  );
}

/** One box for adding anything and for asking the day to rearrange itself. */
export default function AskBar({ onCloseDay }: { onCloseDay: () => void }) {
  const ask = useAsk(onCloseDay);
  const { reply, note } = ask;

  return (
    <div className="hero-ask">
      <AnimatePresence mode="wait" initial={false}>
        {reply ? (
          <motion.div key={reply.text} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }} className="self-start max-w-full">
            <ReplyBubble ask={ask} />
          </motion.div>
        ) : note ? (
          <motion.p key="note" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} className="hero-note" aria-hidden="true">{note}</motion.p>
        ) : (
          <motion.div key="tips" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} className="hero-tips">
            {SUGGESTIONS.map((s) => <button key={s} type="button" className="scene-chip" onClick={() => void ask.ask(s)}>{s}</button>)}
          </motion.div>
        )}
      </AnimatePresence>
      <div className="hero-ask-row">
        <AskForm ask={ask} id={ASK_ID} label="Add or ask anything" placeholder="Add a task, or say “move lunch to 2pm”" />
        <button type="button" className="hero-close" onClick={onCloseDay}><MoonStar size={18} /> Close the day</button>
      </div>
    </div>
  );
}
