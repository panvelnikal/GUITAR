import { describe, expect, it } from 'vitest';
import { chordRoot, compilePattern, compileStrumPattern, isChordTypeCompatible, resolveBassString } from './notation';

const ctx = { timeSignature: '4/4' as const, bars: 1, velocityBase: 0.6, accentBoost: 0.25 };

describe('compileStrumPattern', () => {
  it('matches the spec\'s worked example beat positions', () => {
    const events = compileStrumPattern('D - D U - U D U', ctx);
    expect(events.map((e) => ({ beat: e.beat, type: e.type }))).toEqual([
      { beat: 1, type: 'DOWN' },
      { beat: 1.5, type: 'HOLD' },
      { beat: 2, type: 'DOWN' },
      { beat: 2.5, type: 'UP' },
      { beat: 3, type: 'HOLD' },
      { beat: 3.5, type: 'UP' },
      { beat: 4, type: 'DOWN' },
      { beat: 4.5, type: 'UP' },
    ]);
  });

  it('boosts velocity for accented tokens without exceeding 1', () => {
    const events = compileStrumPattern('>D U D U', ctx);
    expect(events[0].accent).toBe(true);
    expect(events[0].velocity).toBeCloseTo(Math.min(1, 0.6 + 0.25));
    expect(events[1].accent).toBe(false);
  });

  it('applies a reduced velocity factor to ghost and muted strokes', () => {
    const events = compileStrumPattern('D d U x', ctx);
    expect(events[1].velocity).toBeLessThan(events[0].velocity);
    expect(events[3].velocity).toBeLessThan(events[0].velocity);
  });

  it('throws when the token count does not fit any valid subdivision', () => {
    expect(() => compileStrumPattern('D U U', ctx)).toThrow(/Pattern length mismatch/);
  });

  it('throws on an unrecognized token', () => {
    expect(() => compileStrumPattern('D Q D U', ctx)).toThrow(/Unknown strum token/);
  });

  it('auto-detects the subdivision from bar count for a two-bar pattern', () => {
    const events = compileStrumPattern('D U D U D U D U D U D U D U D U', { ...ctx, bars: 2 });
    expect(events).toHaveLength(16);
    expect(events[8].bar).toBe(2);
    expect(events[8].beat).toBe(1);
  });
});

describe('compilePattern dispatch', () => {
  it('routes FINGERSTYLE to the fingerstyle compiler', () => {
    const events = compilePattern({ technique: 'FINGERSTYLE', notation: '', fingers: 'P I M I', timeSignature: '4/4', bars: 1, velocityBase: 0.6, accentBoost: 0.2 });
    expect(events.every((e) => e.type === 'FINGER')).toBe(true);
  });

  it('routes ARPEGGIO to the arpeggio compiler', () => {
    const events = compilePattern({ technique: 'ARPEGGIO', notation: '6 5 4 3', timeSignature: '4/4', bars: 1, velocityBase: 0.6, accentBoost: 0.2 });
    expect(events.map((e) => e.string)).toEqual([6, 5, 4, 3]);
  });

  it('throws when FINGERSTYLE is requested without fingers', () => {
    expect(() =>
      compilePattern({ technique: 'FINGERSTYLE', notation: '', timeSignature: '4/4', bars: 1, velocityBase: 0.6, accentBoost: 0.2 }),
    ).toThrow(/requires `fingers`/);
  });
});

describe('resolveBassString / chordRoot', () => {
  it('resolves common chord roots to their conventional bass string', () => {
    expect(resolveBassString('C')).toBe(5);
    expect(resolveBassString('G')).toBe(6);
    expect(resolveBassString('D')).toBe(4);
    expect(resolveBassString('Em')).toBe(6);
    expect(resolveBassString('Am')).toBe(5);
    expect(resolveBassString('F')).toBe(6);
  });

  it('parses roots with sharps', () => {
    expect(chordRoot('F#m7')).toBe('F#');
    expect(resolveBassString('F#m')).toBe(6);
  });
});

describe('isChordTypeCompatible', () => {
  it('treats ANY as compatible with every chord type', () => {
    expect(isChordTypeCompatible(['ANY'], 'MINOR')).toBe(true);
    expect(isChordTypeCompatible(['MAJOR'], 'MINOR')).toBe(false);
    expect(isChordTypeCompatible(['MAJOR', 'MINOR'], 'MINOR')).toBe(true);
  });
});
