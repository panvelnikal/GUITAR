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

export function buildVoice(instrument: Instrument): Tone.PolySynth {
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

export function buildNoiseVoice(): Tone.NoiseSynth {
  // Percussive/muted-strum "chuck" — filtered noise, not a pitched note,
  // matching how a real palm-muted strum sounds (spec section 21/43).
  return new Tone.NoiseSynth({
    noise: { type: 'brown' },
    envelope: { attack: 0.001, decay: 0.09, sustain: 0, release: 0.03 },
  });
}

function buildClickVoice(): Tone.Synth {
  return new Tone.Synth({
    oscillator: { type: 'square' },
    envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.02 },
  });
}

class AudioEngine {
  private voice: Tone.PolySynth | null = null;
  private instrument: Instrument | null = null;
  private limiter: Tone.Limiter | null = null;
  private masterVolume: Tone.Volume | null = null;
  private noise: Tone.NoiseSynth | null = null;
  private noiseFilter: Tone.Filter | null = null;
  private click: Tone.Synth | null = null;
  private mutedByUser = false;
  private volumeDb = 0;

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
    this.ensureChain();
    if (this.instrument === instrument && this.voice) return;

    this.disposeVoice();
    this.voice = buildVoice(instrument);
    this.voice.disconnect();
    this.voice.connect(this.limiter!);
    this.instrument = instrument;
    logEvent('AudioEngine', 'info', 'Instrument voice loaded', { instrument });
  }

  /** Builds the shared output chain (voice ->) limiter -> master volume -> speakers, and the percussive/click voices used by the loop player. Idempotent. */
  private ensureChain(): void {
    if (this.masterVolume) return;
    this.masterVolume = new Tone.Volume(this.volumeDb).toDestination();
    this.limiter = new Tone.Limiter(-3).connect(this.masterVolume);
    this.noiseFilter = new Tone.Filter(1800, 'lowpass').connect(this.masterVolume);
    this.noise = buildNoiseVoice();
    this.noise.connect(this.noiseFilter);
    this.click = buildClickVoice();
    this.click.connect(this.masterVolume);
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

  /**
   * Loop-player primitive: plucks/strikes an explicit set of notes at a
   * precise, clock-scheduled time (never setTimeout — spec section 8).
   * Used for every sounding GuitarLoop event: a multi-note strum passes
   * several notes with a stagger; a single fingerstyle/arpeggio pluck
   * passes one.
   */
  triggerNotes(notes: string[], time: number, options: { duration?: string; velocity?: number; staggerSeconds?: number } = {}): void {
    if (!this.voice || this.mutedByUser) return;
    const duration = options.duration ?? '2n';
    const velocity = options.velocity ?? 0.7;
    const stagger = options.staggerSeconds ?? STRUM_STAGGER_SECONDS;
    notes.forEach((note, index) => {
      this.voice!.triggerAttackRelease(note, duration, time + index * stagger, velocity);
    });
  }

  /** Loop-player primitive: a muted/percussive strum event — filtered noise, not a pitch. */
  triggerMute(time: number, velocity = 0.6): void {
    this.ensureChain();
    if (this.mutedByUser) return;
    this.noise!.triggerAttackRelease('16n', time, velocity);
  }

  /** Loop-player primitive: a metronome click, accented on the first beat of a bar. */
  triggerClick(time: number, accent: boolean, volume = 0.5): void {
    this.ensureChain();
    this.click!.triggerAttackRelease(accent ? 'C6' : 'G5', '32n', time, accent ? volume : volume * 0.7);
  }

  /** Master volume in decibels (loop player's volume slider), independent of the gesture-mode mute() below. */
  setVolumeDb(db: number): void {
    this.volumeDb = db;
    this.ensureChain();
    this.masterVolume!.volume.value = db;
  }

  /** Loop player's MUTE button (spec section 33): silences new triggers without touching the musical clock. */
  setUserMuted(muted: boolean): void {
    this.mutedByUser = muted;
  }

  get isUserMuted(): boolean {
    return this.mutedByUser;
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
    this.noise?.dispose();
    this.noise = null;
    this.noiseFilter?.dispose();
    this.noiseFilter = null;
    this.click?.dispose();
    this.click = null;
    this.limiter?.dispose();
    this.limiter = null;
    this.masterVolume?.dispose();
    this.masterVolume = null;
    this.instrument = null;
  }
}

let singleton: AudioEngine | null = null;

export function getAudioEngine(): AudioEngine {
  singleton ??= new AudioEngine();
  return singleton;
}

export type { AudioEngine };
