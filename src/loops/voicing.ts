// ACOUSTIC_GUITAR_LOOP_LIBRARY — chord voicing engine.
//
// This is the "WHAT to play" half of spec section 31 ("the pattern
// describes WHEN to play; the guitar voicing system determines WHAT notes
// to play"). Every loop's notation is chord-agnostic; this module resolves
// a chord symbol (root + quality) to real, playable per-string notes in
// standard tuning, so the exact same loop can render over C, G, Am, F#m7,
// or anything else without a separate audio asset per chord.
//
// Real guitar shapes, not guesswork: a handful of the most common chords
// use their conventional open-position voicing (the shape a guitarist
// actually reaches for); everything else is derived from the two standard
// movable barre-chord templates (E-shape and A-shape), picking whichever
// keeps the barre lowest on the neck.

const STANDARD_TUNING = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'] as const; // string 6 (low) .. string 1 (high)
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const ROOT_ALIASES: Record<string, string> = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#' };

function parseNote(note: string): { pitchClass: number; octave: number } {
  const match = note.match(/^([A-G]#?)(-?\d+)$/);
  if (!match) throw new Error(`Cannot parse note "${note}".`);
  const pitchClass = NOTE_NAMES.indexOf(match[1]);
  if (pitchClass === -1) throw new Error(`Unknown pitch class in "${note}".`);
  return { pitchClass, octave: Number(match[2]) };
}

function noteAtFret(openStringNote: string, fret: number): string {
  const { pitchClass, octave } = parseNote(openStringNote);
  const semitone = pitchClass + fret;
  const newPitchClass = ((semitone % 12) + 12) % 12;
  const octaveShift = Math.floor(semitone / 12);
  return `${NOTE_NAMES[newPitchClass]}${octave + octaveShift}`;
}

export type ChordQuality = 'major' | 'minor' | '7' | 'm7';

export interface ChordVoicing {
  symbol: string;
  root: string;
  quality: ChordQuality;
  /** Fret per string, 6 (low E) .. 1 (high E); null = not played. */
  frets: (number | null)[];
  /** Resolved note per string, same order; null = not played. */
  stringNotes: (string | null)[];
  /** stringNotes filtered to only the strings actually sounding, low to high — for simple ChordShape-style consumers. */
  notes: string[];
}

/** Fret offsets from the barre, string 6 -> string 1. null = string not played in this shape. */
const E_SHAPE: Record<ChordQuality, (number | null)[]> = {
  major: [0, 2, 2, 1, 0, 0],
  minor: [0, 2, 2, 0, 0, 0],
  '7': [0, 2, 0, 1, 0, 0],
  m7: [0, 2, 0, 0, 0, 0],
};
const A_SHAPE: Record<ChordQuality, (number | null)[]> = {
  major: [null, 0, 2, 2, 2, 0],
  minor: [null, 0, 2, 2, 1, 0],
  '7': [null, 0, 2, 0, 2, 0],
  m7: [null, 0, 2, 0, 1, 0],
};

/** Hand-picked open-position shapes for the chords guitarists actually reach for (spec section 43 — "must clearly perceive: that's a guitar", which open strings help sell). */
const OPEN_SHAPES: Partial<Record<string, (number | null)[]>> = {
  C: [null, 3, 2, 0, 1, 0],
  D: [null, null, 0, 2, 3, 2],
  Dm: [null, null, 0, 2, 3, 1],
  E: [0, 2, 2, 1, 0, 0],
  Em: [0, 2, 2, 0, 0, 0],
  G: [3, 2, 0, 0, 0, 3],
  A: [null, 0, 2, 2, 2, 0],
  Am: [null, 0, 2, 2, 1, 0],
  E7: [0, 2, 0, 1, 0, 0],
  A7: [null, 0, 2, 0, 2, 0],
  Em7: [0, 2, 0, 0, 0, 0],
  Am7: [null, 0, 2, 0, 1, 0],
};

function normalizeRoot(root: string): string {
  return ROOT_ALIASES[root] ?? root;
}

/** Parses "Am7", "F#m", "C", "G7" etc into a root + quality. */
export function parseChordSymbol(symbol: string): { root: string; quality: ChordQuality } {
  const match = symbol.match(/^([A-G](?:#|b)?)(m7|m|7)?$/);
  if (!match) throw new Error(`Cannot parse chord symbol "${symbol}".`);
  const root = normalizeRoot(match[1]);
  const qualitySuffix = match[2] ?? '';
  const quality: ChordQuality = qualitySuffix === 'm7' ? 'm7' : qualitySuffix === '7' ? '7' : qualitySuffix === 'm' ? 'minor' : 'major';
  return { root, quality };
}

function buildFromTemplate(root: string, quality: ChordQuality): (number | null)[] {
  const rootIndex = NOTE_NAMES.indexOf(root);
  const eIndex = NOTE_NAMES.indexOf('E');
  const aIndex = NOTE_NAMES.indexOf('A');
  const eBarre = ((rootIndex - eIndex + 12) % 12);
  const aBarre = ((rootIndex - aIndex + 12) % 12);
  const useEShape = eBarre <= aBarre;
  const barreFret = useEShape ? eBarre : aBarre;
  const template = useEShape ? E_SHAPE[quality] : A_SHAPE[quality];
  return template.map((offset) => (offset === null ? null : offset + barreFret));
}

const voicingCache = new Map<string, ChordVoicing>();

/** Resolves a chord symbol to real per-string notes in standard tuning. Chord-agnostic loops call this once per active chord. */
export function getChordVoicing(symbol: string): ChordVoicing {
  const cached = voicingCache.get(symbol);
  if (cached) return cached;

  const { root, quality } = parseChordSymbol(symbol);
  const openKey = quality === 'major' ? root : quality === 'minor' ? `${root}m` : quality === '7' ? `${root}7` : `${root}m7`;
  const frets = OPEN_SHAPES[openKey] ?? buildFromTemplate(root, quality);

  const stringNotes = frets.map((fret, i) => (fret === null ? null : noteAtFret(STANDARD_TUNING[i], fret)));
  const notes = stringNotes.filter((n): n is string => n !== null);

  const voicing: ChordVoicing = { symbol, root, quality, frets, stringNotes, notes };
  voicingCache.set(symbol, voicing);
  return voicing;
}

/** String numbers (6=low E..1=high E) actually sounding in a voicing, low to high. */
export function soundingStrings(voicing: ChordVoicing): number[] {
  const result: number[] = [];
  voicing.frets.forEach((fret, i) => {
    if (fret !== null) result.push(6 - i);
  });
  return result;
}

/** The note for a specific string number (6=low E..1=high E) in a voicing, or null if that string isn't played. */
export function noteForString(voicing: ChordVoicing, stringNumber: number): string | null {
  if (stringNumber < 1 || stringNumber > 6) throw new Error(`String number must be 1-6, got ${stringNumber}.`);
  return voicing.stringNotes[6 - stringNumber];
}

/** The lowest (thickest) currently-sounding string in a voicing — used to render BASS/BASS_CHORD events against whatever shape is actually being played. */
export function lowestSoundingString(voicing: ChordVoicing): number {
  const strings = soundingStrings(voicing);
  if (strings.length === 0) throw new Error(`Voicing for "${voicing.symbol}" has no sounding strings.`);
  return Math.max(...strings);
}

/** The full list of chord symbols the player's chord selector offers (spec section 4). */
export const CHORD_SELECTOR_SYMBOLS = [
  'C', 'Cm', 'C7', 'D', 'Dm', 'D7', 'E', 'Em', 'E7', 'F', 'Fm', 'F7',
  'G', 'Gm', 'G7', 'A', 'Am', 'A7', 'B', 'Bm', 'B7',
  'C#', 'C#m', 'D#', 'D#m', 'F#', 'F#m', 'G#', 'G#m', 'A#', 'A#m',
];
