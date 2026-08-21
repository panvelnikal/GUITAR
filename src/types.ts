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
  | 'main-stage'
  | 'loop-player';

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
  /** ms timestamp the strum was detected at. */
  timestamp: number;
}

export interface HandPoint {
  x: number;
  y: number;
  z: number;
}

/** A permission/device error, always paired with a plain-language explanation and a recovery action. */
export interface RecoverableError {
  title: string;
  message: string;
  /** Labels for the recovery buttons the screen should offer. */
  actions: string[];
}
