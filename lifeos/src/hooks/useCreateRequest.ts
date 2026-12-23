// ============================================
// LifeOS — "Open the new-item form" requests between pages
// ============================================

import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** Pass to navigate() to have the page open its form on arrival. */
export const CREATE_REQUEST = { state: { create: true } };

/** Runs `open` when the page was reached through CREATE_REQUEST. */
export function useCreateRequest(open: () => void) {
  const { key, state } = useLocation();
  const requested = Boolean((state as { create?: boolean } | null)?.create);

  useEffect(() => {
    if (!requested) return;
    open();
    // Only the browser's copy is cleared, so reloading or going back does not open
    // the form again. The router's copy stays: the page transition mounts a page
    // twice, and the second mount has to see the request too.
    window.history.replaceState({ ...window.history.state, usr: null }, '');
  }, [requested, key]);
}
