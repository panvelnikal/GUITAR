// ACOUSTIC_GUITAR_LOOP_LIBRARY — validation tests (spec section 46).
// Every loop is compiled at import time (see defineLoop.ts); this suite
// verifies the compiled result and the metadata contract for the whole
// library, so a bad loop fails CI instead of failing silently at runtime.

import { describe, expect, it } from 'vitest';
import { ACOUSTIC_GUITAR_LOOP_LIBRARY, getLoopById, getLoopsByCategory, searchLoops } from './index';
import type { GuitarLoop, PatternEvent } from './types';

const CATEGORIES = new Set([
  'BASIC_STRUM', 'SOFT_STRUM', 'ROMANTIC', 'CONTEMPORARY', 'INDIE', 'POP', 'BALLAD',
  'FINGERSTYLE', 'ARPEGGIO', 'BASS_CHORD', 'MUTED_PERCUSSIVE', 'SYNCOPATED', 'CINEMATIC',
  'CAMPFIRE', 'EMOTIONAL_SPARSE', 'SECTION', 'TRANSITION', 'FILL', 'TURNAROUND',
]);
const TIME_SIGNATURES = new Set(['4/4', '3/4', '6/8', '12/8']);
const TECHNIQUES = new Set(['STRUM', 'FINGERSTYLE', 'ARPEGGIO', 'BASS_CHORD', 'MUTED', 'HYBRID']);
const INSTRUMENTS = new Set(['GUITAR', 'UKULELE', 'BOTH']);
const VOCAL_DENSITIES = new Set(['LOW', 'MEDIUM', 'HIGH']);
const SECTIONS = new Set([
  'INTRO', 'VERSE', 'PRE_CHORUS', 'CHORUS', 'BRIDGE', 'BREAKDOWN', 'OUTRO', 'TURNAROUND', 'TRANSITION', 'FILL',
]);
const EVENT_TYPES = new Set([
  'DOWN', 'UP', 'BASS', 'MUTE', 'GHOST_DOWN', 'GHOST_UP', 'HOLD', 'REST', 'FINGER', 'STRING',
]);

function slotsPerBar(loop: GuitarLoop): number {
  const numerator = Number(loop.timeSignature.split('/')[0]);
  const tokenCount = loop.events.length;
  return tokenCount / loop.loopLengthBars / numerator;
}

describe('ACOUSTIC_GUITAR_LOOP_LIBRARY — size & identity', () => {
  it('meets the minimum library size target (spec section 3/49: at least 150 loops)', () => {
    expect(ACOUSTIC_GUITAR_LOOP_LIBRARY.length).toBeGreaterThanOrEqual(150);
  });

  it('does not exceed the upper quality-over-quantity target of ~300 loops', () => {
    expect(ACOUSTIC_GUITAR_LOOP_LIBRARY.length).toBeLessThanOrEqual(320);
  });

  it('every loop has a unique ID', () => {
    const ids = ACOUSTIC_GUITAR_LOOP_LIBRARY.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every ID is non-empty and uppercase-with-underscores', () => {
    for (const loop of ACOUSTIC_GUITAR_LOOP_LIBRARY) {
      expect(loop.id).toMatch(/^[A-Z0-9_]+$/);
    }
  });
});

describe('ACOUSTIC_GUITAR_LOOP_LIBRARY — required metadata (spec section 5)', () => {
  it.each(ACOUSTIC_GUITAR_LOOP_LIBRARY)('$id has every required field populated', (loop) => {
    expect(loop.name.length).toBeGreaterThan(0);
    expect(CATEGORIES.has(loop.category)).toBe(true);
    expect(TIME_SIGNATURES.has(loop.timeSignature)).toBe(true);
    expect(loop.bpmMin).toBeGreaterThanOrEqual(30);
    expect(loop.bpmMax).toBeLessThanOrEqual(220);
    expect(loop.bpmMin).toBeLessThan(loop.bpmMax);
    expect(Number.isInteger(loop.difficulty)).toBe(true);
    expect(loop.difficulty).toBeGreaterThanOrEqual(1);
    expect(loop.difficulty).toBeLessThanOrEqual(10);
    expect(Number.isInteger(loop.energy)).toBe(true);
    expect(loop.energy).toBeGreaterThanOrEqual(1);
    expect(loop.energy).toBeLessThanOrEqual(10);
    expect(Number.isInteger(loop.density)).toBe(true);
    expect(loop.density).toBeGreaterThanOrEqual(1);
    expect(loop.density).toBeLessThanOrEqual(10);
    expect(loop.mood.length).toBeGreaterThan(0);
    expect(TECHNIQUES.has(loop.technique)).toBe(true);
    expect(loop.notation.length).toBeGreaterThan(0);
    expect(loop.description.length).toBeGreaterThan(0);
    expect(loop.bestUse.length).toBeGreaterThan(0);
    expect(loop.compatibleChordTypes.length).toBeGreaterThan(0);
    expect(loop.accentInfo.length).toBeGreaterThan(0);
    expect(loop.muteInfo.length).toBeGreaterThan(0);
    expect(loop.velocityBase).toBeGreaterThan(0);
    expect(loop.velocityBase).toBeLessThanOrEqual(1);
    expect(loop.humanizeTimingMs).toBeGreaterThanOrEqual(0);
    expect(loop.humanizeVelocityPct).toBeGreaterThanOrEqual(0);
    expect(loop.loopLengthBars).toBeGreaterThanOrEqual(1);
    expect(loop.variationGroup.length).toBeGreaterThan(0);
    expect(INSTRUMENTS.has(loop.instrument)).toBe(true);
    expect(loop.vocalDensity.length).toBeGreaterThan(0);
    for (const vd of loop.vocalDensity) expect(VOCAL_DENSITIES.has(vd)).toBe(true);
    for (const s of loop.sections) expect(SECTIONS.has(s)).toBe(true);
    expect(loop.genre.length).toBeGreaterThan(0);
  });
});

describe('ACOUSTIC_GUITAR_LOOP_LIBRARY — compiled timing events (spec sections 9 & 44)', () => {
  it.each(ACOUSTIC_GUITAR_LOOP_LIBRARY)('$id compiles to a non-empty, valid structured event list', (loop) => {
    expect(loop.events.length).toBeGreaterThan(0);

    const perBar = slotsPerBar(loop);
    expect(Number.isInteger(perBar)).toBe(true);
    expect([1, 2, 4]).toContain(perBar);

    let previousSlot = -1;
    for (const event of loop.events as PatternEvent[]) {
      expect(EVENT_TYPES.has(event.type)).toBe(true);
      expect(event.slot).toBe(previousSlot + 1);
      previousSlot = event.slot;
      expect(event.bar).toBeGreaterThanOrEqual(1);
      expect(event.bar).toBeLessThanOrEqual(loop.loopLengthBars);
      expect(event.beat).toBeGreaterThanOrEqual(1);
      expect(event.velocity).toBeGreaterThanOrEqual(0);
      expect(event.velocity).toBeLessThanOrEqual(1);
      if (event.type === 'FINGER') expect(['P', 'I', 'M', 'A']).toContain(event.finger);
      if (event.type === 'STRING' || event.type === 'BASS') {
        if (event.string !== undefined) {
          expect(event.string).toBeGreaterThanOrEqual(1);
          expect(event.string).toBeLessThanOrEqual(6);
        }
      }
    }
  });

  it('the loop repeats cleanly: bar count matches loopLengthBars for every loop', () => {
    for (const loop of ACOUSTIC_GUITAR_LOOP_LIBRARY) {
      const bars = new Set(loop.events.map((e) => e.bar));
      expect(bars.size).toBe(loop.loopLengthBars);
    }
  });
});

describe('ACOUSTIC_GUITAR_LOOP_LIBRARY — no meaningless duplicates (spec section 45)', () => {
  it('no two loops share id AND identical (category, notation, bpm) — every entry has a distinct purpose', () => {
    const seen = new Map<string, string>();
    for (const loop of ACOUSTIC_GUITAR_LOOP_LIBRARY) {
      const fingerprint = `${loop.category}::${loop.notation}::${loop.fingers ?? ''}::${loop.bpmMin}-${loop.bpmMax}::${loop.velocityBase}`;
      const existing = seen.get(fingerprint);
      expect(existing, `${loop.id} duplicates ${existing} exactly (same category/pattern/bpm/velocity)`).toBeUndefined();
      seen.set(fingerprint, loop.id);
    }
  });

  it('every loop belongs to a named variation family', () => {
    for (const loop of ACOUSTIC_GUITAR_LOOP_LIBRARY) {
      expect(loop.variationGroup).toMatch(/^[A-Z0-9_]+$/);
    }
  });
});

describe('ACOUSTIC_GUITAR_LOOP_LIBRARY — lookup helpers', () => {
  it('getLoopById finds a known loop and returns undefined for an unknown one', () => {
    expect(getLoopById('ROMANTIC_001')?.name).toBe('Soft Romantic 6/8');
    expect(getLoopById('NOT_A_REAL_ID')).toBeUndefined();
  });

  it('getLoopsByCategory returns only loops of that category', () => {
    const fingerstyle = getLoopsByCategory('FINGERSTYLE');
    expect(fingerstyle.length).toBeGreaterThan(0);
    for (const loop of fingerstyle) expect(loop.category).toBe('FINGERSTYLE');
  });

  it('searchLoops finds loops by free text across mood/description/bestUse', () => {
    expect(searchLoops('romantic').length).toBeGreaterThan(0);
    expect(searchLoops('fingerstyle').length).toBeGreaterThan(0);
    expect(searchLoops('6/8', { timeSignature: '6/8' }).length).toBeGreaterThan(0);
    expect(searchLoops('this text matches nothing in the library at all').length).toBe(0);
  });

  it('searchLoops respects difficulty/energy filters', () => {
    const beginnerFriendly = searchLoops('', { maxDifficulty: 3 });
    for (const loop of beginnerFriendly) expect(loop.difficulty).toBeLessThanOrEqual(3);
  });
});

describe('ACOUSTIC_GUITAR_LOOP_LIBRARY — meter coverage (spec sections 10-13)', () => {
  it('covers all four required time signatures with multiple loops each', () => {
    for (const ts of ['4/4', '3/4', '6/8', '12/8'] as const) {
      const count = ACOUSTIC_GUITAR_LOOP_LIBRARY.filter((l) => l.timeSignature === ts).length;
      expect(count).toBeGreaterThanOrEqual(8);
    }
  });

  it('covers every required category with at least one loop', () => {
    for (const category of CATEGORIES) {
      const count = ACOUSTIC_GUITAR_LOOP_LIBRARY.filter((l) => l.category === category).length;
      expect(count, `category ${category} has no loops`).toBeGreaterThan(0);
    }
  });

  it('covers every technique with at least one loop', () => {
    for (const technique of TECHNIQUES) {
      const count = ACOUSTIC_GUITAR_LOOP_LIBRARY.filter((l) => l.technique === technique).length;
      expect(count, `technique ${technique} has no loops`).toBeGreaterThan(0);
    }
  });
});
