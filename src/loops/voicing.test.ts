import { describe, expect, it } from 'vitest';
import {
  CHORD_SELECTOR_SYMBOLS,
  getChordVoicing,
  lowestSoundingString,
  noteForString,
  parseChordSymbol,
  soundingStrings,
} from './voicing';

describe('parseChordSymbol', () => {
  it('parses root and quality', () => {
    expect(parseChordSymbol('C')).toEqual({ root: 'C', quality: 'major' });
    expect(parseChordSymbol('Am')).toEqual({ root: 'A', quality: 'minor' });
    expect(parseChordSymbol('G7')).toEqual({ root: 'G', quality: '7' });
    expect(parseChordSymbol('Dm7')).toEqual({ root: 'D', quality: 'm7' });
  });

  it('normalizes flat spellings to their sharp equivalent', () => {
    expect(parseChordSymbol('Bb')).toEqual({ root: 'A#', quality: 'major' });
    expect(parseChordSymbol('Eb')).toEqual({ root: 'D#', quality: 'major' });
  });

  it('throws on an unparseable symbol', () => {
    expect(() => parseChordSymbol('H')).toThrow();
    expect(() => parseChordSymbol('Cmaj7')).toThrow();
  });
});

describe('getChordVoicing — hand-picked open shapes match known-correct guitar voicings', () => {
  it('C major matches the conventional open C shape', () => {
    const v = getChordVoicing('C');
    expect(v.stringNotes).toEqual([null, 'C3', 'E3', 'G3', 'C4', 'E4']);
  });

  it('G major matches the conventional open G shape', () => {
    const v = getChordVoicing('G');
    expect(v.stringNotes).toEqual(['G2', 'B2', 'D3', 'G3', 'B3', 'G4']);
  });

  it('E minor matches the conventional open Em shape', () => {
    const v = getChordVoicing('Em');
    expect(v.stringNotes).toEqual(['E2', 'B2', 'E3', 'G3', 'B3', 'E4']);
  });

  it('A minor matches the conventional open Am shape', () => {
    const v = getChordVoicing('Am');
    expect(v.stringNotes).toEqual([null, 'A2', 'E3', 'A3', 'C4', 'E4']);
  });
});

describe('getChordVoicing — barre-derived shapes', () => {
  it('F major resolves to the standard E-shape barre at fret 1', () => {
    const v = getChordVoicing('F');
    expect(v.frets).toEqual([1, 3, 3, 2, 1, 1]);
  });

  it('B minor resolves to the standard A-shape barre at fret 2', () => {
    const v = getChordVoicing('Bm');
    expect(v.frets).toEqual([null, 2, 4, 4, 3, 2]);
  });

  it('the lowest sounding string is always the chord root pitch class', () => {
    for (const symbol of CHORD_SELECTOR_SYMBOLS) {
      const v = getChordVoicing(symbol);
      expect(v.notes.length).toBeGreaterThan(0);
      const lowest = v.stringNotes.find((n) => n !== null)!;
      expect(lowest.replace(/-?\d+$/, '')).toBe(v.root);
    }
  });

  it('caches repeated lookups (same object identity)', () => {
    expect(getChordVoicing('C')).toBe(getChordVoicing('C'));
  });
});

describe('soundingStrings / noteForString / lowestSoundingString', () => {
  it('lists only the strings actually played, low to high string number', () => {
    const v = getChordVoicing('C');
    expect(soundingStrings(v)).toEqual([5, 4, 3, 2, 1]);
  });

  it('resolves a specific string to its note, or null if muted', () => {
    const v = getChordVoicing('C');
    expect(noteForString(v, 5)).toBe('C3');
    expect(noteForString(v, 6)).toBeNull();
    expect(() => noteForString(v, 7)).toThrow();
  });

  it('finds the lowest sounding string for bass-note events', () => {
    expect(lowestSoundingString(getChordVoicing('C'))).toBe(5);
    expect(lowestSoundingString(getChordVoicing('G'))).toBe(6);
    expect(lowestSoundingString(getChordVoicing('Am'))).toBe(5);
  });
});

describe('CHORD_SELECTOR_SYMBOLS', () => {
  it('every offered chord symbol resolves without throwing', () => {
    for (const symbol of CHORD_SELECTOR_SYMBOLS) {
      expect(() => getChordVoicing(symbol)).not.toThrow();
    }
  });
});
