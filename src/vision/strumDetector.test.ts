import { describe, expect, it } from 'vitest';
import { StrumDetector } from './strumDetector';

const p = (x: number, y: number) => ({ x, y, z: 0 });

describe('StrumDetector', () => {
  it('reports nothing on the very first sample (no velocity yet)', () => {
    const detector = new StrumDetector();
    expect(detector.update(p(0.5, 0.3), 0)).toBeNull();
  });

  it('detects a fast downward swipe as a "down" strum', () => {
    const detector = new StrumDetector();
    detector.update(p(0.5, 0.2), 0);
    const event = detector.update(p(0.5, 0.5), 50); // 0.3 units in 50ms = 6/s
    expect(event).not.toBeNull();
    expect(event?.direction).toBe('down');
    expect(event?.confidence).toBeGreaterThan(0);
  });

  it('detects a fast upward swipe as an "up" strum', () => {
    const detector = new StrumDetector();
    detector.update(p(0.5, 0.5), 0);
    const event = detector.update(p(0.5, 0.2), 50);
    expect(event?.direction).toBe('up');
  });

  it('ignores slow, small hand drift', () => {
    const detector = new StrumDetector();
    detector.update(p(0.5, 0.3), 0);
    const event = detector.update(p(0.5, 0.31), 100);
    expect(event).toBeNull();
  });

  it('will not fire twice for one continuous swipe (cooldown)', () => {
    const detector = new StrumDetector({ cooldownMs: 200 });
    detector.update(p(0.5, 0.1), 0);
    const first = detector.update(p(0.5, 0.4), 40);
    const second = detector.update(p(0.5, 0.7), 80);
    expect(first).not.toBeNull();
    expect(second).toBeNull();
  });

  it('allows a new strum after the cooldown elapses', () => {
    const detector = new StrumDetector({ cooldownMs: 100 });
    detector.update(p(0.5, 0.1), 0);
    const first = detector.update(p(0.5, 0.4), 40);
    detector.update(p(0.5, 0.4), 200);
    const second = detector.update(p(0.5, 0.7), 260);
    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
  });

  it('ignores samples separated by a large time gap (tracking loss)', () => {
    const detector = new StrumDetector();
    detector.update(p(0.5, 0.1), 0);
    const event = detector.update(p(0.5, 0.9), 5000);
    expect(event).toBeNull();
  });

  it('resets internal state', () => {
    const detector = new StrumDetector();
    detector.update(p(0.5, 0.1), 0);
    detector.update(p(0.5, 0.4), 40);
    detector.reset();
    expect(detector.update(p(0.5, 0.9), 45)).toBeNull();
  });
});
