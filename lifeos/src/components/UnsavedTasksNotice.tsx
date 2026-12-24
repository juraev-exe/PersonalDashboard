import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { describeUnsaved } from '../services/unsaved';
import { useTaskStore } from '../stores/taskStore';

/** Stays on the Tasks page for as long as the account is missing tasks this device has. */
export default function UnsavedTasksNotice() {
  const count = useTaskStore((s) => s.unsavedIds.length);
  const saveUnsavedTasks = useTaskStore((s) => s.saveUnsavedTasks);
  const [saving, setSaving] = useState(false);

  if (count === 0) return null;

  const retry = async () => {
    setSaving(true);
    try {
      await saveUnsavedTasks();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="status"
      className="tendly-card"
      style={{ padding: 16, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}
    >
      <AlertTriangle size={18} aria-hidden="true" style={{ color: 'var(--color-warning)', flexShrink: 0 }} />
      <p style={{ flex: '1 1 240px', fontSize: 13.5, color: 'var(--color-text-primary)' }}>
        {describeUnsaved(count, 'task')}
      </p>
      <button type="button" className="btn btn-secondary btn-sm" onClick={retry} disabled={saving}>
        {saving ? 'Saving…' : 'Try again'}
      </button>
    </div>
  );
}
