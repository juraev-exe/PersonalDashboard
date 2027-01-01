// ============================================
// LifeOS — Pages next to each other
// ============================================
// On phones the finger drags the page, with the next one visible beside it.
// Taps and swipes share one path: both change the address, and the pages slide
// from wherever they are now, so a new move can take over a running one.
// On a computer a new page fades in.

import { startTransition, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Route, Routes, useLocation, useNavigate, type Location } from 'react-router-dom';
import { decideShare, rubberband, settleTime, SpeedTracker, swipeAxis, swipeStep } from '../../lib/swipe';
import { endTabDrag, tabDrag } from '../../lib/tabDrag';
import { buzz } from '../../services/haptics';
import { toneAt } from './navConfig';
import { pageAt, preloadPage } from './pages';

type Step = 1 | -1;

interface Panes {
  current: string;
  /** The page next to it while something moves. */
  beside: string | null;
  /** Where that one is: 1 is right, -1 is left. */
  side: Step;
  /** In the order they were opened. Moving one in the document would restart its animations and videos. */
  keys: string[];
  /**
   * A page that was put beside the current one by a swipe. It stays out of reach until the slide
   * is over: `inert` restyles everything in it, which would cost frames in the middle of one.
   */
  asleep: string | null;
  /** Where the page was scrolled to when it was left. */
  scrolled: number;
}

const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const NO_SWIPE = 'input, textarea, select, iframe, [contenteditable="true"], [role="dialog"], [data-no-swipe]';

const stillMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const shift = (px: number) => `translate3d(${px}px, 0, 0)`;
const merge = (keys: string[], ...wanted: (string | null)[]) => {
  const kept = keys.filter((k) => wanted.includes(k));
  return [...kept, ...wanted.filter((k): k is string => k !== null && !kept.includes(k))];
};

/** Something else already moves sideways there. */
function ownsGesture(target: Element, root: HTMLElement, mouse: boolean): boolean {
  if (target.closest(NO_SWIPE) || (mouse && target.closest('[draggable="true"]'))) return true;
  for (let el: Element | null = target; el && el !== root; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  }
  return false;
}

export default function PagePager({ order, phone, bare, railClass }: {
  /** The pages in the bottom bar, left to right. Swiping goes through these. */
  order: string[];
  phone: boolean;
  /** This page takes the whole screen, without the usual space around it. */
  bare: string | null;
  railClass: string;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { pathname } = location;
  const main = useRef<HTMLElement>(null);

  const [panes, setPanes] = useState<Panes>(() => ({ current: pathname, beside: null, side: 1, keys: [pathname], asleep: null, scrolled: 0 }));

  /** 0 fades. A page that is not in the bar opens from the right, and going back closes it again. */
  const directionTo = (from: string, to: string): Step | 0 => {
    if (!phone || stillMotion()) return 0;
    const a = order.indexOf(from);
    const b = order.indexOf(to);
    if (a < 0 && b < 0) return 0;
    if (a < 0) return -1;
    return b < 0 || b > a ? 1 : -1;
  };

  // The address changed: the new page and the one it replaces appear in the same paint.
  if (panes.current !== pathname) {
    const direction = directionTo(panes.current, pathname);
    const beside = direction ? panes.current : null;
    setPanes({ current: pathname, beside, side: direction === 1 ? -1 : 1, keys: merge(panes.keys, pathname, beside), asleep: panes.asleep, scrolled: window.scrollY });
  }

  // What a page was opened with. The one that is leaving must not see the new address.
  const opened = useRef(new Map<string, Location>());

  const move = useRef({
    beside: null as string | null,
    side: 1 as Step,
    offset: 0,
    running: [] as Animation[],
    /** Speed of the finger when it let go, for the slide that follows. */
    speed: 0,
    pointer: null as number | null,
    dragging: false,
  });
  const live = useRef({ order, bare, navigate, current: pathname });

  const width = () => main.current?.clientWidth || window.innerWidth;
  const pane = (key: string | null) =>
    [...(main.current?.children ?? [])].find((el): el is HTMLElement => el instanceof HTMLElement && el.dataset.pane === key);

  const place = () => {
    const m = move.current;
    const now = pane(live.current.current);
    const next = pane(m.beside);
    if (now) now.style.transform = shift(m.offset);
    if (next) next.style.transform = shift(m.offset + m.side * width());
  };

  /** Puts a page beside the current one at the right height, ending at the bottom of the screen so it can't make the document longer. */
  const anchor = (el: HTMLElement, top: number) => {
    const start = main.current?.getBoundingClientRect().top ?? 0;
    el.style.top = `${top}px`;
    el.style.height = `${Math.max(0, window.innerHeight - start - top)}px`;
  };

  const release = (el: HTMLElement | undefined) => {
    if (el) el.style.transform = el.style.top = el.style.height = '';
  };

  /** Freezes a running slide where it is on screen. */
  const halt = (key: string) => {
    const m = move.current;
    if (m.running.length === 0) return;
    const el = pane(key);
    if (el) m.offset = new DOMMatrixReadOnly(getComputedStyle(el).transform).m41;
    m.running.forEach((a) => a.cancel());
    m.running = [];
  };

  const finish = () => {
    const m = move.current;
    m.running = [];
    m.offset = 0;
    m.beside = null;
    release(pane(live.current.current));
    delete main.current?.dataset.moving;
    setPanes((p) => (p.beside === null && p.asleep === null && p.keys.length === 1 ? p : { ...p, beside: null, asleep: null, keys: merge(p.keys, p.current) }));
  };

  const settle = (speed: number) => {
    const m = move.current;
    const from = m.offset;
    m.offset = 0;
    place();
    const timing = { duration: settleTime(from, speed), easing: EASE };
    const slide = (el: HTMLElement | undefined, rest: number) =>
      el?.animate?.([{ transform: shift(from + rest) }, { transform: shift(rest) }], timing);
    const running = from === 0 || stillMotion()
      ? []
      : [slide(pane(live.current.current), 0), slide(pane(m.beside), m.side * width())].filter((a): a is Animation => Boolean(a));
    if (running.length === 0) return finish();
    m.running = running;
    Promise.all(running.map((a) => a.finished)).then(
      () => { if (m.running === running) finish(); },
      () => {}, // Cancelled: whatever took over also cleans up.
    );
  };

  const shown = useRef(panes.current);
  useLayoutEffect(() => {
    live.current = { order, bare, navigate, current: panes.current };
  });

  useLayoutEffect(() => {
    opened.current.set(pathname, location);
  }, [pathname, location]);

  // Slides from the old page to the new one.
  useLayoutEffect(() => {
    if (shown.current === panes.current) return;
    shown.current = panes.current;
    const m = move.current;
    const from = panes.beside;
    halt(from ?? panes.current);
    // Going back in the middle of a swipe ends it here, because letting go is no longer ours to see.
    m.pointer = null;
    m.dragging = false;
    m.beside = from;
    m.side = panes.side;
    m.offset = from ? m.offset - panes.side * width() : 0;
    const speed = m.speed;
    m.speed = 0;

    release(pane(panes.current));
    const leaving = pane(from);
    if (leaving) leaving.style.height = '0px';
    window.scrollTo?.({ top: 0, behavior: 'instant' });
    if (leaving) {
      anchor(leaving, window.scrollY - panes.scrolled);
      main.current!.dataset.moving = '';
    } else {
      pane(panes.current)?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
    }
    endTabDrag();
    settle(speed);
  }, [panes.current]);

  // A page that was put beside the current one by a swipe.
  useLayoutEffect(() => {
    const el = pane(panes.beside);
    // The one that is leaving already has its place.
    if (!el || el.style.height) return;
    // It opens at its top, however far down this one is.
    anchor(el, window.scrollY);
    place();
  }, [panes.beside]);

  useEffect(() => () => move.current.running.forEach((a) => a.cancel()), []);

  // Ready before the first swipe.
  useEffect(() => {
    if (!phone) return;
    const timer = setTimeout(() => order.forEach(preloadPage), 1200);
    return () => clearTimeout(timer);
  }, [phone, order]);

  useEffect(() => {
    const root = main.current;
    if (!root || !phone) return;
    const m = move.current;
    const tracker = new SpeedTracker();
    let startX = 0;
    let startY = 0;
    let base = 0;
    let target: Element | null = null;
    let swallow = false;

    const neighbour = (step: Step): string | null => {
      const { order: tabs, current } = live.current;
      const at = tabs.indexOf(current);
      return at < 0 ? null : tabs[at + step] ?? null;
    };

    const show = (step: Step) => {
      const key = neighbour(step);
      if (key === m.beside && (key === null || m.side === step)) return;
      m.beside = key;
      m.side = step;
      // Opened by a swipe, so without what an earlier visit was asked to do.
      if (key) opened.current.set(key, { pathname: key, search: '', hash: '', state: null, key: `beside-${key}` } as Location);
      const { current } = live.current;
      // The page under the finger keeps moving while the next one is being drawn.
      startTransition(() => setPanes((p) => (p.current === current ? { ...p, beside: key, side: step, asleep: key && !p.keys.includes(key) ? key : p.asleep, keys: merge(p.keys, current, key) } : p)));
    };

    const leaving = (e: Event) => e.target instanceof Element && e.target.closest('.is-beside') !== null;

    const down = (e: PointerEvent, from: EventTarget | null = e.target) => {
      if (m.dragging || !e.isPrimary || e.button !== 0 || !(from instanceof Element)) return;
      m.pointer = null;
      const { order: tabs, current, bare: whole } = live.current;
      if (whole === current || !tabs.includes(current) || ownsGesture(from, root, e.pointerType === 'mouse')) return;
      m.pointer = e.pointerId;
      target = from;
      startX = e.clientX;
      startY = e.clientY;
      tracker.reset(e.clientX, e.timeStamp);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== m.pointer) return;
      tracker.add(e.clientX, e.timeStamp);
      const dx = e.clientX - startX;
      if (!m.dragging) {
        const axis = swipeAxis(dx, e.clientY - startY);
        if (!axis) return;
        // A row that opens to the left takes that swipe, and any swipe while it is open.
        const row = target?.closest<HTMLElement>('[data-swipe-row]');
        if (axis === 'y' || (row && (dx < 0 || row.dataset.swipeRow === 'open'))) {
          m.pointer = null;
          return;
        }
        halt(live.current.current);
        base = m.offset - decideShare(dx);
        m.dragging = true;
        root.dataset.moving = '';
        root.setPointerCapture?.(e.pointerId);
        window.getSelection()?.removeAllRanges();
      }
      const raw = base + dx;
      if (raw) show(raw < 0 ? 1 : -1);
      const limit = width();
      m.offset = m.beside ? Math.max(-limit, Math.min(limit, raw)) : rubberband(raw, limit);
      place();
      tabDrag.setState({ to: m.beside, progress: Math.abs(m.offset) / limit, held: true });
    };

    const end = (e: PointerEvent) => {
      if (e.pointerId !== m.pointer) return;
      m.pointer = null;
      if (!m.dragging) return;
      m.dragging = false;
      swallow = true;
      setTimeout(() => { swallow = false; }, 0);

      tracker.add(e.clientX, e.timeStamp);
      const { speed } = tracker;
      const step = e.type === 'pointercancel' ? 0 : swipeStep(m.offset, speed, width());
      if (!m.beside || step !== m.side) {
        endTabDrag();
        settle(speed);
        return;
      }
      m.speed = speed;
      tabDrag.setState({ to: m.beside, progress: 1, held: false });
      buzz();
      void live.current.navigate(m.beside);
    };

    // Nothing on the page that slides away can be used any more, but a new swipe may start there.
    const downOnLeaving = (e: PointerEvent) => {
      if (!leaving(e)) return;
      e.stopPropagation();
      down(e, root);
    };

    // Letting go over a button is the end of the swipe, not a press.
    const click = (e: MouseEvent) => {
      if (!swallow && !leaving(e)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    // Dragging a link or a picture with a mouse would end the swipe.
    const dragStart = (e: DragEvent) => { if (m.pointer !== null) e.preventDefault(); };

    const downHere = (e: PointerEvent) => down(e);
    root.addEventListener('pointerdown', downOnLeaving, true);
    root.addEventListener('pointerdown', downHere);
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerup', end);
    root.addEventListener('pointercancel', end);
    root.addEventListener('click', click, true);
    root.addEventListener('dragstart', dragStart);
    return () => {
      root.removeEventListener('pointerdown', downOnLeaving, true);
      root.removeEventListener('pointerdown', downHere);
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerup', end);
      root.removeEventListener('pointercancel', end);
      root.removeEventListener('click', click, true);
      root.removeEventListener('dragstart', dragStart);
    };
  }, [phone]);

  return (
    <main ref={main} className={`app-main${railClass}`}>
      {panes.keys.map((key) => {
        const here = key === panes.current;
        const at = key === pathname ? location : opened.current.get(key) ?? { ...location, pathname: key, state: null };
        return (
          <div
            key={key}
            data-pane={key}
            // Its own colour, so it doesn't take the one of the page beside it.
            data-tone={toneAt(key)}
            className={`app-pane${here ? '' : ' is-beside'}${bare === key ? ' is-bare' : ''}`}
            aria-hidden={!here}
            inert={key === panes.asleep}
          >
            <div className={bare === key ? undefined : 'app-page'}>
              <Routes location={at}>
                <Route path="*" element={pageAt(key)} />
              </Routes>
            </div>
          </div>
        );
      })}
    </main>
  );
}
