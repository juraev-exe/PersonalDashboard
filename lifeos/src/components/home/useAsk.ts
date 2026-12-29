import { useState, type FormEvent } from 'react';
import { useSpeechInput } from '../../hooks/useSpeechInput';
import { askDay, type Reply } from '../../services/dayActions';
import { parseCommand } from '../../services/dayCommand';
import { describeCapture, parseCapture } from '../../services/quickCapture';

/** What pressing Enter will do, so nothing is saved as the wrong thing. */
function hint(text: string): string {
  if (!text.trim()) return '';
  if (parseCommand(text)) return 'Press Enter to do it';
  const capture = parseCapture(text)?.capture;
  if (!capture) return '';
  return describeCapture(capture) + (capture.kind === 'task' && !capture.dueDate ? ' for today' : '');
}

/** The words, the answer and the microphone behind every "add or ask" box. */
export function useAsk(onCloseDay: () => void) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<Reply | null>(null);
  const speech = useSpeechInput((heard) => setText(heard));

  const ask = async (words: string) => {
    if (!words.trim() || busy) return;
    speech.stop();
    setBusy(true);
    try {
      setReply(await askDay(words, onCloseDay));
      setText('');
    } catch (error) {
      console.error('Could not do that:', error);
      setReply({ text: 'That was not saved. Try again.' });
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void ask(text);
  };

  const choose = (run: () => string | void) => {
    const answer = run();
    setReply(answer ? { text: answer } : null);
  };

  const note = speech.error ?? (speech.listening ? 'Listening. Say what you want to add.' : hint(text));
  return { text, setText, busy, reply, setReply, ask, submit, choose, speech, note };
}

export type Ask = ReturnType<typeof useAsk>;
