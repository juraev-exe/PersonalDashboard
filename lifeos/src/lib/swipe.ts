// What every sideways swipe shares: is it one, where does it go, how fast does it settle.
// Brought over from WhereDidItGo.

const DECIDE_DISTANCE = 10;
const FLICK_VELOCITY = 0.2;

/** Null until the finger has moved far enough to tell a swipe from a scroll. */
export function swipeAxis(dx: number, dy: number): 'x' | 'y' | null {
  if (Math.abs(dx) < DECIDE_DISTANCE && Math.abs(dy) < DECIDE_DISTANCE) return null;
  return Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
}

/** The part of the move that was only needed to recognise the swipe. */
export const decideShare = (dx: number) => Math.sign(dx) * Math.min(Math.abs(dx), DECIDE_DISTANCE);

/**
 * Where a released swipe goes: 1 for the next page, -1 for the one before, 0 to go back.
 * A flick decides by its own direction, so flicking back cancels a long drag.
 */
export function swipeStep(offset: number, velocity: number, width: number): 1 | -1 | 0 {
  if (offset === 0) return 0;
  const step = offset < 0 ? 1 : -1;
  if (Math.abs(velocity) > FLICK_VELOCITY) return velocity < 0 === offset < 0 ? step : 0;
  return Math.abs(offset) > Math.min(width * 0.35, 140) ? step : 0;
}

/** Milliseconds to settle. The curve starts 2.25 times faster than its average, so this carries on at the finger's speed. */
export function settleTime(distance: number, velocity: number): number {
  const matched = velocity ? (Math.abs(distance) * 2.25) / Math.abs(velocity) : 300;
  return Math.min(300, Math.max(160, matched));
}

/** Pulling past an edge gets harder the further it goes. */
export function rubberband(over: number, size: number, give = 0.25): number {
  const far = Math.abs(over);
  return far === 0 ? 0 : (Math.sign(over) * far * size * give) / (size + give * far);
}

/** Speed over the last 100 ms, in pixels per ms. */
export class SpeedTracker {
  private samples: { t: number; x: number }[] = [];

  reset(x: number, t: number): void {
    this.samples = [{ t, x }];
  }

  add(x: number, t: number): void {
    this.samples.push({ t, x });
    while (this.samples.length > 2 && this.samples[0].t < t - 100) this.samples.shift();
  }

  get speed(): number {
    const first = this.samples[0];
    const last = this.samples[this.samples.length - 1];
    if (!first || first === last) return 0;
    return (last.x - first.x) / Math.max(last.t - first.t, 1);
  }
}
