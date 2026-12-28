import React, { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Copy, RefreshCw } from 'lucide-react';
import { useDeviceSyncStore } from '../stores/deviceSyncStore';
import { useToastStore } from '../stores/toastStore';
import { formatSyncCode, parseSyncCode } from '../services/syncCrypto';

/** Turns syncing between this person's devices on and off. */
export default function DeviceSync() {
  const { code, syncing, lastSyncedAt, error, start, join, stop, syncNow } = useDeviceSyncStore();
  const show = useToastStore((s) => s.show);
  const [typed, setTyped] = useState('');
  const [typedError, setTypedError] = useState('');
  const [codeShown, setCodeShown] = useState(false);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseSyncCode(typed);
    setTypedError(parsed ? '' : 'A code has 26 letters and numbers. Check it and try again.');
    if (parsed && (await join(parsed))) setTyped('');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(formatSyncCode(code!));
      show({ id: `code-${Date.now()}`, message: 'Code copied.' });
    } catch {
      setCodeShown(true);
      show({ id: `code-${Date.now()}`, message: 'The code was not copied. Select it and copy it yourself.', warning: true });
    }
  };

  const problem = typedError || error;

  if (!code) {
    return (
      <div className="flex flex-col gap-5">
        <p className="text-[13px] text-muted-foreground max-w-[60ch]">
          Use the same LifeOS on your phone, on Windows and on the web. There is no account: one private code links your
          devices, and your data is encrypted before it leaves this one.
        </p>
        <div>
          <p className="text-[13px] font-medium text-foreground mb-2">On your first device</p>
          <button type="button" onClick={() => { setTypedError(''); void start(); }} disabled={syncing} className="btn btn-primary">
            {syncing ? 'Connecting…' : 'Turn on sync'}
          </button>
        </div>
        <form onSubmit={handleJoin}>
          <label htmlFor="sync-code" className="block text-[13px] font-medium text-foreground mb-2">On the others, enter its code</label>
          <div className="flex flex-wrap gap-2 max-w-[520px]">
            <input
              id="sync-code"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XX"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
              className="input font-mono flex-1 min-w-[230px]"
            />
            <button type="submit" disabled={syncing || !typed.trim()} className="btn btn-secondary">Link device</button>
          </div>
        </form>
        {problem && <p role="alert" className="text-[13px] text-destructive">{problem}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[14px] text-foreground" role="status">
        {syncing
          ? 'Syncing…'
          : lastSyncedAt
            ? `Synced ${formatDistanceToNow(lastSyncedAt, { addSuffix: true })}.`
            : 'Waiting to sync.'}
      </p>
      {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
      <div>
        <p className="text-[13px] font-medium text-foreground">Code for your other devices</p>
        <p className="text-[13px] text-muted-foreground mt-0.5 mb-2 max-w-[60ch]">
          Open Settings on the other device and enter it there. Anyone with this code can read your data, and it can't be
          recovered, so keep a copy somewhere safe.
        </p>
        <p className="font-mono text-[14px] text-foreground break-all select-all mb-3">
          {codeShown ? formatSyncCode(code) : '••••-••••-••••-••••-••••-••••-••'}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setCodeShown(!codeShown)} className="btn btn-secondary">{codeShown ? 'Hide code' : 'Show code'}</button>
          <button type="button" onClick={() => void copy()} className="btn btn-secondary"><Copy size={14} /> Copy code</button>
          <button type="button" onClick={() => void syncNow()} disabled={syncing} className="btn btn-secondary"><RefreshCw size={14} /> Sync now</button>
          <button
            type="button"
            onClick={() => {
              if (confirm('Stop syncing this device? Your data stays here. You need the code to link it again.')) stop();
            }}
            className="btn btn-ghost"
          >
            Stop syncing
          </button>
        </div>
      </div>
    </div>
  );
}
