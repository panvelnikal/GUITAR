import { describe, expect, it } from 'vitest';
import { findChord, getBeginnerProgression, getChordLibrary, getFirstChord } from './chords';

describe('chord library', () => {
  it('returns a non-empty chord list for each instrument', () => {
    expect(getChordLibrary('guitar').length).toBeGreaterThan(0);
    expect(getChordLibrary('ukulele').length).toBeGreaterThan(0);
  });

  it('every chord has at least one playable note and friendly description', () => {
    for (const instrument of ['guitar', 'ukulele'] as const) {
      for (const chord of getChordLibrary(instrument)) {
        expect(chord.notes.length).toBeGreaterThan(0);
        expect(chord.description.length).toBeGreaterThan(0);
        expect(['easy', 'medium', 'hard']).toContain(chord.difficulty);
      }
    }
  });

  it('the first chord for each instrument is beginner-easy', () => {
    expect(getFirstChord('guitar').difficulty).toBe('easy');
    expect(getFirstChord('ukulele').difficulty).toBe('easy');
  });

  it('finds a chord by symbol', () => {
    expect(findChord('guitar', 'C')?.name).toBe('C Major');
    expect(findChord('ukulele', 'Am')?.name).toBe('A Minor');
    expect(findChord('guitar', 'Z9')).toBeUndefined();
  });

  it('builds a beginner progression made only of chords that exist in the library', () => {
    const guitarLibrary = getChordLibrary('guitar');
    for (const chord of getBeginnerProgression('guitar')) {
      expect(guitarLibrary).toContainEqual(chord);
    }
  });
});
