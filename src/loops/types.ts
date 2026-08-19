// ACOUSTIC_GUITAR_LOOP_LIBRARY — shared types.
//
// Kept dependency-free (same convention as ../types.ts) so the library and
// its selector can be unit-tested and eventually consumed by the audio
// engine without pulling in React or browser APIs.
//
// A "loop" is a reusable rhythmic/technical PATTERN — when to strum, pluck,
// mute, or accent — never a specific song recording and never tied to one
// chord. The pattern says WHEN to play; the chord-voicing system (see
// ../content/chords.ts and the bass-string helper in ./notation.ts) decides
// WHAT notes to play. See ./notation.ts for the plain-text notation guide.

export type TimeSignature = '4/4' | '3/4' | '6/8' | '12/8';

/**
 * Top-level category. Cross-cutting concerns from the spec (time signature,
 * technique, difficulty, song section, dynamics) are modeled as separate
 * metadata fields on GuitarLoop rather than as more categories, so a single
 * loop can be found by any combination of filters (e.g. "6/8 AND romantic
 * AND fingerstyle AND chorus-suitable") instead of needing one category per
 * lettered spec section.
 */
export type LoopCategory =
  | 'BASIC_STRUM'
  | 'SOFT_STRUM'
  | 'ROMANTIC'
  | 'CONTEMPORARY'
  | 'INDIE'
  | 'POP'
  | 'BALLAD'
  | 'FINGERSTYLE'
  | 'ARPEGGIO'
  | 'BASS_CHORD'
  | 'MUTED_PERCUSSIVE'
  | 'SYNCOPATED'
  | 'CINEMATIC'
  | 'CAMPFIRE'
  | 'EMOTIONAL_SPARSE'
  | 'SECTION'
  | 'TRANSITION'
  | 'FILL'
  | 'TURNAROUND';

export type Technique = 'STRUM' | 'FINGERSTYLE' | 'ARPEGGIO' | 'BASS_CHORD' | 'MUTED' | 'HYBRID';

export type SongSection =
  | 'INTRO'
  | 'VERSE'
  | 'PRE_CHORUS'
  | 'CHORUS'
  | 'BRIDGE'
  | 'BREAKDOWN'
  | 'OUTRO'
  | 'TURNAROUND'
  | 'TRANSITION'
  | 'FILL';

export type VocalDensity = 'LOW' | 'MEDIUM' | 'HIGH';

/** Loops are chord-agnostic by default; a restriction is the exception, not the rule. */
export type ChordTypeCompat = 'ANY' | 'MAJOR' | 'MINOR' | 'SUS' | 'SEVENTH';

export type InstrumentCompat = 'GUITAR' | 'UKULELE' | 'BOTH';

/** One resolved, timed event inside a compiled loop — the machine-readable half of the pattern. */
export type PatternEventType =
  | 'DOWN'
  | 'UP'
  | 'BASS'
  | 'MUTE'
  | 'GHOST_DOWN'
  | 'GHOST_UP'
  | 'HOLD'
  | 'REST'
  | 'FINGER'
  | 'STRING';

export type FingerName = 'P' | 'I' | 'M' | 'A';

export interface PatternEvent {
  /** 1-based bar index within the loop. */
  bar: number;
  /** Fractional beat position within the bar (1-based; e.g. 2.5 = the "&" after beat 2). */
  beat: number;
  /** 0-based slot index across the whole loop, stable regardless of bar length. */
  slot: number;
  type: PatternEventType;
  /** Set when type is FINGER (fingerstyle plucking-hand digit). */
  finger?: FingerName;
  /** Set when type is STRING, or when FINGER/BASS/DOWN/UP specify an explicit string. */
  string?: number;
  accent: boolean;
  /** Resolved 0..1 velocity for this event, before humanization. */
  velocity: number;
}

/** Author-facing input — see ./defineLoop.ts. Kept separate from the compiled GuitarLoop shape. */
export interface LoopInput {
  id: string;
  name: string;
  category: LoopCategory;
  timeSignature: TimeSignature;
  /** [min, max] suitable BPM. */
  bpm: [number, number];
  /** 1 (single downstrokes) .. 10 (expert performance). */
  difficulty: number;
  /** 1 (extremely sparse) .. 10 (maximum performance). */
  energy: number;
  /** 1 (very sparse events) .. 10 (very dense events). */
  density: number;
  mood: string[];
  technique: Technique;
  /** Plain-text pattern notation — see NOTATION_GUIDE in ./notation.ts. */
  notation: string;
  /** Fingerstyle only: P/I/M/A tokens, e.g. "P I M I". */
  fingers?: string;
  /** Optional per-event string numbers (6=low E .. 1=high E), aligned to notation/fingers tokens. */
  strings?: number[];
  description: string;
  bestUse: string;
  chordTypes?: ChordTypeCompat[];
  /** Human-readable accent description, e.g. "Accent on the 'and' of beat 2." */
  accents?: string;
  /** Human-readable mute description, e.g. "Palm-mute all downstrokes." */
  mutes?: string;
  /** Base 0..1 velocity non-accented events resolve to. */
  velocityBase?: number;
  /** Amount added to velocity (before clamping to 1) for accented events. */
  accentBoost?: number;
  humanizeTimingMs?: number;
  humanizeVelocityPct?: number;
  /** Bars the notation spans before repeating. Defaults to 1. */
  bars?: number;
  /** Family/variation-group id, e.g. "BALLAD_FAMILY_01". Required — every loop belongs to a family. */
  family: string;
  section?: SongSection[];
  vocalDensity?: VocalDensity[];
  genre?: string[];
  instrument?: InstrumentCompat;
}

/** Fully compiled loop — the machine-readable record AIRBAND's LoopSelector and audio engine consume. */
export interface GuitarLoop {
  id: string;
  name: string;
  category: LoopCategory;
  timeSignature: TimeSignature;
  bpmMin: number;
  bpmMax: number;
  difficulty: number;
  energy: number;
  density: number;
  mood: string[];
  technique: Technique;
  notation: string;
  fingers?: string;
  strings?: number[];
  description: string;
  bestUse: string;
  compatibleChordTypes: ChordTypeCompat[];
  accentInfo: string;
  muteInfo: string;
  velocityBase: number;
  accentBoost: number;
  humanizeTimingMs: number;
  humanizeVelocityPct: number;
  loopLengthBars: number;
  variationGroup: string;
  sections: SongSection[];
  vocalDensity: VocalDensity[];
  genre: string[];
  instrument: InstrumentCompat;
  /** Structured, precisely-timed events compiled from `notation` (+`fingers`/`strings`). Software reads this, not the text. */
  events: PatternEvent[];
}
