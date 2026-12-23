import { useState } from 'react';
import { parseISO } from 'date-fns';
import { Calendar, Flame, Plus, Repeat, Tag } from 'lucide-react';
import { useToday } from '../hooks/useToday';
import { describeDue } from '../services/dailyBrief';
import { parseQuickTask, type QuickTask } from '../services/quickTask';

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * One line that becomes a task. Shows what it understood before anything is
 * saved, and can be told to take the text literally.
 */
export default function QuickTaskInput({
  onAdd,
  onCancel,
  autoFocus = false,
}: {
  /** Throw to keep the text in the box and tell the user it was not saved. */
  onAdd: (task: QuickTask) => Promise<void>;
  onCancel?: () => void;
  autoFocus?: boolean;
}) {
  const today = useToday();
  const [text, setText] = useState('');
  const [literal, setLiteral] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');

  const parsed = parseQuickTask(text, parseISO(today));
  const task: QuickTask = literal ? { title: text.trim() } : parsed;
  const chips = [
    parsed.dueDate && { icon: Calendar, label: describeDue(parsed.dueDate, today) },
    parsed.recurringPattern && { icon: Repeat, label: `Repeats ${parsed.recurringPattern}` },
    parsed.priority && { icon: Flame, label: `${capitalize(parsed.priority)} priority` },
    parsed.category && { icon: Tag, label: parsed.category },
  ].filter((chip) => !!chip);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task.title || saving) return;
    setSaving(true);
    try {
      await onAdd(task);
      setText('');
      setLiteral(false);
      setStatus(`Added "${task.title}".`);
    } catch (err) {
      console.error('Could not add task:', err);
      setStatus('Could not add that task. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-2.5 w-full">
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
        <input
          type="text"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setStatus('');
            if (!e.target.value) setLiteral(false);
          }}
          placeholder="Submit essay tomorrow !high #university"
          aria-label="New task"
          autoFocus={autoFocus}
          className="input flex-1"
        />
        <div className="flex items-center gap-2">
          <button type="submit" className="btn btn-primary btn-sm" disabled={!task.title || saving}>
            <Plus size={13} /> Add task
          </button>
          {onCancel && (
            <button type="button" onClick={onCancel} className="btn btn-ghost btn-sm">
              Cancel
            </button>
          )}
        </div>
      </div>

      <div aria-live="polite" className="flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground min-h-[26px]">
        {chips.length > 0 ? (
          <>
            {!literal &&
              chips.map(({ icon: Icon, label }) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium"
                  style={{ background: 'var(--color-accent-soft)', color: 'var(--primary)' }}
                >
                  <Icon size={11} /> {label}
                </span>
              ))}
            <button
              type="button"
              onClick={() => setLiteral((v) => !v)}
              className="underline underline-offset-2 cursor-pointer hover:text-foreground"
            >
              {literal ? 'Read dates and tags' : 'Keep as plain text'}
            </button>
          </>
        ) : (
          status || 'Add a date, !priority, #category or "every monday" if you like.'
        )}
      </div>
    </form>
  );
}
