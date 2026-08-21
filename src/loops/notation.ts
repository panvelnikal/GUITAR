// ACOUSTIC_GUITAR_LOOP_LIBRARY — pattern notation guide & compiler.
//
// The `notation` string on every loop is for HUMANS. This module compiles it
// into `PatternEvent[]` — precisely-timed structured events — which is what
// AIRBAND's selector, audio engine, and tests actually read (spec section 9:
// "Do NOT store the loop only as text"). Every loop is compiled once, at
// data-definition time (see ./defineLoop.ts), so an invalid pattern fails
// immediately as a build/test error rather than at performance time.
//
// ---------------------------------------------------------------------------
// NOTATION GUIDE
// ---------------------------------------------------------------------------
//
// STRUMMING / MUTING / BASS+CHORD (technique STRUM | MUTED | BASS_CHORD):
//   D   down strum          U   up strum
//   B   bass-note emphasis  x   muted/percussive strum
//   d   ghost down (soft)   u   ghost up (soft)
//   -   hold (let ring, no new strum)     *   rest (silence)
//   >X  accent — prefix any token, e.g. ">D" = accented down strum
//   Example: "D - D U - U D U" over 4/4 reads as "1 & 2 & 3 & 4 &".
//
// FINGERSTYLE (technique FINGERSTYLE), set on `fingers`:
//   P = thumb   I = index   M = middle   A = ring
//   >X accents a pluck, e.g. "P >I M I"
//   Optional `strings` (see below) pairs each finger with the string it plucks.
//   Example: fingers "P I M I", strings [5, 3, 2, 3]
//
// ARPEGGIO (technique ARPEGGIO), set on `notation` as string numbers:
//   6 = low E   5 = A   4 = D   3 = G   2 = B   1 = high E
//   >X accents a note, e.g. "5 3 2 >1 3 2"
//   The engine maps each string number to a real pitch using the CURRENT
//   chord voicing — the same pattern therefore plays correctly over any
//   compatible chord (spec section 8/31): "one musical pattern, many chords."
//
// TIMING GRID:
//   Every token is one evenly-spaced slot. The slot count per bar is
//   `numerator(timeSignature) * subdivisionMultiplier`, where the multiplier
//   (1, 2, or 4 — eighth-note feel is 2 for simple meters and 1 for compound
//   meters) is auto-detected from how many tokens the notation has for the
//   stated `bars` — so a mismatched token count fails at compile time
//   instead of silently producing a broken performance (spec section 44:
//   "verify timing is valid").
// ---------------------------------------------------------------------------

import type {
  ChordTypeCompat,
  FingerName,
  PatternEvent,
  PatternEventType,
  TimeSignature,
} from './types';

export function numeratorOf(timeSignature: TimeSignature): number {
  return Number(timeSignature.split('/')[0]);
}

/** Auto-detects the eighth/quarter/sixteenth subdivision from token count — see TIMING GRID above. */
function resolveSubdivision(timeSignature: TimeSignature, bars: number, tokenCount: number): number {
  const numerator = numeratorOf(timeSignature);
  for (const multiplier of [2, 1, 4]) {
    if (numerator * multiplier * bars === tokenCount) return multiplier;
  }
  throw new Error(
    `Pattern length mismatch for ${timeSignature} x${bars} bar(s): got ${tokenCount} tokens, ` +
      `expected ${numerator}*1*${bars}, ${numerator}*2*${bars}, or ${numerator}*4*${bars}.`,
  );
}

function positionForSlot(
  slotIndex: number,
  slotsPerBar: number,
  multiplier: number,
): { bar: number; beat: number } {
  const bar = Math.floor(slotIndex / slotsPerBar) + 1;
  const beat = 1 + (slotIndex % slotsPerBar) / multiplier;
  return { bar, beat: Math.round(beat * 1000) / 1000 };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function splitTokens(source: string): string[] {
  const tokens = source.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) throw new Error('Pattern notation is empty.');
  return tokens;
}

interface CompileContext {
  timeSignature: TimeSignature;
  bars: number;
  velocityBase: number;
  accentBoost: number;
}

const STRUM_TOKEN_TYPES: Record<string, { type: PatternEventType; velocityFactor: number }> = {
  D: { type: 'DOWN', velocityFactor: 1 },
  U: { type: 'UP', velocityFactor: 1 },
  B: { type: 'BASS', velocityFactor: 1 },
  x: { type: 'MUTE', velocityFactor: 0.6 },
  d: { type: 'GHOST_DOWN', velocityFactor: 0.45 },
  u: { type: 'GHOST_UP', velocityFactor: 0.45 },
  '-': { type: 'HOLD', velocityFactor: 0 },
  '*': { type: 'REST', velocityFactor: 0 },
};

export function compileStrumPattern(notation: string, ctx: CompileContext): PatternEvent[] {
  const tokens = splitTokens(notation);
  const multiplier = resolveSubdivision(ctx.timeSignature, ctx.bars, tokens.length);
  const slotsPerBar = numeratorOf(ctx.timeSignature) * multiplier;

  return tokens.map((raw, slot) => {
    const accent = raw.startsWith('>');
    const core = accent ? raw.slice(1) : raw;
    const spec = STRUM_TOKEN_TYPES[core];
    if (!spec) throw new Error(`Unknown strum token "${raw}" (core "${core}").`);
    const { bar, beat } = positionForSlot(slot, slotsPerBar, multiplier);
    let velocity = ctx.velocityBase * spec.velocityFactor;
    if (accent && spec.velocityFactor > 0) velocity = Math.min(1, velocity + ctx.accentBoost);
    return { bar, beat, slot, type: spec.type, accent, velocity: round2(velocity) };
  });
}

const VALID_FINGERS = new Set<FingerName>(['P', 'I', 'M', 'A']);

/** Fingerstyle also accepts '-' (hold) and '*' (rest) for sparse patterns — same semantics as strumming. */
export function compileFingerstylePattern(
  fingers: string,
  strings: number[] | undefined,
  ctx: CompileContext,
): PatternEvent[] {
  const tokens = splitTokens(fingers);
  const multiplier = resolveSubdivision(ctx.timeSignature, ctx.bars, tokens.length);
  const slotsPerBar = numeratorOf(ctx.timeSignature) * multiplier;
  if (strings && strings.length !== tokens.length) {
    throw new Error(`Fingerstyle "strings" length (${strings.length}) must match "fingers" token count (${tokens.length}).`);
  }

  return tokens.map((raw, slot) => {
    const accent = raw.startsWith('>');
    const core = accent ? raw.slice(1) : raw;
    const { bar, beat } = positionForSlot(slot, slotsPerBar, multiplier);

    if (core === '-' || core === '*') {
      return { bar, beat, slot, type: core === '-' ? ('HOLD' as const) : ('REST' as const), accent: false, velocity: 0 };
    }
    if (!VALID_FINGERS.has(core as FingerName)) {
      throw new Error(`Unknown fingerstyle token "${raw}" (core "${core}"). Expected P, I, M, A, "-", or "*".`);
    }
    let velocity = ctx.velocityBase;
    if (accent) velocity = Math.min(1, velocity + ctx.accentBoost);
    return {
      bar,
      beat,
      slot,
      type: 'FINGER' as const,
      finger: core as FingerName,
      string: strings?.[slot],
      accent,
      velocity: round2(velocity),
    };
  });
}

/** Arpeggios also accept '-' (hold) and '*' (rest) — useful for fills that only occupy part of a bar. */
export function compileArpeggioPattern(notation: string, ctx: CompileContext): PatternEvent[] {
  const tokens = splitTokens(notation);
  const multiplier = resolveSubdivision(ctx.timeSignature, ctx.bars, tokens.length);
  const slotsPerBar = numeratorOf(ctx.timeSignature) * multiplier;

  return tokens.map((raw, slot) => {
    const accent = raw.startsWith('>');
    const core = accent ? raw.slice(1) : raw;
    const { bar, beat } = positionForSlot(slot, slotsPerBar, multiplier);

    if (core === '-' || core === '*') {
      return { bar, beat, slot, type: core === '-' ? ('HOLD' as const) : ('REST' as const), accent: false, velocity: 0 };
    }
    const stringNumber = Number(core);
    if (!Number.isInteger(stringNumber) || stringNumber < 1 || stringNumber > 6) {
      throw new Error(`Unknown arpeggio token "${raw}" (core "${core}"). Expected a string number 1-6, "-", or "*".`);
    }
    let velocity = ctx.velocityBase;
    if (accent) velocity = Math.min(1, velocity + ctx.accentBoost);
    return { bar, beat, slot, type: 'STRING' as const, string: stringNumber, accent, velocity: round2(velocity) };
  });
}

export interface CompilePatternInput {
  technique: 'STRUM' | 'FINGERSTYLE' | 'ARPEGGIO' | 'BASS_CHORD' | 'MUTED' | 'HYBRID';
  notation: string;
  fingers?: string;
  strings?: number[];
  timeSignature: TimeSignature;
  bars: number;
  velocityBase: number;
  accentBoost: number;
}

/** Dispatches to the right compiler for a loop's technique. Throws on any invalid/ambiguous pattern. */
export function compilePattern(input: CompilePatternInput): PatternEvent[] {
  const ctx: CompileContext = {
    timeSignature: input.timeSignature,
    bars: input.bars,
    velocityBase: input.velocityBase,
    accentBoost: input.accentBoost,
  };
  switch (input.technique) {
    case 'FINGERSTYLE':
      if (!input.fingers) throw new Error('FINGERSTYLE technique requires `fingers`.');
      return compileFingerstylePattern(input.fingers, input.strings, ctx);
    case 'ARPEGGIO':
      return compileArpeggioPattern(input.notation, ctx);
    case 'STRUM':
    case 'MUTED':
    case 'BASS_CHORD':
    case 'HYBRID':
      return compileStrumPattern(input.notation, ctx);
    default:
      throw new Error(`Unknown technique "${input.technique}".`);
  }
}

// ---------------------------------------------------------------------------
// Bass-string resolution (spec section 20/31): the pattern says "hit the
// bass note now"; this resolves WHICH open string that is for a chord root,
// using the standard EADGBE convention guitarists use for alternating/bass
// runs. AIRBAND's audio engine combines this with the active ChordShape
// (see ../content/chords.ts) to pick the actual pitch.
// ---------------------------------------------------------------------------

const ROOT_BASS_STRING: Record<string, number> = {
  E: 6, F: 6, 'F#': 6, Gb: 6, // low-E-rooted shapes
  A: 5, Bb: 5, 'A#': 5, B: 5,
  D: 4, Eb: 4, 'D#': 4,
  G: 6, // open G chord is conventionally voiced/played from the low E
  C: 5,
};

/** Extracts the letter root (with optional sharp/flat) from a chord symbol like "Am", "F#m7", "C". */
export function chordRoot(symbol: string): string {
  const match = symbol.match(/^[A-G](#|b)?/);
  if (!match) throw new Error(`Cannot parse chord root from symbol "${symbol}".`);
  return match[0];
}

/** Returns the standard-tuning open string (6=low E .. 1=high E) a bass-note event should sound. */
export function resolveBassString(chordSymbol: string): number {
  const root = chordRoot(chordSymbol);
  return ROOT_BASS_STRING[root] ?? 6;
}

export function isChordTypeCompatible(loopTypes: ChordTypeCompat[], chordType: ChordTypeCompat): boolean {
  return loopTypes.includes('ANY') || loopTypes.includes(chordType);
}
