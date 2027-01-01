import React, { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useIsMobile } from '../../hooks/useMediaQuery';
import { toneAt } from '../layout/navConfig';
import { Grip, useKeyboardHeight, useSheetDrag } from './sheet';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: number | string;
  className?: string;
}

/** A card in the middle of the screen. On phones a sheet from the bottom, which a drag down closes. */
export default function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = 500,
  className = '',
}: ModalProps) {
  const phone = useIsMobile();
  const { panel, handle } = useSheetDrag(onClose);
  const keyboard = useKeyboardHeight(phone && isOpen);
  const side = phone ? 20 : 26;
  const safeBottom = 'env(safe-area-inset-bottom, 0px)';

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Prevent background body scrolling when modal is open
  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          data-tone={toneAt(window.location.pathname)}
          aria-modal="true"
          aria-label={typeof title === 'string' ? title : undefined}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            display: 'flex',
            alignItems: phone ? 'flex-end' : 'center',
            justifyContent: 'center',
            padding: phone ? `calc(28px + env(safe-area-inset-top, 0px)) 0 ${keyboard}px` : '24px 16px',
            // Clipped, not hidden: focusing a field while the sheet comes up would scroll a hidden one.
            overflow: phone ? 'clip' : 'hidden auto',
          }}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: phone ? 0.25 : 0.15 }}
            onClick={onClose}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'var(--color-overlay-backdrop)',
            }}
          />

          {/* Modal Card Window */}
          <motion.div
            key={phone ? 'sheet' : 'card'}
            initial={phone ? { y: '100%' } : { opacity: 0, scale: 0.96, y: 8 }}
            animate={phone ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
            exit={phone ? { y: '100%' } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={phone ? { duration: 0.3, ease: [0.32, 0.72, 0, 1] } : { duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={`${phone ? 'modal-sheet ' : ''}${className}`}
            {...(phone ? panel : {})}
            style={{
              position: 'relative',
              zIndex: 10000,
              margin: phone ? 0 : 'auto',
              width: '100%',
              maxWidth: phone ? 620 : maxWidth,
              maxHeight: phone ? '100%' : 'calc(100dvh - 48px)',
              display: 'flex',
              flexDirection: 'column',
              background: 'var(--color-bg-secondary)',
              borderRadius: phone ? '28px 28px 0 0' : 24,
              boxShadow: 'var(--shadow-pop)',
              // The strip below a sheet that is pulled up has to show.
              overflow: phone ? 'visible' : 'hidden',
            }}
          >
            {/* Header */}
            {phone && !title && !subtitle && <div {...handle}><Grip /></div>}
            {(title || subtitle) && (
              <div {...(phone ? handle : {})}>
              {phone && <Grip />}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  padding: phone ? `4px ${side}px 4px` : '24px 26px 4px',
                }}
              >
                <div>
                  {typeof title === 'string' ? (
                    <h2 className="card-title" style={{ fontSize: 22 }}>{title}</h2>
                  ) : (
                    title
                  )}
                  {subtitle && (
                    <p
                      style={{
                        fontSize: 13.5,
                        color: 'var(--color-text-secondary)',
                        marginTop: 6,
                        marginBottom: 0,
                      }}
                    >
                      {subtitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="btn btn-ghost btn-icon"
                  style={{
                    width: 36,
                    height: 36,
                    marginTop: -6,
                    marginRight: -8,
                    color: 'var(--color-text-muted)',
                    marginLeft: 12,
                    flexShrink: 0,
                  }}
                >
                  <X size={16} />
                </button>
              </div>
              </div>
            )}

            {/* Scrollable Content Body */}
            <div
              style={{
                padding: phone ? `14px ${side}px ${footer ? '20px' : `calc(24px + ${safeBottom})`}` : '18px 26px 24px',
                overflowY: 'auto',
                overscrollBehavior: 'contain',
                flex: 1,
                minHeight: 0,
              }}
            >
              {children}
            </div>

            {/* Pinned Footer */}
            {footer && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: 10,
                  padding: phone ? `12px ${side}px calc(16px + ${safeBottom})` : '14px 26px 20px',
                  borderTop: '1px solid var(--color-border)',
                }}
              >
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
