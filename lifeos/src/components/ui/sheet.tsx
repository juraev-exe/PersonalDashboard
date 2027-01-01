// What makes a panel at the bottom of a phone feel like a sheet: a grip, and a drag down to close.

import { useEffect, useState, type PointerEvent } from 'react';
import { useDragControls, type PanInfo } from 'framer-motion';

/** Far enough, or a quick flick down. */
export const letsGo = ({ offset, velocity }: Pick<PanInfo, 'offset' | 'velocity'>) =>
  offset.y > 120 || (offset.y > 24 && velocity.y > 450);

/** `panel` goes on the motion element that moves, `handle` on the part that is held. */
export function useSheetDrag(onClose: () => void) {
  const controls = useDragControls();
  return {
    panel: {
      drag: 'y' as const,
      dragControls: controls,
      dragListener: false,
      // Without onClose it springs back. Pulled up it hardly gives.
      dragConstraints: { top: 0, bottom: 0 },
      dragElastic: { top: 0.04, bottom: 1 },
      dragTransition: { bounceStiffness: 420, bounceDamping: 40 },
      onDragEnd: (_: unknown, info: PanInfo) => {
        if (letsGo(info)) onClose();
      },
    },
    handle: {
      className: 'sheet-handle',
      onPointerDown: (e: PointerEvent) => {
        if (!(e.target as Element).closest('button, a, input')) controls.start(e);
      },
    },
  };
}

/** How much of the screen the keyboard covers. Android makes the page smaller by itself, iPhones do not. */
export function useKeyboardHeight(watch: boolean): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const view = window.visualViewport;
    if (!watch || !view) return;
    const measure = () => setHeight(view.scale > 1.01 ? 0 : Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop)));
    measure();
    view.addEventListener('resize', measure);
    view.addEventListener('scroll', measure);
    return () => {
      view.removeEventListener('resize', measure);
      view.removeEventListener('scroll', measure);
    };
  }, [watch]);
  return height;
}

export const Grip = () => <span className="sheet-grip" aria-hidden="true" />;
