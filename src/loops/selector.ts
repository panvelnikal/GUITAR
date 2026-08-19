// ACOUSTIC_GUITAR_LOOP_LIBRARY — LoopSelector (spec sections 34-43).
//
// Pure, framework-free selection logic (same convention as
// ../vision/strumDetector.ts) so it can be unit-tested without audio or
// microphone input. This is the decision layer between AIRBAND's singer
// analysis pipeline and the guitar performance:
//
//   microphone -> SingerAnalyzer -> key/tempo/melody -> HarmonyEngine
//   -> section/energy -> LoopSelector (this file) -> GuitarPerformance -> audio
//
// SingerAnalyzer/HarmonyEngine/ArrangementEngine themselves are out of scope
// here (see README Roadmap, "Real-time singer mode") — this module defines
// the contract they will call into once that DSP pipeline exists.

import { ACOUSTIC_GUITAR_LOOP_LIBRARY } from './index';
import type { GuitarLoop, InstrumentCompat, LoopCategory, SongSection, TimeSignature, VocalDensity } from './types';

export interface LoopSelectionInput {
  section?: SongSection;
  tempo?: number;
  timeSignature?: TimeSignature;
  /** Desired 1-10 energy; loops close to this score highest. */
  energy?: number;
  vocalDensity?: VocalDensity;
  genre?: string;
  instrument?: InstrumentCompat;
  /** Upper bound on difficulty — see MODES below for the beginner/advanced presets. */
  maxDifficulty?: number;
  category?: LoopCategory;
  gestureState?: GestureState;
}

export interface ScoredLoop {
  loop: GuitarLoop;
  score: number;
}

/**
 * spec section 27 (VOCAL-AWARE LOOPS): HIGH vocal density -> sparse guitar
 * (low density loops score higher); LOW vocal density -> more guitar
 * activity is welcome (high density loops score higher).
 */
function vocalDensityFit(loopDensity: number, vocalDensity?: VocalDensity): number {
  if (!vocalDensity) return 1;
  const target = vocalDensity === 'HIGH' ? 2 : vocalDensity === 'MEDIUM' ? 5 : 8.5;
  return 1 - Math.abs(loopDensity - target) / 10;
}

function closeness(value: number, target: number, range: number): number {
  return 1 - Math.min(1, Math.abs(value - target) / range);
}

/** Ranks the library against a selection context. Highest score first (spec section 34). */
export function selectLoops(input: LoopSelectionInput, loops: GuitarLoop[] = ACOUSTIC_GUITAR_LOOP_LIBRARY, limit = 5): ScoredLoop[] {
  const candidates = loops.filter((loop) => {
    if (input.timeSignature && loop.timeSignature !== input.timeSignature) return false;
    if (input.instrument && loop.instrument !== 'BOTH' && loop.instrument !== input.instrument) return false;
    if (input.maxDifficulty !== undefined && loop.difficulty > input.maxDifficulty) return false;
    if (input.category && loop.category !== input.category) return false;
    if (input.tempo !== undefined && (input.tempo < loop.bpmMin - 10 || input.tempo > loop.bpmMax + 10)) return false;
    if (input.section && loop.sections.length > 0 && !loop.sections.includes(input.section)) return false;
    return true;
  });

  const scored = candidates.map((loop) => {
    let score = 0;
    let weight = 0;

    if (input.tempo !== undefined) {
      const mid = (loop.bpmMin + loop.bpmMax) / 2;
      const halfRange = Math.max(1, (loop.bpmMax - loop.bpmMin) / 2);
      score += 2 * (input.tempo >= loop.bpmMin && input.tempo <= loop.bpmMax ? 1 : closeness(input.tempo, mid, halfRange * 3));
      weight += 2;
    }
    if (input.energy !== undefined) {
      score += 2 * closeness(loop.energy, input.energy, 6);
      weight += 2;
    }
    if (input.vocalDensity) {
      score += 2 * vocalDensityFit(loop.density, input.vocalDensity);
      weight += 2;
    }
    if (input.section) {
      score += loop.sections.includes(input.section) ? 1 : 0.4;
      weight += 1;
    }
    if (input.genre) {
      score += loop.genre.some((g) => g.toLowerCase().includes(input.genre!.toLowerCase())) ? 1 : 0.3;
      weight += 1;
    }

    const normalized = weight > 0 ? score / weight : 0.5;
    return { loop, score: Math.round(normalized * 1000) / 1000 };
  });

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}

// ---------------------------------------------------------------------------
// MODES (spec sections 42-43)
// ---------------------------------------------------------------------------

export function filterForBeginnerMode(loops: GuitarLoop[] = ACOUSTIC_GUITAR_LOOP_LIBRARY): GuitarLoop[] {
  return loops.filter((l) => l.difficulty >= 1 && l.difficulty <= 3);
}

export function filterForAdvancedMode(loops: GuitarLoop[] = ACOUSTIC_GUITAR_LOOP_LIBRARY): GuitarLoop[] {
  return loops.filter((l) => l.difficulty >= 4 && l.difficulty <= 10);
}

// ---------------------------------------------------------------------------
// REAL-TIME LOOP SWITCHING & CROSSFADE (spec sections 35-36)
// ---------------------------------------------------------------------------

export type SwitchGranularity = 'beat' | 'half-bar' | 'bar' | 'phrase';

/**
 * Returns the next musically-safe boundary (in beats, 1-based within the
 * loop's own timeline) at or after `positionInBeats` where a loop switch may
 * occur — never mid-beat. `phraseBars` defaults to 4 (spec: "prefer end of
 * bar or phrase boundary when possible").
 */
export function nextSafeSwitchBeat(
  positionInBeats: number,
  timeSignature: TimeSignature,
  granularity: SwitchGranularity,
  phraseBars = 4,
): number {
  const beatsPerBar = Number(timeSignature.split('/')[0]);
  const stepBeats =
    granularity === 'beat' ? 1 : granularity === 'half-bar' ? beatsPerBar / 2 : granularity === 'bar' ? beatsPerBar : beatsPerBar * phraseBars;
  return Math.ceil(positionInBeats / stepBeats) * stepBeats;
}

/** A short, tempo-scaled crossfade window so switching compatible patterns never sounds like a hard cut. */
export function recommendedCrossfadeMs(bpm: number): number {
  const beatMs = 60000 / bpm;
  return Math.round(Math.min(400, Math.max(60, beatMs * 0.5)));
}

// ---------------------------------------------------------------------------
// HUMANIZATION (spec section 37)
// ---------------------------------------------------------------------------

export interface HumanizedEvent {
  slot: number;
  timingOffsetMs: number;
  velocity: number;
}

/** Deterministic mulberry32 PRNG so humanization is reproducible in tests while still varying per event/seed. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Applies bounded timing/velocity jitter from a loop's own humanization
 * settings — never enough to make the rhythm sound sloppy (spec: "Never
 * randomize so much that the rhythm becomes sloppy"), which is why both
 * knobs live on the loop and are small by default (see defineLoop.ts).
 */
export function applyHumanization(loop: GuitarLoop, seed = 1): HumanizedEvent[] {
  const random = mulberry32(seed);
  return loop.events
    .filter((e) => e.type !== 'HOLD' && e.type !== 'REST')
    .map((e) => {
      const timingOffsetMs = (random() * 2 - 1) * loop.humanizeTimingMs;
      const velocityJitter = (random() * 2 - 1) * (loop.humanizeVelocityPct / 100);
      const velocity = Math.min(1, Math.max(0, e.velocity * (1 + velocityJitter)));
      return { slot: e.slot, timingOffsetMs: Math.round(timingOffsetMs), velocity: Math.round(velocity * 100) / 100 };
    });
}

// ---------------------------------------------------------------------------
// GESTURE INTEGRATION (spec sections 39-41)
// ---------------------------------------------------------------------------

export type GestureState = 'STRUM_DOWN' | 'STRUM_UP' | 'OPEN_PALM' | 'FIST' | 'PINCH' | 'NONE';

export type GestureAction =
  | { kind: 'MANUAL_STROKE'; direction: 'DOWN' | 'UP' }
  | { kind: 'ENERGY_DELTA'; delta: number }
  | { kind: 'MUTE' }
  | { kind: 'TRIGGER_FILL' }
  | { kind: 'NONE' };

/** Hybrid-mode gesture -> performance-action mapping (spec section 39). */
export function resolveGestureAction(gesture: GestureState): GestureAction {
  switch (gesture) {
    case 'STRUM_DOWN':
      return { kind: 'MANUAL_STROKE', direction: 'DOWN' };
    case 'STRUM_UP':
      return { kind: 'MANUAL_STROKE', direction: 'UP' };
    case 'OPEN_PALM':
      return { kind: 'ENERGY_DELTA', delta: 1 };
    case 'FIST':
      return { kind: 'MUTE' };
    case 'PINCH':
      return { kind: 'TRIGGER_FILL' };
    default:
      return { kind: 'NONE' };
  }
}

/** In AUTO mode the gesture stream is ignored entirely — AIRBAND drives loop selection and performance alone (spec section 40). */
export function isAutoMode(mode: 'auto' | 'hybrid'): boolean {
  return mode === 'auto';
}
