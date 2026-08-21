// Pure "what to play" logic for one compiled PatternEvent — deliberately
// kept free of Tone.js/AudioContext so it's unit-testable without a real
// audio device. src/audio/LoopPlayer.ts calls this at each scheduled tick
// and hands the result to AudioEngine's trigger primitives.

import { lowestSoundingString, noteForString, soundingStrings } from '../loops/voicing';
import type { ChordVoicing } from '../loops/voicing';
import type { PatternEvent } from '../loops/types';

export type RenderedEvent =
  | { kind: 'strum'; notes: string[]; duration: string; velocity: number; staggerSeconds: number }
  | { kind: 'pluck'; notes: string[]; duration: string; velocity: number }
  | { kind: 'mute'; velocity: number }
  | { kind: 'silent' };

const STRUM_DURATION = '2n';
const PLUCK_DURATION = '4n';
const GHOST_DURATION = '8n';
const STRUM_STAGGER_SECONDS = 0.016;

/** Classical-guitar-style fallback string for a fingerstyle digit when a loop doesn't specify an explicit string (see FingerName in types.ts). */
function fallbackStringForFinger(finger: string): number {
  switch (finger) {
    case 'P':
      return 5; // thumb: a bass string
    case 'I':
      return 3;
    case 'M':
      return 2;
    case 'A':
      return 1;
    default:
      return 3;
  }
}

/** Resolves one compiled event to real notes/percussion given the currently active chord voicing. */
export function renderEvent(event: PatternEvent, voicing: ChordVoicing): RenderedEvent {
  switch (event.type) {
    case 'DOWN':
    case 'UP': {
      const strings = soundingStrings(voicing); // low (6) -> high (1) string numbers
      const ordered = event.type === 'DOWN' ? strings : [...strings].reverse();
      const notes = ordered.map((s) => noteForString(voicing, s)).filter((n): n is string => n !== null);
      return { kind: 'strum', notes, duration: STRUM_DURATION, velocity: event.velocity, staggerSeconds: STRUM_STAGGER_SECONDS };
    }
    case 'GHOST_DOWN':
    case 'GHOST_UP': {
      const strings = soundingStrings(voicing);
      const ordered = event.type === 'GHOST_DOWN' ? strings : [...strings].reverse();
      const notes = ordered.map((s) => noteForString(voicing, s)).filter((n): n is string => n !== null);
      return { kind: 'strum', notes, duration: GHOST_DURATION, velocity: event.velocity, staggerSeconds: STRUM_STAGGER_SECONDS };
    }
    case 'BASS': {
      const string = event.string ?? lowestSoundingString(voicing);
      const note = noteForString(voicing, string) ?? noteForString(voicing, lowestSoundingString(voicing));
      return note ? { kind: 'pluck', notes: [note], duration: PLUCK_DURATION, velocity: event.velocity } : { kind: 'silent' };
    }
    case 'FINGER': {
      const string = event.string ?? fallbackStringForFinger(event.finger ?? 'I');
      const note = noteForString(voicing, string);
      return note ? { kind: 'pluck', notes: [note], duration: PLUCK_DURATION, velocity: event.velocity } : { kind: 'silent' };
    }
    case 'STRING': {
      const string = event.string!;
      const note = noteForString(voicing, string);
      return note ? { kind: 'pluck', notes: [note], duration: PLUCK_DURATION, velocity: event.velocity } : { kind: 'silent' };
    }
    case 'MUTE':
      return { kind: 'mute', velocity: event.velocity };
    case 'HOLD':
    case 'REST':
    default:
      return { kind: 'silent' };
  }
}

/** Small, bounded per-repeat variation (spec section 44): never randomizes so much the pattern stops being recognizable. */
export function humanizeVelocity(baseVelocity: number, humanizeVelocityPct: number, random: () => number = Math.random): number {
  const jitter = (random() * 2 - 1) * (humanizeVelocityPct / 100);
  return Math.min(1, Math.max(0, baseVelocity * (1 + jitter)));
}

export function humanizeTimingSeconds(humanizeTimingMs: number, random: () => number = Math.random): number {
  return ((random() * 2 - 1) * humanizeTimingMs) / 1000;
}
