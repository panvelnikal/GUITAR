import { describe, expect, it } from 'vitest';
import { GestureEngine } from './gestureEngine';
import type { HandPoint, TrackedHand } from '../types';

function neutralHand(overrides: Record<number, HandPoint> = {}): HandPoint[] {
  const neutral: HandPoint = { x: 0.5, y: 0.5, z: 0 };
  // A deliberately mixed pose (some fingers curled, some extended) so
  // classifyPose reliably resolves to 'none' and never interferes with
  // strum-only tests.
  const mixed: Record<number, HandPoint> = {
    0: { x: 0.5, y: 0.9, z: 0 },
    5: { x: 0.4, y: 0.6, z: 0 },
    9: { x: 0.47, y: 0.55, z: 0 },
    13: { x: 0.54, y: 0.58, z: 0 },
    17: { x: 0.6, y: 0.65, z: 0 },
    4: { x: 0.3, y: 0.5, z: 0 },
    8: { x: 0.35, y: 0.15, z: 0 }, // extended
    12: { x: 0.47, y: 0.1, z: 0 }, // extended
    16: { x: 0.51, y: 0.66, z: 0 }, // curled
    20: { x: 0.52, y: 0.66, z: 0 }, // curled
  };
  const merged = { ...mixed, ...overrides };
  return Array.from({ length: 21 }, (_, i) => merged[i] ?? neutral);
}

const FIST: Record<number, HandPoint> = {
  0: { x: 0.5, y: 0.9, z: 0 },
  5: { x: 0.4, y: 0.6, z: 0 },
  9: { x: 0.47, y: 0.55, z: 0 },
  13: { x: 0.54, y: 0.58, z: 0 },
  17: { x: 0.6, y: 0.65, z: 0 },
  4: { x: 0.3, y: 0.5, z: 0 },
  8: { x: 0.49, y: 0.63, z: 0 },
  12: { x: 0.48, y: 0.64, z: 0 },
  16: { x: 0.51, y: 0.66, z: 0 },
  20: { x: 0.52, y: 0.66, z: 0 },
};

function hand(side: 'left' | 'right', points: HandPoint[]): TrackedHand {
  return { points, side, handednessConfidence: 0.95 };
}

describe('GestureEngine', () => {
  it('emits strum_down for a fast downward swipe of the tracked point', () => {
    const engine = new GestureEngine();
    const points = neutralHand({ 5: { x: 0.5, y: 0.2, z: 0 } });
    engine.process([hand('right', points)], 0);

    const downPoints = neutralHand({ 5: { x: 0.5, y: 0.5, z: 0 } });
    const events = engine.process([hand('right', downPoints)], 50);

    expect(events).toHaveLength(1);
    expect(events[0].gesture).toBe('strum_down');
    expect(events[0].hand).toBe('right');
    expect(events[0].velocity).toBeGreaterThan(0);
  });

  it('emits fist once when the hand closes, and does not repeat while held', () => {
    const engine = new GestureEngine();
    engine.process([hand('right', neutralHand())], 0);
    const firstClose = engine.process([hand('right', neutralHand(FIST))], 100);
    const stillClosed = engine.process([hand('right', neutralHand(FIST))], 200);

    expect(firstClose.map((e) => e.gesture)).toEqual(['fist']);
    expect(stillClosed).toHaveLength(0);
  });

  it('tracks left and right hands independently in the same frame', () => {
    const engine = new GestureEngine();
    engine.process(
      [hand('right', neutralHand({ 5: { x: 0.5, y: 0.2, z: 0 } })), hand('left', neutralHand())],
      0,
    );
    const events = engine.process(
      [
        hand('right', neutralHand({ 5: { x: 0.5, y: 0.5, z: 0 } })), // fast downward swipe
        hand('left', neutralHand(FIST)), // closes into a fist
      ],
      50,
    );

    const gestures = events.map((e) => `${e.hand}:${e.gesture}`).sort();
    expect(gestures).toEqual(['left:fist', 'right:strum_down']);
  });

  it('resets a hand that leaves the frame so its reappearance does not fire a false strum', () => {
    const engine = new GestureEngine();
    engine.process([hand('right', neutralHand({ 5: { x: 0.5, y: 0.1, z: 0 } }))], 0);
    engine.process([], 40); // hand leaves the frame
    const events = engine.process([hand('right', neutralHand({ 5: { x: 0.5, y: 0.9, z: 0 } }))], 80);

    expect(events).toHaveLength(0);
  });

  it('re-arms a pose gesture after the hand releases it', () => {
    const engine = new GestureEngine();
    engine.process([hand('right', neutralHand())], 0);
    const first = engine.process([hand('right', neutralHand(FIST))], 100);
    engine.process([hand('right', neutralHand())], 400); // release back to neutral
    const second = engine.process([hand('right', neutralHand(FIST))], 700);

    expect(first.map((e) => e.gesture)).toEqual(['fist']);
    expect(second.map((e) => e.gesture)).toEqual(['fist']);
  });
});
