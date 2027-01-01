import { describe, expect, it } from 'vitest';
import { rubberband, settleTime, SpeedTracker, swipeAxis, swipeStep } from './swipe';

describe('swipeAxis', () => {
  it('waits until the finger has moved far enough', () => expect(swipeAxis(6, 4)).toBeNull());
  it('tells sideways from up and down', () => {
    expect(swipeAxis(-30, 8)).toBe('x');
    expect(swipeAxis(12, 40)).toBe('y');
  });
  it('takes a slanted move for scrolling', () => expect(swipeAxis(20, 19)).toBe('y'));
});

describe('swipeStep', () => {
  it('goes on after a long pull and back after a short one', () => {
    expect(swipeStep(-200, 0, 390)).toBe(1);
    expect(swipeStep(200, 0, 390)).toBe(-1);
    expect(swipeStep(-80, 0, 390)).toBe(0);
  });
  it('follows a flick, also when it goes against a long pull', () => {
    expect(swipeStep(-30, -0.6, 390)).toBe(1);
    expect(swipeStep(-200, 0.6, 390)).toBe(0);
  });
});

it('settles faster after a faster finger, within limits', () => {
  expect(settleTime(300, 0)).toBe(300);
  expect(settleTime(300, 3)).toBe(225);
  expect(settleTime(20, 3)).toBe(160);
});

it('gives less and less past the edge', () => {
  expect(rubberband(0, 390)).toBe(0);
  expect(rubberband(-100, 390)).toBeCloseTo(-rubberband(100, 390));
  expect(rubberband(200, 390)).toBeLessThan(2 * rubberband(100, 390));
});

it('measures only the last moment of the move', () => {
  const tracker = new SpeedTracker();
  tracker.reset(0, 0);
  tracker.add(300, 100); // fast at first
  tracker.add(300, 250);
  tracker.add(300, 300); // then held still
  expect(tracker.speed).toBe(0);
});
