import { describe, expect, it } from 'vitest';
import { ACOUSTIC_GUITAR_LOOP_LIBRARY } from './index';
import {
  applyHumanization,
  filterForAdvancedMode,
  filterForBeginnerMode,
  nextSafeSwitchBeat,
  recommendedCrossfadeMs,
  resolveGestureAction,
  selectLoops,
} from './selector';

describe('selectLoops', () => {
  it('ranks candidates and returns highest score first', () => {
    const results = selectLoops({ timeSignature: '6/8', energy: 3, vocalDensity: 'HIGH', tempo: 75 });
    expect(results.length).toBeGreaterThan(0);
    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1].score).toBeGreaterThanOrEqual(results[i].score);
    }
    for (const { loop } of results) expect(loop.timeSignature).toBe('6/8');
  });

  it('prefers sparse loops for HIGH vocal density and denser loops for LOW vocal density', () => {
    const highVocal = selectLoops({ timeSignature: '4/4', vocalDensity: 'HIGH' }, ACOUSTIC_GUITAR_LOOP_LIBRARY, 10);
    const lowVocal = selectLoops({ timeSignature: '4/4', vocalDensity: 'LOW' }, ACOUSTIC_GUITAR_LOOP_LIBRARY, 10);
    const avgDensity = (results: typeof highVocal) => results.reduce((sum, r) => sum + r.loop.density, 0) / results.length;
    expect(avgDensity(highVocal)).toBeLessThan(avgDensity(lowVocal));
  });

  it('respects a maxDifficulty ceiling', () => {
    const results = selectLoops({ maxDifficulty: 2 }, ACOUSTIC_GUITAR_LOOP_LIBRARY, 50);
    for (const { loop } of results) expect(loop.difficulty).toBeLessThanOrEqual(2);
  });

  it('filters by section when the loop declares specific sections', () => {
    const results = selectLoops({ section: 'CHORUS' }, ACOUSTIC_GUITAR_LOOP_LIBRARY, 50);
    for (const { loop } of results) {
      if (loop.sections.length > 0) expect(loop.sections).toContain('CHORUS');
    }
  });
});

describe('mode filters', () => {
  it('beginner mode only returns difficulty 1-3', () => {
    for (const loop of filterForBeginnerMode()) {
      expect(loop.difficulty).toBeGreaterThanOrEqual(1);
      expect(loop.difficulty).toBeLessThanOrEqual(3);
    }
  });

  it('advanced mode only returns difficulty 4-10', () => {
    for (const loop of filterForAdvancedMode()) {
      expect(loop.difficulty).toBeGreaterThanOrEqual(4);
      expect(loop.difficulty).toBeLessThanOrEqual(10);
    }
  });

  it('beginner and advanced modes partition the library with no overlap', () => {
    const beginnerIds = new Set(filterForBeginnerMode().map((l) => l.id));
    const advancedIds = new Set(filterForAdvancedMode().map((l) => l.id));
    for (const id of beginnerIds) expect(advancedIds.has(id)).toBe(false);
    expect(beginnerIds.size + advancedIds.size).toBe(ACOUSTIC_GUITAR_LOOP_LIBRARY.length);
  });
});

describe('nextSafeSwitchBeat', () => {
  it('never returns a boundary before the current position', () => {
    expect(nextSafeSwitchBeat(2.5, '4/4', 'bar')).toBeGreaterThanOrEqual(2.5);
    expect(nextSafeSwitchBeat(1, '4/4', 'beat')).toBe(1);
  });

  it('rounds up to the next bar boundary', () => {
    expect(nextSafeSwitchBeat(2.5, '4/4', 'bar')).toBe(4);
    expect(nextSafeSwitchBeat(0.5, '3/4', 'bar')).toBe(3);
  });

  it('rounds up to the next phrase boundary (default 4 bars)', () => {
    expect(nextSafeSwitchBeat(5, '4/4', 'phrase')).toBe(16);
  });

  it('rounds up to the next half-bar boundary', () => {
    expect(nextSafeSwitchBeat(1, '4/4', 'half-bar')).toBe(2);
    expect(nextSafeSwitchBeat(2.1, '4/4', 'half-bar')).toBe(4);
  });
});

describe('recommendedCrossfadeMs', () => {
  it('stays within a sane bound across a wide tempo range', () => {
    for (const bpm of [40, 60, 90, 120, 160, 200]) {
      const ms = recommendedCrossfadeMs(bpm);
      expect(ms).toBeGreaterThanOrEqual(60);
      expect(ms).toBeLessThanOrEqual(400);
    }
  });
});

describe('applyHumanization', () => {
  it('never pushes velocity outside 0..1 and is deterministic for a given seed', () => {
    const loop = ACOUSTIC_GUITAR_LOOP_LIBRARY.find((l) => l.id === 'STRUM_006')!;
    const first = applyHumanization(loop, 42);
    const second = applyHumanization(loop, 42);
    expect(first).toEqual(second);
    for (const event of first) {
      expect(event.velocity).toBeGreaterThanOrEqual(0);
      expect(event.velocity).toBeLessThanOrEqual(1);
      expect(Math.abs(event.timingOffsetMs)).toBeLessThanOrEqual(loop.humanizeTimingMs);
    }
  });

  it('excludes HOLD and REST events, which never sound', () => {
    const loop = ACOUSTIC_GUITAR_LOOP_LIBRARY.find((l) => l.id === 'EMOTIONAL_SPARSE_002')!;
    expect(applyHumanization(loop)).toHaveLength(0);
  });
});

describe('resolveGestureAction', () => {
  it('maps every gesture to its documented action', () => {
    expect(resolveGestureAction('STRUM_DOWN')).toEqual({ kind: 'MANUAL_STROKE', direction: 'DOWN' });
    expect(resolveGestureAction('STRUM_UP')).toEqual({ kind: 'MANUAL_STROKE', direction: 'UP' });
    expect(resolveGestureAction('OPEN_PALM').kind).toBe('ENERGY_DELTA');
    expect(resolveGestureAction('FIST')).toEqual({ kind: 'MUTE' });
    expect(resolveGestureAction('PINCH')).toEqual({ kind: 'TRIGGER_FILL' });
    expect(resolveGestureAction('NONE')).toEqual({ kind: 'NONE' });
  });
});
