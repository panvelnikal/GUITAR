import { describe, expect, it } from 'vitest';
import { ACOUSTIC_GUITAR_LOOP_LIBRARY, getLoopById } from '../loops';
import {
  barsToSeconds,
  loopTotalTicks,
  nextBarBoundaryTicks,
  secondsForSlot,
  secondsPerBar,
  slotsPerBar,
  ticksForSlot,
  ticksPerBar,
  ticksPerSlot,
} from './scheduling';

describe('slotsPerBar / ticksPerSlot — every loop in the library', () => {
  it.each(ACOUSTIC_GUITAR_LOOP_LIBRARY)('$id has an integer slot grid and integer tick spacing', (loop) => {
    expect(Number.isInteger(slotsPerBar(loop))).toBe(true);
    const tps = ticksPerSlot(loop);
    expect(Number.isInteger(tps)).toBe(true);
    expect(tps).toBeGreaterThan(0);
  });

  it.each(ACOUSTIC_GUITAR_LOOP_LIBRARY)('$id: total loop ticks equals slot count * ticks-per-slot', (loop) => {
    expect(loopTotalTicks(loop)).toBe(loop.events.length * ticksPerSlot(loop));
  });
});

describe('ticksForSlot', () => {
  it('matches the worked example: "D - D U - U D U" in 4/4', () => {
    const loop = getLoopById('STRUM_005')!; // Folk Standard, D - D U - U D U
    const ppq = 192;
    // 8 slots per bar (eighth-note grid) => 96 ticks per slot
    expect(ticksPerSlot(loop)).toBe(96);
    expect(ticksForSlot(loop, 0)).toBe(0);
    expect(ticksForSlot(loop, 2)).toBe(192); // beat 2 (down)
    expect(ticksForSlot(loop, 7)).toBe(7 * 96);
    expect(loopTotalTicks(loop)).toBe(8 * 96);
    expect(ppq).toBe(192); // sanity: default ppq assumption used above
  });

  it('a 6/8 loop uses eighth-note-pulse ticks, not quarter-note ticks', () => {
    const loop = getLoopById('SIX_EIGHT_001')!; // D - D U - U, 6 slots/bar
    // beatUnitInQuarterNotes(6/8) = 0.5 => ticksPerSlot = 192*0.5/1 = 96
    expect(ticksPerSlot(loop)).toBe(96);
    expect(ticksPerBar(loop)).toBe(6 * 96);
  });

  it('a two-bar loop doubles total ticks', () => {
    const loop = getLoopById('SIX_EIGHT_017')!; // Two-Bar Emotional Build, bars: 2
    expect(loop.loopLengthBars).toBe(2);
    expect(loopTotalTicks(loop)).toBe(2 * ticksPerBar(loop));
  });

  it('a sixteenth-note grid loop halves tick spacing again', () => {
    const loop = getLoopById('STRUM_011')!; // Sixteenth Drive, 16 slots/bar
    expect(ticksPerSlot(loop)).toBe(48);
  });
});

describe('secondsPerBar / barsToSeconds', () => {
  it('120 bpm 4/4 is exactly 2 seconds per bar', () => {
    expect(secondsPerBar('4/4', 120)).toBeCloseTo(2, 10);
  });

  it('doubling bpm halves bar duration (tempo, not pitch, changes)', () => {
    expect(secondsPerBar('4/4', 160)).toBeCloseTo(secondsPerBar('4/4', 80) / 2, 10);
  });

  it('6/8 at a given bpm is shorter per bar than 4/4 at the same bpm (fewer quarter-note-equivalents)', () => {
    expect(secondsPerBar('6/8', 100)).toBeLessThan(secondsPerBar('4/4', 100));
  });

  it('barsToSeconds scales linearly with bar count', () => {
    expect(barsToSeconds(4, '4/4', 120)).toBeCloseTo(4 * secondsPerBar('4/4', 120), 10);
  });
});

describe('secondsForSlot', () => {
  it('the first slot is always at 0 seconds', () => {
    const loop = getLoopById('STRUM_005')!;
    expect(secondsForSlot(loop, 0, 120)).toBe(0);
  });

  it('matches secondsPerBar at the first slot of the second bar for a single-bar loop repeated conceptually', () => {
    const loop = getLoopById('STRUM_005')!; // 8 slots/bar, 4/4
    const lastSlotTime = secondsForSlot(loop, 7, 120);
    // slot 7 is the 8th (last) eighth note in the bar, i.e. 3.5 beats in
    expect(lastSlotTime).toBeCloseTo((7 / 8) * secondsPerBar('4/4', 120), 6);
  });

  it('scales inversely with bpm', () => {
    const loop = getLoopById('STRUM_005')!;
    expect(secondsForSlot(loop, 4, 160)).toBeCloseTo(secondsForSlot(loop, 4, 80) / 2, 6);
  });
});

describe('nextBarBoundaryTicks', () => {
  it('returns the same tick when already exactly on a boundary', () => {
    const loop = getLoopById('STRUM_005')!;
    const bar = ticksPerBar(loop);
    expect(nextBarBoundaryTicks(loop, bar)).toBe(bar);
    expect(nextBarBoundaryTicks(loop, 0)).toBe(0);
  });

  it('rounds up to the next bar when mid-bar', () => {
    const loop = getLoopById('STRUM_005')!;
    const bar = ticksPerBar(loop);
    expect(nextBarBoundaryTicks(loop, bar / 2)).toBe(bar);
    expect(nextBarBoundaryTicks(loop, bar + 1)).toBe(bar * 2);
  });
});
