import { useId, useState, type FormEvent } from 'react';
import Modal from '../ui/Modal';
import { useDayGoals } from '../../hooks/useDayGoals';
import { GOAL_LIMITS } from '../../services/dayLog';
import { useSettingsStore } from '../../stores/settingsStore';
import type { DayGoals } from '../../types';

/** Sleep is typed in hours and kept in minutes. */
const FIELDS: { key: keyof DayGoals; label: string; per: number; step: number }[] = [
  { key: 'waterMl', label: 'Water, in ml', per: 1, step: 50 },
  { key: 'calories', label: 'Calories, in kcal', per: 1, step: 10 },
  { key: 'sleepMinutes', label: 'Sleep, in hours', per: 60, step: 0.5 },
  { key: 'exerciseMinutes', label: 'Exercise, in minutes', per: 1, step: 5 },
  { key: 'steps', label: 'Steps', per: 1, step: 500 },
];

export default function DayGoalsDialog({ onClose }: { onClose: () => void }) {
  const id = useId();
  const goals = useDayGoals();
  const [text, setText] = useState(() => FIELDS.map((f) => String(goals[f.key] / f.per)));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = { ...goals };
    FIELDS.forEach((f, i) => {
      const value = Math.round(Number(text[i]) * f.per);
      if (value) next[f.key] = Math.min(GOAL_LIMITS[f.key].max, Math.max(GOAL_LIMITS[f.key].min, value));
    });
    useSettingsStore.getState().updateSettings({ dayGoals: next });
    onClose();
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Daily goals"
      subtitle="The starting numbers are general ones. Set what suits you."
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form={id} className="btn btn-primary">Save goals</button>
        </>
      }
    >
      <form id={id} onSubmit={submit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 14 }}>
        {FIELDS.map((f, i) => (
          <div key={f.key}>
            <label htmlFor={`${id}-${f.key}`} className="block text-[12px] font-medium text-muted-foreground mb-1.5">{f.label}</label>
            <input
              id={`${id}-${f.key}`}
              className="input"
              type="number"
              required
              step={f.step}
              min={GOAL_LIMITS[f.key].min / f.per}
              max={GOAL_LIMITS[f.key].max / f.per}
              value={text[i]}
              onChange={(e) => setText((t) => t.map((v, n) => (n === i ? e.target.value : v)))}
            />
          </div>
        ))}
      </form>
    </Modal>
  );
}
