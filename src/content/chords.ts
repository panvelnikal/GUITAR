import type { ChordShape, Instrument } from '../types';

// Beginner-friendly open-position voicings. Guitar chords sit in the
// standard EADGBE open-chord register; ukulele chords sit in the
// GCEA register (higher and brighter, per spec section 35).

const guitarChords: ChordShape[] = [
  {
    name: 'C Major',
    symbol: 'C',
    notes: ['C3', 'E3', 'G3', 'C4', 'E4'],
    difficulty: 'easy',
    description: 'A bright, happy chord. Great first chord to learn.',
  },
  {
    name: 'G Major',
    symbol: 'G',
    notes: ['G2', 'B2', 'D3', 'G3', 'B3', 'G4'],
    difficulty: 'easy',
    description: 'A big, full sound. Used in thousands of songs.',
  },
  {
    name: 'D Major',
    symbol: 'D',
    notes: ['D3', 'A3', 'D4', 'F#4'],
    difficulty: 'easy',
    description: 'A crisp, ringing chord that pairs well with G.',
  },
  {
    name: 'E Minor',
    symbol: 'Em',
    notes: ['E2', 'B2', 'E3', 'G3', 'B3', 'E4'],
    difficulty: 'easy',
    description: 'A gentle, a little sad sound. Only two fingers needed.',
  },
  {
    name: 'A Minor',
    symbol: 'Am',
    notes: ['A2', 'E3', 'A3', 'C4', 'E4'],
    difficulty: 'easy',
    description: 'A soft, thoughtful chord, close cousin to C Major.',
  },
  {
    name: 'F Major (easy)',
    symbol: 'F',
    notes: ['F3', 'A3', 'C4'],
    difficulty: 'medium',
    description: 'A simplified shape that skips the tricky full barre.',
  },
];

const ukuleleChords: ChordShape[] = [
  {
    name: 'C Major',
    symbol: 'C',
    notes: ['C4', 'E4', 'G4', 'C5'],
    difficulty: 'easy',
    description: 'The easiest ukulele chord — just one finger.',
  },
  {
    name: 'G Major',
    symbol: 'G',
    notes: ['G4', 'B4', 'D4', 'G4'],
    difficulty: 'medium',
    description: 'A bright, cheerful sound. Three fingers.',
  },
  {
    name: 'A Minor',
    symbol: 'Am',
    notes: ['A4', 'C4', 'E4', 'A4'],
    difficulty: 'easy',
    description: 'A gentle, mellow chord, also just one finger.',
  },
  {
    name: 'F Major',
    symbol: 'F',
    notes: ['F4', 'A4', 'C5', 'F5'],
    difficulty: 'easy',
    description: 'A warm, full chord used with C, G, and Am a lot.',
  },
];

const chordsByInstrument: Record<Instrument, ChordShape[]> = {
  guitar: guitarChords,
  ukulele: ukuleleChords,
};

export function getChordLibrary(instrument: Instrument): ChordShape[] {
  return chordsByInstrument[instrument];
}

export function getFirstChord(instrument: Instrument): ChordShape {
  return chordsByInstrument[instrument][0];
}

export function findChord(instrument: Instrument, symbol: string): ChordShape | undefined {
  return chordsByInstrument[instrument].find((chord) => chord.symbol === symbol);
}

/** A simple, friendly beginner progression per instrument (spec sections 32/36). */
export function getBeginnerProgression(instrument: Instrument): ChordShape[] {
  if (instrument === 'guitar') {
    return ['C', 'G', 'Am', 'F'].map((symbol) => findChord('guitar', symbol)!);
  }
  return ['C', 'F', 'G', 'Am'].map((symbol) => findChord('ukulele', symbol)!);
}
