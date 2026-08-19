import * as Tone from 'tone';
import type { ChordShape, Instrument, StrumDirection } from '../types';
import { logEvent } from '../lib/errorLog';

// Musical scheduler notes (spec section 13): every note-on below is
// scheduled against Tone's audio clock (Tone.now() / Tone.Transport),
// never setTimeout. A "strum" staggers notes by a few milliseconds each,
// exactly like a pick crossing physical strings, using clock-accurate
// offsets rather than JS timers.

const STRUM_STAGGER_SECONDS = 0.018;
const MUTE_RELEASE_SECONDS = 0.05;

function buildVoice(instrument: Instrument): Tone.PolySynth {
  // Synthesized (not sampled) voices: zero network dependency, so the
  // core instrument sound works fully offline (spec section 20) and
  // nothing needs to be downloaded before the first strum (section 51).
  if (instrument === 'ukulele') {
    return new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.002, decay: 0.25, sustain: 0.15, release: 0.6 },
    }).toDestination();
  }
  return new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'fatsawtooth', count: 2, spread: 15 },
    envelope: { attack: 0.003, decay: 0.4, sustain: 0.2, release: 1.1 },
  }).toDestination();
}

class AudioEngine {
  private voice: Tone.PolySynth | null = null;
  private instrument: Instrument | null = null;
  private limiter: Tone.Limiter | null = null;

  /** True once the browser AudioContext is actually running (spec section 19). */
  get isRunning(): boolean {
    return Tone.getContext().state === 'running';
  }

  /** Must be called from a user gesture (tap/click) to satisfy autoplay policies. */
  async resume(): Promise<void> {
    await Tone.start();
    logEvent('AudioEngine', 'info', 'AudioContext resumed', { state: Tone.getContext().state });
  }

  /** Loads (or switches to) the synth voice for an instrument. Cheap: no assets fetched. */
  async load(instrument: Instrument): Promise<void> {
    if (this.instrument === instrument && this.voice) return;

    this.disposeVoice();
    this.limiter ??= new Tone.Limiter(-3).toDestination();
    this.voice = buildVoice(instrument);
    this.voice.disconnect();
    this.voice.connect(this.limiter);
    this.instrument = instrument;
    logEvent('AudioEngine', 'info', 'Instrument voice loaded', { instrument });
  }

  /** Strums a chord: notes fire in a stagger, like a pick crossing strings. */
  strum(chord: ChordShape, direction: StrumDirection = 'down'): void {
    if (!this.voice) {
      logEvent('AudioEngine', 'warning', 'strum() called before load()');
      return;
    }
    const now = Tone.now();
    const order = direction === 'down' ? chord.notes : [...chord.notes].reverse();
    order.forEach((note, index) => {
      this.voice!.triggerAttackRelease(note, '2n', now + index * STRUM_STAGGER_SECONDS);
    });
  }

  /** Palm-mute style stop: releases all currently sounding notes quickly. */
  mute(): void {
    this.voice?.releaseAll(Tone.now() + MUTE_RELEASE_SECONDS);
  }

  private disposeVoice(): void {
    this.voice?.releaseAll();
    this.voice?.dispose();
    this.voice = null;
  }

  /** Full teardown (spec section 16): call when leaving the app/mode entirely. */
  dispose(): void {
    this.disposeVoice();
    this.limiter?.dispose();
    this.limiter = null;
    this.instrument = null;
  }
}

let singleton: AudioEngine | null = null;

export function getAudioEngine(): AudioEngine {
  singleton ??= new AudioEngine();
  return singleton;
}

export type { AudioEngine };
