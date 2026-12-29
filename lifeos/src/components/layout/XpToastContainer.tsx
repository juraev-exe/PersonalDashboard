// ============================================
// LifeOS — XP Notification Toast Container
// ============================================

import React, { useEffect } from 'react';
import { useXpToastStore, type XpToast } from '../../stores/xpToastStore';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, Trophy } from 'lucide-react';

export default function XpToastContainer() {
  const toasts = useXpToastStore((s) => s.toasts);

  return (
    <div style={{
      position: 'fixed',
      bottom: 'calc(var(--menu-bottom, 0px) + 24px)',
      right: 24,
      zIndex: 9999,
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      pointerEvents: 'none'
    }}>
      <AnimatePresence>
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} />
        ))}
      </AnimatePresence>
    </div>
  );
}

function ToastItem({ toast }: { toast: XpToast }) {
  const removeToast = useXpToastStore((s) => s.removeToast);

  useEffect(() => {
    const timer = setTimeout(() => {
      removeToast(toast.id);
    }, 3000);
    return () => clearTimeout(timer);
  }, [toast.id, removeToast]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 40, scale: 0.85, x: 20 }}
      animate={{ opacity: 1, y: 0, scale: 1, x: 0 }}
      exit={{ opacity: 0, scale: 0.8, y: -20, transition: { duration: 0.2 } }}
      style={{
        pointerEvents: 'auto',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 18px 10px 10px',
        borderRadius: 999,
        background: 'var(--card)',
        border: '1px solid var(--line)',
        boxShadow: 'var(--shadow-pop)',
        minWidth: 180,
      }}
    >
      <div style={{
        width: 36,
        height: 36,
        borderRadius: '50%',
        background: toast.isLevelUp ? 'var(--sun-block)' : 'var(--violet-block)',
        color: toast.isLevelUp ? 'var(--on-sun)' : '#fff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0
      }}>
        {toast.isLevelUp ? <Trophy size={17} /> : <Zap size={17} />}
      </div>
      <div>
        <div style={{ 
          fontSize: 13, 
          fontWeight: 600,
          color: 'var(--foreground)'
        }}>
          {toast.isLevelUp ? 'Level up' : `+${toast.amount} XP`}
        </div>
        {toast.message && (
          <div style={{ 
            fontSize: 12,
            color: 'var(--color-text-secondary)',
            marginTop: 2
          }}>
            {toast.message}
          </div>
        )}
      </div>
    </motion.div>
  );
}
