// ============================================
// LifeOS — Offline Indicator
// ============================================

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { WifiOff } from 'lucide-react';

export default function OfflineIndicator() {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  return (
    <AnimatePresence>
      {isOffline && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.2 }}
          style={{
            position: 'fixed',
            top: 'calc(12px + env(safe-area-inset-top, 0px))',
            left: 0,
            right: 0,
            margin: '0 auto',
            width: 'fit-content',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 16px',
            borderRadius: 999,
            background: 'var(--card)',
            border: '1px solid var(--line)',
            boxShadow: 'var(--shadow-pop)',
            color: 'var(--foreground)',
            fontSize: 13,
            fontWeight: 500,
            pointerEvents: 'none',
          }}
        >
          <WifiOff size={14} />
          You’re offline, showing saved data
        </motion.div>
      )}
    </AnimatePresence>
  );
}
