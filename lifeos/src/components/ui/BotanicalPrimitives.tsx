// ============================================
// LifeOS — Shared UI pieces that move
// ============================================

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { AlertTriangle, Check } from 'lucide-react';
import { useIsMobile } from '../../hooks/useMediaQuery';

/**
 * Smooth tabular-nums counter that interpolates cleanly whenever `value` changes.
 * Respects `prefers-reduced-motion` by jumping straight to target.
 */
export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  duration = 520,
  className = '',
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const from = prevRef.current;
    const to = value;
    prevRef.current = to;

    if (shouldReduceMotion || from === to) {
      setDisplay(to);
      return;
    }

    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      // Cubic ease-out matching --ease-out feel
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + (to - from) * eased);
      if (t < 1) {
        raf = requestAnimationFrame(step);
      } else {
        setDisplay(to);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, shouldReduceMotion]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString();

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

/** One choice out of a few. The raised pill slides to the one you pick. */
export interface PillTabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
}

export function PillTabs<T extends string>({
  tabs,
  activeId,
  onChange,
  layoutId = 'pill-tabs',
}: {
  tabs: PillTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  layoutId?: string;
}) {
  const reduce = useReducedMotion();

  return (
    <div
      role="tablist"
      className="pill-tabs"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeId;
        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={
                  reduce
                    ? { duration: 0.12 }
                    : { type: 'spring', bounce: 0, duration: 0.34 }
                }
                className="pill-tabs-on"
              />
            )}
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && tab.count > 0 && (
              <span className="pill-tabs-count">{tab.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** The message at the bottom of the screen, with an Undo when there is something to undo. */
export interface UndoToastState {
  id: string;
  message: string;
  onUndo?: () => void;
  undoLabel?: string;
  /** Something needs attention, so no tick. */
  warning?: boolean;
}

export function FloatingUndoToast({
  toast,
  onDismiss,
}: {
  toast: UndoToastState | null;
  onDismiss: () => void;
}) {
  const reduce = useReducedMotion();
  const isMobile = useIsMobile();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onDismiss, 5500);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  return (
    <div
      aria-live="polite"
      // Above the dialogs, because what is done in one can also be undone.
      className="fixed inset-x-0 bottom-5 z-[10001] flex justify-center pointer-events-none px-4"
      style={{
        // Phones have the navigation bar down there.
        paddingBottom: `calc(${isMobile ? 'var(--spacing-bottomnav)' : '0px'} + env(safe-area-inset-bottom, 0px))`,
      }}
    >
      <AnimatePresence mode="wait">
        {toast && (
          <motion.div
            key={toast.id}
            initial={
              reduce
                ? { opacity: 0 }
                : { opacity: 0, transform: 'translateY(110%) scale(0.96)' }
            }
            animate={
              reduce
                ? { opacity: 1 }
                : { opacity: 1, transform: 'translateY(0%) scale(1)' }
            }
            exit={
              reduce
                ? { opacity: 0 }
                : { opacity: 0, transform: 'translateY(110%) scale(0.96)' }
            }
            transition={{
              duration: 0.28,
              ease: [0.23, 1, 0.32, 1],
            }}
            className="pointer-events-auto flex items-center gap-3 pl-2.5 pr-2 py-2 rounded-full border"
            style={{
              background: 'var(--color-toast-bg)',
              color: 'var(--color-toast-text)',
              borderColor: 'var(--color-toast-border)',
              boxShadow: '0 14px 34px -10px var(--color-toast-shadow)',
            }}
          >
            <span
              className="size-7 rounded-full flex items-center justify-center shrink-0"
              style={{
                background: toast.warning ? 'var(--sun-block)' : 'var(--green-block)',
                color: toast.warning ? 'var(--on-sun)' : '#fff',
              }}
            >
              {toast.warning ? <AlertTriangle size={14} strokeWidth={2.5} /> : <Check size={14} strokeWidth={2.5} />}
            </span>
            <span className="text-[13px] font-medium pr-2 tracking-[-0.01em]">
              {toast.message}
            </span>
            {toast.onUndo && (
              <button
                onClick={() => {
                  toast.onUndo?.();
                  onDismiss();
                }}
                className="px-3.5 py-1.5 rounded-full text-[12px] font-semibold cursor-pointer transition-transform duration-150 active:scale-[0.96]"
                style={{
                  background: 'var(--color-toast-btn)',
                  color: 'var(--color-toast-btn-text)',
                }}
              >
                {toast.undoLabel || 'Undo'}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
