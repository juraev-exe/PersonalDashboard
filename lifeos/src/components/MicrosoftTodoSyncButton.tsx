// ============================================
// LifeOS — Microsoft To Do Sync Button
// ============================================

import { useState } from 'react';
import { RefreshCw, Zap } from 'lucide-react';
import { useProStore } from '../stores/proStore';
import { useNavigate } from 'react-router-dom';

interface Props {
  /** Runs the sync and reports what changed. */
  onSync: () => Promise<{ imported: number; updated: number }>;
  label?: string;
}

type Result = { ok: true; text: string } | { ok: false; text: string };

export default function MicrosoftTodoSyncButton({ onSync, label = 'Sync Microsoft To Do' }: Props) {
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const isPro = useProStore((s) => s.isPro());
  const navigate = useNavigate();

  const handleClick = async () => {
    if (!isPro) {
      navigate('/pricing');
      return;
    }
    setSyncing(true);
    setResult(null);
    try {
      const { imported, updated } = await onSync();
      setResult({
        ok: true,
        text:
          imported === 0 && updated === 0
            ? 'Up to date'
            : `${imported} added, ${updated} updated`,
      });
    } catch (e) {
      setResult({ ok: false, text: e instanceof Error ? e.message : 'Sync failed' });
    } finally {
      setSyncing(false);
      setTimeout(() => setResult(null), 6000);
    }
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      {result && (
        <span
          role="status"
          style={{
            fontSize: 11,
            color: result.ok ? 'var(--color-brand-microsoft-light)' : 'var(--color-danger)',
            maxWidth: 220,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          title={result.text}
        >
          {result.text}
        </span>
      )}
      <button
        onClick={handleClick}
        disabled={syncing}
        className="btn btn-secondary btn-sm"
        style={{
          opacity: syncing ? 0.6 : 1,
          cursor: syncing ? 'wait' : 'pointer',
          borderColor: 'var(--color-cyan-border)',
          color: 'var(--color-brand-microsoft-light)',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <RefreshCw
          size={14}
          style={syncing ? { animation: 'spin 1s linear infinite' } : undefined}
        />
        {syncing ? 'Syncing…' : label}
        {!isPro && (
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 2,
            padding: '1px 5px',
            borderRadius: 4,
            fontSize: 9,
            fontWeight: 700,
            background: 'linear-gradient(135deg, rgba(92, 103, 245, 0.2), rgba(168, 85, 247, 0.2))',
            color: 'var(--color-accent)',
            border: '1px solid rgba(92, 103, 245, 0.3)',
          }}>
            <Zap size={8} fill="currentColor" /> PRO
          </span>
        )}
      </button>
    </div>
  );
}
