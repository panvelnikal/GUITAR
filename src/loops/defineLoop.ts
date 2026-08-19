// ACOUSTIC_GUITAR_LOOP_LIBRARY — author-facing loop factory.
//
// Every loop in src/loops/data/*.ts is built with `loop(...)`. It fills in
// sensible, musically-reasonable defaults (spec section 5 requires every
// field to be present) and compiles `notation`/`fingers` into structured
// `events` immediately — an invalid pattern throws at module-load time
// (caught by src/loops/library.test.ts), never silently at performance time.

import { compilePattern } from './notation';
import type { GuitarLoop, LoopInput } from './types';

export function loop(input: LoopInput): GuitarLoop {
  const bars = input.bars ?? 1;
  const velocityBase = input.velocityBase ?? 0.6;
  const accentBoost = input.accentBoost ?? 0.25;

  if (input.difficulty < 1 || input.difficulty > 10) {
    throw new Error(`${input.id}: difficulty must be 1-10, got ${input.difficulty}.`);
  }
  if (input.energy < 1 || input.energy > 10) {
    throw new Error(`${input.id}: energy must be 1-10, got ${input.energy}.`);
  }
  if (input.density < 1 || input.density > 10) {
    throw new Error(`${input.id}: density must be 1-10, got ${input.density}.`);
  }
  if (input.bpm[0] >= input.bpm[1]) {
    throw new Error(`${input.id}: bpm min must be less than bpm max.`);
  }

  const events = compilePattern({
    technique: input.technique,
    notation: input.notation,
    fingers: input.fingers,
    strings: input.strings,
    timeSignature: input.timeSignature,
    bars,
    velocityBase,
    accentBoost,
  });

  return {
    id: input.id,
    name: input.name,
    category: input.category,
    timeSignature: input.timeSignature,
    bpmMin: input.bpm[0],
    bpmMax: input.bpm[1],
    difficulty: input.difficulty,
    energy: input.energy,
    density: input.density,
    mood: input.mood,
    technique: input.technique,
    notation: input.notation,
    fingers: input.fingers,
    strings: input.strings,
    description: input.description,
    bestUse: input.bestUse,
    compatibleChordTypes: input.chordTypes ?? ['ANY'],
    accentInfo: input.accents ?? 'No emphasized strokes — even dynamic throughout.',
    muteInfo: input.mutes ?? 'No muted strokes in this pattern.',
    velocityBase,
    accentBoost,
    humanizeTimingMs: input.humanizeTimingMs ?? 12,
    humanizeVelocityPct: input.humanizeVelocityPct ?? 8,
    loopLengthBars: bars,
    variationGroup: input.family,
    sections: input.section ?? [],
    vocalDensity: input.vocalDensity ?? ['MEDIUM'],
    genre: input.genre ?? ['contemporary-acoustic'],
    instrument: input.instrument ?? 'BOTH',
    events,
  };
}
