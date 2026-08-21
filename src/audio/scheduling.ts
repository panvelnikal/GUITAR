// Tick-accurate loop scheduling math — pure functions, no Tone.js/AudioContext
// dependency, so the timing model is fully unit-testable.
//
// Why ticks and not seconds: Tone.Transport's tempo (BPM) lives on a single
// clock. If we schedule events in ticks (Tone's native "pulses per quarter
// note" unit) instead of precomputed seconds, changing Transport.bpm
// instantly changes playback speed for every already-scheduled event with
// zero rescheduling and zero pitch shift (spec section 11/42) — that's the
// entire mechanism, not a workaround.
//
// A loop's grid isn't always in quarter notes: 4/4 and 3/4 count beats in
// quarter notes, but 6/8 and 12/8 count their natural pulse in eighth
// notes (see NOTATION GUIDE in notation.ts). beatUnitInQuarterNotes()
// captures that difference so tick math is correct for every meter in the
// library.

import { numeratorOf } from '../loops/notation';
import type { GuitarLoop, TimeSignature } from '../loops/types';

export const DEFAULT_PPQ = 192;

export function beatUnitInQuarterNotes(timeSignature: TimeSignature): number {
  return timeSignature === '6/8' || timeSignature === '12/8' ? 0.5 : 1;
}

/** How many grid slots (notation tokens) make up one bar of this loop, e.g. 8 for an eighth-note 4/4 grid. */
export function slotsPerBar(loop: Pick<GuitarLoop, 'timeSignature' | 'loopLengthBars' | 'events'>): number {
  return loop.events.length / loop.loopLengthBars;
}

/** The notation compiler's subdivision multiplier (1, 2, or 4 — see notation.ts) implied by this loop's grid. */
export function subdivisionMultiplier(loop: Pick<GuitarLoop, 'timeSignature' | 'loopLengthBars' | 'events'>): number {
  return slotsPerBar(loop) / numeratorOf(loop.timeSignature);
}

/** Ticks between two adjacent notation slots, at the given pulses-per-quarter-note resolution. */
export function ticksPerSlot(loop: Pick<GuitarLoop, 'timeSignature' | 'loopLengthBars' | 'events'>, ppq = DEFAULT_PPQ): number {
  return (ppq * beatUnitInQuarterNotes(loop.timeSignature)) / subdivisionMultiplier(loop);
}

/** Absolute tick offset (from the loop's own start) of a given event slot. */
export function ticksForSlot(loop: Pick<GuitarLoop, 'timeSignature' | 'loopLengthBars' | 'events'>, slot: number, ppq = DEFAULT_PPQ): number {
  return slot * ticksPerSlot(loop, ppq);
}

/** Ticks for one bar of this loop's meter. */
export function ticksPerBar(loop: Pick<GuitarLoop, 'timeSignature' | 'loopLengthBars' | 'events'>, ppq = DEFAULT_PPQ): number {
  return slotsPerBar(loop) * ticksPerSlot(loop, ppq);
}

/** Total tick length of the whole loop (all bars) — this is the Tone.Part loopEnd. */
export function loopTotalTicks(loop: Pick<GuitarLoop, 'timeSignature' | 'loopLengthBars' | 'events'>, ppq = DEFAULT_PPQ): number {
  return loop.loopLengthBars * ticksPerBar(loop, ppq);
}

/** Seconds for one bar of a given meter at a given BPM — independent of any specific loop's grid resolution. */
export function secondsPerBar(timeSignature: TimeSignature, bpm: number): number {
  return numeratorOf(timeSignature) * beatUnitInQuarterNotes(timeSignature) * (60 / bpm);
}

export function barsToSeconds(bars: number, timeSignature: TimeSignature, bpm: number): number {
  return bars * secondsPerBar(timeSignature, bpm);
}

/** Seconds from the loop's own start to a given slot, at a given BPM — used for offline (non-Transport) rendering. */
export function secondsForSlot(loop: Pick<GuitarLoop, 'timeSignature' | 'loopLengthBars' | 'events'>, slot: number, bpm: number, ppq = DEFAULT_PPQ): number {
  return ticksForSlot(loop, slot, ppq) / ppq / (bpm / 60);
}

/**
 * Given a current absolute tick position on a running Part/Transport, finds
 * the tick of the next bar boundary >= currentTicks — the earliest musically
 * safe point to swap a chord or switch to a different loop (spec sections
 * 35 & 40: "never abruptly replace mid-beat").
 */
export function nextBarBoundaryTicks(loop: Pick<GuitarLoop, 'timeSignature' | 'loopLengthBars' | 'events'>, currentTicks: number, ppq = DEFAULT_PPQ): number {
  const bar = ticksPerBar(loop, ppq);
  if (bar <= 0) return currentTicks;
  return Math.ceil(currentTicks / bar) * bar;
}
