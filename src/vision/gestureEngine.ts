import { classifyPose, type HandPose } from './poseClassifier';
import { StrumDetector } from './strumDetector';
import type { GestureEvent, GestureType, HandSide, TrackedHand } from '../types';

// Unifies the two real detectors below into the single typed gesture stream
// the app (and its debug panel) consume:
//  - StrumDetector: trajectory-based (velocity + cooldown) on the tracked
//    hand point, for STRUM_DOWN / STRUM_UP.
//  - poseClassifier: per-frame geometric classification, for FIST /
//    OPEN_PALM / PINCH, edge-triggered so holding a pose doesn't repeat-fire.
// Each hand side (left/right) gets independent state, so e.g. the right
// hand can strum while the left hand closes into a fist in the same frame.

const POSE_COOLDOWN_MS = 250;
const MIN_POSE_CONFIDENCE = 0.12;
/** Landmark index used for strum trajectory tracking (index-finger MCP — stable on the back of the hand). */
const STRUM_TRACK_POINT = 5;

const POSE_TO_GESTURE: Partial<Record<HandPose, GestureType>> = {
  fist: 'fist',
  open_palm: 'open_palm',
  pinch: 'pinch',
};

interface HandState {
  strumDetector: StrumDetector;
  lastPose: HandPose;
  lastPoseEventAt: number;
}

export class GestureEngine {
  private hands = new Map<HandSide, HandState>();

  private stateFor(side: HandSide): HandState {
    let state = this.hands.get(side);
    if (!state) {
      state = { strumDetector: new StrumDetector(), lastPose: 'none', lastPoseEventAt: -Infinity };
      this.hands.set(side, state);
    }
    return state;
  }

  /** Feed one frame of tracked hands. Returns every gesture event detected this frame (often none). */
  process(hands: TrackedHand[], timestampMs: number): GestureEvent[] {
    const events: GestureEvent[] = [];
    const present = new Set<HandSide>();

    for (const hand of hands) {
      present.add(hand.side);
      const state = this.stateFor(hand.side);

      const strum = state.strumDetector.update(hand.points[STRUM_TRACK_POINT], timestampMs);
      if (strum) {
        events.push({
          gesture: strum.direction === 'down' ? 'strum_down' : 'strum_up',
          hand: hand.side,
          confidence: strum.confidence,
          velocity: strum.velocity,
          timestamp: timestampMs,
        });
      }

      const { pose, confidence } = classifyPose(hand.points);
      const gesture = POSE_TO_GESTURE[pose];
      if (
        gesture &&
        confidence >= MIN_POSE_CONFIDENCE &&
        pose !== state.lastPose &&
        timestampMs - state.lastPoseEventAt >= POSE_COOLDOWN_MS
      ) {
        state.lastPoseEventAt = timestampMs;
        events.push({ gesture, hand: hand.side, confidence, velocity: 0, timestamp: timestampMs });
      }
      state.lastPose = pose;
    }

    // A hand that left the frame stops tracking trajectory/pose state — otherwise its
    // next reappearance would compute velocity across the gap as a false strum, or
    // treat "still curled from last time" as a new fist.
    for (const [side, state] of this.hands) {
      if (!present.has(side)) {
        state.strumDetector.reset();
        state.lastPose = 'none';
      }
    }

    return events;
  }

  reset(): void {
    this.hands.clear();
  }
}
