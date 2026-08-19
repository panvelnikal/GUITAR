// Shared domain types for AIRBAND AI.
// Keep this file dependency-free so pure logic (audio, gestures) can be
// unit-tested without pulling in React or browser APIs.

export type Instrument = 'guitar' | 'ukulele';

export type PerformanceMode = 'auto' | 'balanced' | 'performance';

export type UxMode = 'beginner' | 'guided' | 'expert';

/** Status of a hardware/subsystem check, shown with icon + text + color together (never color alone). */
export type ReadinessStatus = 'idle' | 'checking' | 'ready' | 'warning' | 'error';

export type OnboardingStage =
  | 'welcome'
  | 'camera-check'
  | 'mic-check'
  | 'instrument-select'
  | 'gesture-tutorial'
  | 'celebration'
  | 'main-stage';

export interface ChordShape {
  /** Display name, e.g. "C Major". */
  name: string;
  /** Short label used on chord chips, e.g. "C". */
  symbol: string;
  /** Notes (with octave) played together, e.g. ["C4", "E4", "G4"]. */
  notes: string[];
  /** Beginner-friendly difficulty rating. */
  difficulty: 'easy' | 'medium' | 'hard';
  /** A plain-language description a 10-year-old can follow. */
  description: string;
}

export type StrumDirection = 'down' | 'up';

export interface StrumEvent {
  direction: StrumDirection;
  /** 0..1 confidence estimate from the gesture detector. */
  confidence: number;
  /** Raw vertical speed that triggered this event, normalized landmark-units / second. */
  velocity: number;
  /** ms timestamp the strum was detected at. */
  timestamp: number;
}

export interface HandPoint {
  x: number;
  y: number;
  z: number;
}

/** Which of the user's hands this is, corrected for the mirrored preview (see HandTracker.ts). */
export type HandSide = 'left' | 'right';

export interface TrackedHand {
  /** All 21 MediaPipe hand landmarks for this hand. */
  points: HandPoint[];
  side: HandSide;
  /** MediaPipe's handedness classification confidence, 0..1 (not gesture confidence). */
  handednessConfidence: number;
}

/** The full gesture vocabulary the app currently recognizes from real hand landmarks. */
export type GestureType = 'strum_down' | 'strum_up' | 'fist' | 'open_palm' | 'pinch';

export interface GestureEvent {
  gesture: GestureType;
  hand: HandSide;
  /** 0..1 confidence for this specific event. */
  confidence: number;
  /** Normalized landmark-space speed at detection time; 0 for static-pose gestures (fist/open_palm/pinch). */
  velocity: number;
  timestamp: number;
}

/** A permission/device error, always paired with a plain-language explanation and a recovery action. */
export interface RecoverableError {
  title: string;
  message: string;
  /** Labels for the recovery buttons the screen should offer. */
  actions: string[];
}
