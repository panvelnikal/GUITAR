import type { HandPoint, StrumDirection, StrumEvent } from '../types';

// Pure, framework-free gesture logic so it can be unit-tested without a
// camera, MediaPipe, or a DOM. Fed one normalized hand point per video
// frame (e.g. the index-finger MCP joint), it watches for a fast vertical
// swipe and reports a strum with a direction and confidence.
//
// Coordinates follow MediaPipe convention: x/y normalized to [0, 1] within
// the video frame, y increasing downward.

export interface StrumDetectorOptions {
  /** Minimum vertical speed (normalized units / second) to count as a strum. */
  velocityThreshold: number;
  /** Minimum time between two strums, so one swipe never fires twice. */
  cooldownMs: number;
  /** Discard samples further apart than this — treat as a tracking gap, not motion. */
  maxSampleGapMs: number;
}

export const DEFAULT_STRUM_OPTIONS: StrumDetectorOptions = {
  velocityThreshold: 1.1,
  cooldownMs: 220,
  maxSampleGapMs: 250,
};

interface Sample {
  point: HandPoint;
  timestampMs: number;
}

export class StrumDetector {
  private readonly options: StrumDetectorOptions;
  private previous: Sample | null = null;
  private lastStrumAt = -Infinity;

  constructor(options: Partial<StrumDetectorOptions> = {}) {
    this.options = { ...DEFAULT_STRUM_OPTIONS, ...options };
  }

  /** Feed the latest tracked hand point. Returns a StrumEvent if this sample completes a strum. */
  update(point: HandPoint, timestampMs: number): StrumEvent | null {
    const prev = this.previous;
    this.previous = { point, timestampMs };

    if (!prev) return null;

    const dtMs = timestampMs - prev.timestampMs;
    if (dtMs <= 0 || dtMs > this.options.maxSampleGapMs) return null;

    const dtSeconds = dtMs / 1000;
    const velocityY = (point.y - prev.point.y) / dtSeconds;

    if (Math.abs(velocityY) < this.options.velocityThreshold) return null;
    if (timestampMs - this.lastStrumAt < this.options.cooldownMs) return null;

    this.lastStrumAt = timestampMs;
    const direction: StrumDirection = velocityY > 0 ? 'down' : 'up';
    const confidence = clamp01(Math.abs(velocityY) / (this.options.velocityThreshold * 2));

    return { direction, confidence, velocity: Math.abs(velocityY), timestamp: timestampMs };
  }

  reset(): void {
    this.previous = null;
    this.lastStrumAt = -Infinity;
  }
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
