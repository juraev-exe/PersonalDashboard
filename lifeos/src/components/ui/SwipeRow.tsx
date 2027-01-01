import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, type PanInfo } from 'framer-motion';
import { Trash2 } from 'lucide-react';
import { useIsMobile } from '../../hooks/useMediaQuery';
import { buzz } from '../../services/haptics';

const ACTION = 76;

/** Where the row rests after a swipe: a flick counts as well as a long pull. */
export const staysOpen = (x: number, speed: number) => (Math.abs(speed) > 300 ? speed < 0 : x < -ACTION * 0.45);

/**
 * A row that shows Delete when it is swiped to the left on a phone.
 * `data-swipe-row` tells the page swipe to leave it alone.
 */
export default function SwipeRow({ name, onDelete, className = '', children }: {
  name: string;
  onDelete: () => unknown;
  className?: string;
  children: ReactNode;
}) {
  const phone = useIsMobile();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  /** The row was open when the finger came down, so this touch only closes it. */
  const closing = useRef(false);
  const x = useMotionValue(0);

  const rest = (next: boolean, speed = 0) => {
    setOpen(next);
    const to = next ? -ACTION : 0;
    if (reduce) x.set(to);
    else animate(x, to, { type: 'spring', stiffness: 420, damping: 40, velocity: speed });
  };

  // Touching anything else closes it.
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!row.current?.contains(e.target as Node)) rest(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  // Neither a swipe nor the tap that closes the row presses what is under the finger.
  const press = (e: MouseEvent) => {
    if (!dragged.current && !closing.current) return;
    closing.current = false;
    e.preventDefault();
    e.stopPropagation();
  };

  const remove = async () => {
    const el = row.current;
    buzz('remove');
    if (el && !reduce) await animate(el, { height: 0, opacity: 0 }, { duration: 0.18, ease: [0.32, 0.72, 0, 1] });
    await onDelete();
    // Still here, so it was not deleted.
    if (!row.current) return;
    row.current.style.height = row.current.style.opacity = '';
    rest(false);
  };

  if (!phone) return <div className={className}>{children}</div>;
  // These rows are a little wider than what is around them.
  const list = className.includes('list-row');

  return (
    <div ref={row} className={`swipe-row${list ? ' is-list' : ''}`} data-swipe-row={open ? 'open' : 'closed'}>
      <button type="button" className="swipe-row-delete" aria-label={`Delete ${name}`} aria-hidden={!open} tabIndex={open ? 0 : -1} onClick={() => void remove()}>
        <Trash2 size={18} />
      </button>
      <motion.div
        className={`swipe-row-front ${className}`}
        style={{ x }}
        drag="x"
        dragDirectionLock
        dragMomentum={false}
        dragConstraints={{ left: -ACTION, right: 0 }}
        dragElastic={{ left: 0.18, right: 0 }}
        onPointerDown={() => { dragged.current = false; closing.current = open; }}
        onPointerUp={() => { if (closing.current && !dragged.current) rest(false); }}
        onDirectionLock={(axis) => { if (axis === 'x') dragged.current = true; }}
        onDragEnd={(_: unknown, info: PanInfo) => {
          const next = staysOpen(x.get(), info.velocity.x);
          if (next && !open) buzz();
          rest(next, info.velocity.x);
        }}
        onClickCapture={press}
      >
        {children}
      </motion.div>
    </div>
  );
}
